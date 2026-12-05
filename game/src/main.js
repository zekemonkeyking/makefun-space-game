// main.js — one job: run the game.
// Owns the state machine (title → playing → complete / game over), the
// loop, the camera, the particles, the log, and every rule that turns a
// scan, a dock, or a harvest into credits and discoveries. It also owns
// the staged screenshot states (?shot=...), which render one fixed frame.

import {
  ANOMALIES, DERELICTS, HOME_STATION, MISSION, PLANETS, PRICES,
  SHIP, SHIP_NAME, STAR, VIEW_H, VIEW_W, WORLD_H, WORLD_W,
} from './config.js';
import { buildWorld, nearestSite } from './world.js';
import { collideShip, createShip, shipSpeed, updateShip } from './ship.js';
import { consumeClick, consumePresses, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, drawScene, screenToWorld, worldToScreen } from './render.js';
import { drawEnd, drawHud, drawTitle } from './ui.js';

const params = new URLSearchParams(window.location.search);
const SHOT = params.get('shot');
const SEED = Number.parseInt(params.get('seed') || '1', 10) || 1;

function fmtClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `T+${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function freshState(seed) {
  const world = buildWorld(seed);
  const home = world.stations[0];
  const ship = createShip(home.x + 90, home.y + 60);
  return {
    mode: 'title',
    world,
    ship,
    camera: { x: home.x, y: home.y },
    particles: [],
    log: [],
    mission: {
      credits: 0,
      surveys: 0,
      cargo: { 'He-3': 0, Xenocrystal: 0, Ice: 0, Alloy: 0 },
      returned: false,
    },
    banner: null,
    elapsed: 0,
    now: 0,
    hovered: null,
    seed,
  };
}

function addLog(state, text, kind) {
  state.log.push({ time: fmtClock(state.elapsed), text, kind: kind || 'info' });
  if (state.log.length > 40) state.log.shift();
}

function showBanner(state, title, sub) {
  state.banner = { title, sub, at: state.now };
}

function spawnExhaust(state, x, y, angle) {
  state.particles.push({
    x,
    y,
    vx: Math.cos(angle) * 90 + (Math.random() - 0.5) * 30,
    vy: Math.sin(angle) * 90 + (Math.random() - 0.5) * 30,
    life: 0.5,
    maxLife: 0.5,
    color: Math.random() > 0.5 ? '#ffb347' : '#ff7a2a',
    size: 3.5,
  });
}

function fireScan(state, audio) {
  const ship = state.ship;
  if (ship.scanTimer > 0 || ship.dead) return;
  ship.scanTimer = SHIP.scanCooldown;
  ship.scanPulse = { r: 30, max: SHIP.scanRange };
  audio.scanPing();
  let found = 0;
  const consider = (site, label) => {
    if (site.charted) return;
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (d > SHIP.scanRange + (site.radius || 0)) return;
    site.charted = true;
    found++;
    addLog(state, `Charted ${site.name} — ${label}`, 'discovery');
  };
  for (const p of state.world.planets) consider(p, p.kind);
  for (const s of state.world.stations) {
    if (!s.derelict) continue;
    consider(s, 'abandoned station, cold but intact');
  }
  for (const a of state.world.anomalies) consider(a, 'unexplained signal');
  if (found > 0) {
    showBanner(state, `SCAN: ${found} NEW CONTACT${found > 1 ? 'S' : ''}`, 'Charted sites are marked on the sector map');
    audio.discoveryChime();
  } else {
    addLog(state, 'Scan complete — nothing new in range.', 'info');
  }
}

function dockTarget(state) {
  const ship = state.ship;
  if (shipSpeed(ship) > SHIP.dockSpeed) return null;
  return nearestSite(state.world, ship.x, ship.y, SHIP.dockRange);
}

function finishDock(state, audio, site) {
  const ship = state.ship;
  const m = state.mission;
  ship.docking = null;
  ship.dockTimer = 0;
  if (site.id === 'home') {
    ship.fuel = SHIP.fuelMax;
    addLog(state, 'Docked at Waystation Kestrel — tanks full.', 'info');
    audio.dockClunk();
    if (m.surveys >= MISSION.surveysNeeded && (m.cargo['Xenocrystal'] || 0) >= MISSION.xenocrystalsNeeded) {
      m.returned = true;
      state.mode = 'complete';
      audio.discoveryChime();
    }
    return;
  }
  if (site.kind) {
    // A planet.
    if (site.surveyed) {
      addLog(state, `${site.name} already surveyed.`, 'info');
      return;
    }
    site.surveyed = true;
    site.charted = true;
    m.surveys++;
    m.credits += site.reward;
    m.cargo[site.yield.resource] += site.yield.amount;
    addLog(state, `Surveyed ${site.name} — ${site.kind}, +${site.reward}cr, +${site.yield.amount} ${site.yield.resource}`, 'discovery');
    showBanner(state, `SURVEYED ${site.name.toUpperCase()}`, `${site.kind}  ·  +${site.reward} cr  ·  +${site.yield.amount} ${site.yield.resource}`);
    audio.discoveryChime();
    return;
  }
  if (site.derelict) {
    if (site.surveyed) {
      addLog(state, `${site.name} already charted.`, 'info');
      return;
    }
    site.surveyed = true;
    site.charted = true;
    m.credits += site.reward;
    addLog(state, `Boarded ${site.name} — salvage logs, +${site.reward}cr`, 'discovery');
    showBanner(state, `${site.name.toUpperCase()} CHARTED`, `Salvage logs recovered  ·  +${site.reward} cr`);
    audio.discoveryChime();
    return;
  }
  // An anomaly.
  if (site.harvested) {
    addLog(state, `${site.name} already harvested.`, 'info');
    return;
  }
  site.harvested = true;
  site.charted = true;
  m.cargo['Xenocrystal'] += 1;
  m.credits += PRICES.anomaly;
  addLog(state, `Harvested ${site.name} — Xenocrystal secured, +${PRICES.anomaly}cr`, 'discovery');
  showBanner(state, 'SIGNAL ANOMALY HARVESTED', `Xenocrystal secured  ·  +${PRICES.anomaly} cr`);
  audio.discoveryChime();
}

function softPushOut(ship, cx, cy, radius) {
  const dx = ship.x - cx;
  const dy = ship.y - cy;
  const dist = Math.hypot(dx, dy);
  const min = radius + 14;
  if (dist >= min || dist === 0) return;
  const nx = dx / dist;
  const ny = dy / dist;
  const into = ship.vx * nx + ship.vy * ny;
  if (into < 0) {
    ship.vx -= 1.6 * into * nx;
    ship.vy -= 1.6 * into * ny;
    ship.vx *= 0.7;
    ship.vy *= 0.7;
  }
  ship.x = cx + nx * min;
  ship.y = cy + ny * min;
}

function update(state, input, pressed, dt, audio) {
  state.now += dt;
  if (state.mode === 'playing') state.elapsed += dt;

  if (pressed.mute) audio.setMuted(!audio.muted);
  if (pressed.restart) {
    const seed = state.seed;
    Object.assign(state, freshState(seed), { mode: 'playing' });
    addLog(state, `${SHIP_NAME} launched from Waystation Kestrel.`, 'info');
    return;
  }

  if (state.mode === 'title') {
    if (pressed.launch) {
      audio.unlock();
      state.mode = 'playing';
      addLog(state, `${SHIP_NAME} launched from Waystation Kestrel.`, 'info');
      addLog(state, 'Orders: survey 5 planets, recover 3 Xenocrystal, come home.', 'info');
    }
    // Slow drift of the title camera across the sector.
    state.camera.x = STAR.x + Math.sin(state.now * 0.05) * 500 - 400;
    state.camera.y = STAR.y + Math.cos(state.now * 0.04) * 300 - 200;
    return;
  }
  if (state.mode === 'complete' || state.mode === 'gameover') return;

  const ship = state.ship;

  // Click: launch from title is handled above; in flight, set autopilot.
  const click = consumeClick(input);
  if (click) {
    const worldPoint = screenToWorld(state.camera, click.x, click.y);
    const site = nearestSite(state.world, worldPoint.x, worldPoint.y, 90);
    if (site) {
      ship.autopilot = { x: site.x, y: site.y };
      addLog(state, `Autopilot set — ${site.name}.`, 'info');
    } else {
      ship.autopilot = worldPoint;
    }
  }

  if (pressed.scan) fireScan(state, audio);
  if (pressed.dock) {
    const site = dockTarget(state);
    if (site && !ship.docking) {
      ship.docking = site;
      ship.dockTimer = 1.4;
      audio.dockClunk();
      addLog(state, `Docking with ${site.name}…`, 'info');
    } else if (!site) {
      addLog(state, 'Nothing in dock range — slow down near a site and try again.', 'warn');
    }
  }

  if (ship.docking) {
    ship.dockTimer -= dt;
    ship.vx *= 0.86;
    ship.vy *= 0.86;
    if (ship.dockTimer <= 0) finishDock(state, audio, ship.docking);
  } else {
    updateShip(ship, input, dt, (x, y, angle) => spawnExhaust(state, x, y, angle));
  }

  // Collisions: asteroids hurt, planets and stations only push.
  for (const rock of state.world.asteroids) {
    if (Math.abs(rock.x - ship.x) > 60 || Math.abs(rock.y - ship.y) > 60) continue;
    if (collideShip(ship, rock.x, rock.y, rock.radius, true)) {
      audio.thud();
      addLog(state, 'Hull strike — asteroid impact!', 'warn');
      break;
    }
  }
  softPushOut(ship, STAR.x, STAR.y, STAR.radius);
  for (const p of state.world.planets) softPushOut(ship, p.x, p.y, p.radius);
  for (const s of state.world.stations) softPushOut(ship, s.x, s.y, s.radius);

  if (ship.thrusting) audio.startThrust();
  else audio.stopThrust();

  if (ship.dead) {
    state.mode = 'gameover';
    audio.stopThrust();
    return;
  }

  // Particles.
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  // Camera follows the ship, clamped inside the sector.
  const tx = Math.max(VIEW_W / 2, Math.min(WORLD_W - VIEW_W / 2, ship.x));
  const ty = Math.max(VIEW_H / 2, Math.min(WORLD_H - VIEW_H / 2, ship.y));
  state.camera.x += (tx - state.camera.x) * Math.min(1, dt * 4);
  state.camera.y += (ty - state.camera.y) * Math.min(1, dt * 4);

  // Hovered body, for label highlight.
  const hover = screenToWorld(state.camera, input.mouse.x, input.mouse.y);
  const near = nearestSite(state.world, hover.x, hover.y, 70);
  state.hovered = near ? near.id : null;

  if (state.banner && state.now - state.banner.at > 3.2) state.banner = null;
}

function draw(ctx, renderer, state) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawScene(ctx, renderer, state.world, state, state.now);
  if (state.mode === 'title') {
    drawTitle(ctx, state);
  } else {
    drawHud(ctx, state);
    if (state.mode === 'complete') drawEnd(ctx, state, true);
    if (state.mode === 'gameover') drawEnd(ctx, state, false);
  }
}

// ---- Staged screenshot states: one fixed, deterministic frame each ----
function pushLog(state, time, text, kind) {
  state.log.push({ time, text, kind: kind || 'info' });
}

function stageState(shot) {
  const state = freshState(SEED);
  const world = state.world;
  const tidehollow = world.planets[1];
  const meridian = world.stations[1];
  const anomaly = world.anomalies[0];
  state.now = 12.5;

  if (shot === 'start') {
    state.mode = 'title';
    state.camera = { x: STAR.x - 300, y: STAR.y - 250 };
    state.ship.x = HOME_STATION.x + 90;
    state.ship.y = HOME_STATION.y + 60;
    return state;
  }

  if (shot === 'orbit') {
    state.mode = 'playing';
    state.elapsed = 214;
    state.ship.x = tidehollow.x - 190;
    state.ship.y = tidehollow.y + 150;
    state.ship.vx = 40;
    state.ship.vy = -18;
    state.ship.angle = -0.5;
    state.ship.thrusting = true;
    state.ship.fuel = 78;
    state.ship.scanPulse = { r: 520, max: SHIP.scanRange };
    tidehollow.charted = true;
    world.planets[0].surveyed = true;
    world.planets[0].charted = true;
    world.planets[3].charted = true;
    state.mission.credits = 340;
    state.mission.surveys = 1;
    state.mission.cargo = { 'He-3': 4, Xenocrystal: 1, Ice: 2, Alloy: 6 };
    state.camera = { x: state.ship.x, y: state.ship.y };
    pushLog(state, 'T+00:41', 'Surveyed Emberfall — lava world, +140cr, +6 Alloy', 'discovery');
    pushLog(state, 'T+01:58', 'Charted Tidehollow — ocean world in range', 'discovery');
    pushLog(state, 'T+02:33', 'Scan complete — 2 new contacts marked', 'info');
    pushLog(state, 'T+03:12', 'Autopilot set — Tidehollow.', 'info');
    pushLog(state, 'T+03:34', 'Scan pulse away — Tidehollow in range', 'info');
    state.ship.autopilot = { x: tidehollow.x, y: tidehollow.y };
    state.elapsed = 214;
    return state;
  }

  if (shot === 'discovery') {
    state.mode = 'playing';
    state.elapsed = 486;
    // Park the ship beside Signal Anomaly A-1, with the ice world
    // Glassmere low in the frame: anomaly, planet, ship, and log together.
    state.ship.x = anomaly.x + 170;
    state.ship.y = anomaly.y + 180;
    state.ship.vx = -24;
    state.ship.vy = 10;
    state.ship.angle = 2.2;
    state.ship.fuel = 54;
    state.ship.hull = 88;
    meridian.charted = true;
    anomaly.charted = true;
    world.planets[0].surveyed = true;
    world.planets[1].surveyed = true;
    world.planets[2].charted = true;
    world.planets[4].surveyed = true;
    world.planets[5].charted = true;
    state.mission.credits = 860;
    state.mission.surveys = 3;
    state.mission.cargo = { 'He-3': 9, Xenocrystal: 2, Ice: 9, Alloy: 11 };
    state.camera = { x: state.ship.x, y: state.ship.y };
    pushLog(state, 'T+01:12', 'Surveyed Emberfall — lava world, +140cr', 'discovery');
    pushLog(state, 'T+02:40', 'Surveyed Tidehollow — ocean world, +120cr', 'discovery');
    pushLog(state, 'T+04:05', 'Charted Derelict Meridian — cold but intact', 'discovery');
    pushLog(state, 'T+05:31', 'Signal Anomaly A-1 — unexplained signal', 'discovery');
    pushLog(state, 'T+06:18', 'Harvested Signal Anomaly A-1 — Xenocrystal +220cr', 'discovery');
    pushLog(state, 'T+07:44', 'Hull strike — asteroid impact!', 'warn');
    pushLog(state, 'T+08:06', 'Boarded Derelict Meridian — salvage logs +150cr', 'discovery');
    showBanner(state, 'SIGNAL ANOMALY HARVESTED', 'Xenocrystal secured  ·  +220 cr');
    // The banner fades in from its timestamp; backdate it so the staged
    // frame catches it at full strength.
    state.banner.at = state.now - 1.2;
    state.elapsed = 486;
    return state;
  }

  // complete
  state.mode = 'complete';
  state.elapsed = 742;
  state.mission.credits = 1240;
  state.mission.surveys = 6;
  state.mission.returned = true;
  state.mission.cargo = { 'He-3': 9, Xenocrystal: 3, Ice: 15, Alloy: 16 };
  state.ship.fuel = 31;
  state.ship.hull = 82;
  for (const p of world.planets) {
    p.charted = true;
    if (p.name !== 'Hollow') p.surveyed = true;
  }
  for (const a of world.anomalies) { a.charted = true; a.harvested = true; }
  for (const s of world.stations) { s.charted = true; if (s.derelict) s.surveyed = true; }
  state.camera = { x: HOME_STATION.x, y: HOME_STATION.y };
  state.ship.x = HOME_STATION.x + 60;
  state.ship.y = HOME_STATION.y + 40;
  pushLog(state, 'T+03:10', 'Surveyed Emberfall — lava world, +140cr', 'discovery');
  pushLog(state, 'T+05:44', 'Surveyed Tidehollow — ocean world, +120cr', 'discovery');
  pushLog(state, 'T+07:26', 'Surveyed Verdance — jungle world, +160cr', 'discovery');
  pushLog(state, 'T+09:02', 'Harvested Signal Anomaly A-2 — Xenocrystal +220cr', 'discovery');
  pushLog(state, 'T+10:38', 'Surveyed Pale Choir — ringed gas giant, +180cr', 'discovery');
  pushLog(state, 'T+11:51', 'Docked at Waystation Kestrel — tanks full.', 'info');
  pushLog(state, 'T+12:22', 'MISSION COMPLETE — the Reach is charted.', 'discovery');
  return state;
}

function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  if (SHOT) {
    const state = stageState(SHOT);
    const renderer = createRenderer(state.world);
    draw(ctx, renderer, state);
    document.title = `VOIDLIGHT CARTOGRAPHER — shot ${SHOT}`;
    return;
  }

  const seed = Number.isInteger(SEED) && SEED !== 1
    ? SEED
    : Math.floor(Math.random() * 2147483647);
  const state = freshState(seed);
  const renderer = createRenderer(state.world);
  const input = createInput(canvas);
  const audio = createAudio();

  window.addEventListener('keydown', () => audio.unlock(), { once: true });
  canvas.addEventListener('click', () => audio.unlock(), { once: true });

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    const pressed = consumePresses(input);
    update(state, input, pressed, dt, audio);
    draw(ctx, renderer, state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
