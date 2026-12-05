// render.js — one job: paint the sector, the ship, and the effects.
// Planets and the nebula are pre-rendered once to offscreen canvases so
// every frame is cheap and every planet keeps the same face. The camera
// follows the ship; the HUD is drawn by ui.js on top of this.

import { VIEW_H, VIEW_W } from './config.js';
import { mulberry32, range } from './random.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.ceil(w));
  c.height = Math.max(2, Math.ceil(h));
  return c;
}

function paintPlanetSprite(planet) {
  const r = planet.radius;
  const pad = planet.ringed ? r + 46 : 6;
  const size = (r + pad) * 2;
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const pal = planet.palette;
  const rng = mulberry32(planet.name.length * 977 + Math.round(r));

  if (planet.ringed) {
    g.save();
    g.translate(cx, cy);
    g.rotate(-0.42);
    g.strokeStyle = 'rgba(236, 217, 160, 0.55)';
    g.lineWidth = r * 0.22;
    g.beginPath();
    g.ellipse(0, 0, r * 1.7, r * 0.42, 0, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = 'rgba(236, 217, 160, 0.25)';
    g.lineWidth = r * 0.1;
    g.beginPath();
    g.ellipse(0, 0, r * 1.95, r * 0.52, 0, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }

  const grad = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
  grad.addColorStop(0, pal.light);
  grad.addColorStop(0.55, pal.mid);
  grad.addColorStop(1, pal.deep);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();

  // Bands: horizontal weather stripes, clipped to the disc.
  g.save();
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.clip();
  for (const band of planet.bands) {
    g.fillStyle = band.shade > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.14)';
    g.fillRect(cx - r, cy + band.y * r - (band.w * r) / 2, r * 2, band.w * r);
  }
  // Craters and blotches.
  for (const crater of planet.craters) {
    const cr = crater.r * r;
    g.fillStyle = crater.shade > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.20)';
    g.beginPath();
    g.arc(cx + crater.dx * r, cy + crater.dy * r, cr, 0, Math.PI * 2);
    g.fill();
  }
  // Night side: a soft shadow falling from the lower right.
  const shade = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,10,0.42)');
  g.fillStyle = shade;
  g.fillRect(cx - r, cy - r, r * 2, r * 2);
  g.restore();

  // Thin atmosphere rim.
  g.strokeStyle = pal.light;
  g.globalAlpha = 0.5;
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(cx, cy, r - 0.75, 0, Math.PI * 2);
  g.stroke();
  g.globalAlpha = 1;
  return { canvas: c, pad };
}

function paintNebula() {
  const c = makeCanvas(VIEW_W, VIEW_H);
  const g = c.getContext('2d');
  const rng = mulberry32(20261204);
  g.fillStyle = '#04050d';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  const blobs = [
    ['#3b1d5e', 0.55, 300, 180, 420],
    ['#0d3a4d', 0.5, 1020, 120, 380],
    ['#4d1230', 0.42, 900, 600, 460],
    ['#123a2e', 0.4, 180, 580, 360],
    ['#2a1a5e', 0.35, 620, 360, 500],
  ];
  for (const [color, alpha, x, y, rad] of blobs) {
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = alpha;
    g.fillStyle = grad;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  g.globalAlpha = 1;
  // Vignette so the HUD panels sit on a darker edge.
  const vig = g.createRadialGradient(640, 360, 300, 640, 360, 900);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.45)');
  g.fillStyle = vig;
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  return c;
}

export function createRenderer(world) {
  const sprites = new Map();
  for (const planet of world.planets) {
    sprites.set(planet.id, paintPlanetSprite(planet));
  }
  const nebula = paintNebula();
  const starGlow = (() => {
    const c = makeCanvas(560, 560);
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(280, 280, 0, 280, 280, 280);
    grad.addColorStop(0, 'rgba(255, 243, 214, 0.95)');
    grad.addColorStop(0.25, 'rgba(255, 200, 110, 0.55)');
    grad.addColorStop(0.6, 'rgba(255, 140, 40, 0.16)');
    grad.addColorStop(1, 'rgba(255, 120, 20, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 560, 560);
    return c;
  })();

  return { sprites, nebula, starGlow };
}

export function worldToScreen(camera, wx, wy) {
  return { x: wx - camera.x + VIEW_W / 2, y: wy - camera.y + VIEW_H / 2 };
}

export function screenToWorld(camera, sx, sy) {
  return { x: sx + camera.x - VIEW_W / 2, y: sy + camera.y - VIEW_H / 2 };
}

export function drawScene(ctx, renderer, world, state, time) {
  const { camera, ship, particles } = state;

  // Backdrop: nebula drifts a little against the camera.
  ctx.drawImage(renderer.nebula, -((camera.x * 0.04) % 40), -((camera.y * 0.04) % 40));

  // Parallax starfield, three layers, wrapped across the screen.
  for (let layer = 0; layer < 3; layer++) {
    const factor = 0.25 + layer * 0.25;
    ctx.fillStyle = ['#8fa8c8', '#c8d8f0', '#ffffff'][layer];
    for (const s of world.stars[layer]) {
      let sx = (s.x - camera.x * factor) % VIEW_W;
      let sy = (s.y - camera.y * factor) % VIEW_H;
      if (sx < 0) sx += VIEW_W;
      if (sy < 0) sy += VIEW_H;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.4 + s.twinkle);
      ctx.globalAlpha = tw * (0.5 + layer * 0.25);
      ctx.fillRect(sx, sy, s.r, s.r);
    }
  }
  ctx.globalAlpha = 1;

  const toScreen = (x, y) => worldToScreen(camera, x, y);
  const onScreen = (x, y, margin) => {
    const s = toScreen(x, y);
    return s.x > -margin && s.x < VIEW_W + margin && s.y > -margin && s.y < VIEW_H + margin;
  };

  // The star, with its glow.
  {
    const s = toScreen(world.star.x, world.star.y);
    if (onScreen(world.star.x, world.star.y, 400)) {
      ctx.drawImage(renderer.starGlow, s.x - 280, s.y - 280);
      const grad = ctx.createRadialGradient(
        s.x - 40, s.y - 50, 10, s.x, s.y, world.star.radius,
      );
      grad.addColorStop(0, '#fff3d6');
      grad.addColorStop(0.6, '#ffd9a0');
      grad.addColorStop(1, '#ff9a3c');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(s.x, s.y, world.star.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Asteroids.
  ctx.fillStyle = '#8a7f74';
  for (const rock of world.asteroids) {
    if (!onScreen(rock.x, rock.y, 40)) continue;
    const s = toScreen(rock.x, rock.y);
    const rot = rock.rotation + time * rock.spin * 0.2;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(rot);
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = `rgba(${Math.round(120 + rock.shade * 60)}, ${Math.round(108 + rock.shade * 50)}, ${Math.round(96 + rock.shade * 40)}, 1)`;
    ctx.beginPath();
    rock.verts.forEach((v, i) => {
      const px = Math.cos(v.angle) * v.dist * rock.radius;
      const py = Math.sin(v.angle) * v.dist * rock.radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Planets.
  for (const planet of world.planets) {
    if (!onScreen(planet.x, planet.y, planet.radius + 120)) continue;
    const s = toScreen(planet.x, planet.y);
    const sprite = renderer.sprites.get(planet.id);
    const size = (planet.radius + sprite.pad) * 2;
    ctx.drawImage(sprite.canvas, s.x - size / 2, s.y - size / 2);
    if (planet.charted && !planet.surveyed) {
      ctx.strokeStyle = 'rgba(120, 220, 255, 0.7)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(s.x, s.y, planet.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (planet.surveyed) {
      ctx.fillStyle = '#7dffb0';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('✓ SURVEYED', s.x, s.y - planet.radius - 14);
    }
    drawBodyLabel(ctx, s.x, s.y + planet.radius + 18, planet.name, planet.kind, state.hovered === planet.id);
  }

  // Stations.
  for (const station of world.stations) {
    if (!onScreen(station.x, station.y, 120)) continue;
    const s = toScreen(station.x, station.y);
    drawStation(ctx, s.x, s.y, station.radius, station.derelict, time);
    const label = station.derelict
      ? (station.surveyed ? `${station.name} ✓` : `${station.name} — derelict`)
      : station.name;
    drawBodyLabel(ctx, s.x, s.y + station.radius + 18, label, station.derelict ? 'dock to chart' : 'home — refuel here', state.hovered === station.id);
  }

  // Anomalies: pulsing diamonds that beg to be scanned.
  for (const anomaly of world.anomalies) {
    if (!onScreen(anomaly.x, anomaly.y, 120)) continue;
    const s = toScreen(anomaly.x, anomaly.y);
    const pulse = 0.6 + 0.4 * Math.sin(time * 2.2 + anomaly.pulse);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = `rgba(255, 120, 220, ${0.5 + 0.4 * pulse})`;
    ctx.lineWidth = 2;
    ctx.strokeRect(-10, -10, 20, 20);
    ctx.fillStyle = `rgba(255, 120, 220, ${0.25 + 0.3 * pulse})`;
    ctx.fillRect(-10, -10, 20, 20);
    ctx.restore();
    ctx.strokeStyle = `rgba(255, 120, 220, ${0.35 * pulse})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(s.x, s.y, anomaly.radius + 14 + pulse * 8, 0, Math.PI * 2);
    ctx.stroke();
    drawBodyLabel(ctx, s.x, s.y + anomaly.radius + 20, anomaly.name,
      anomaly.harvested ? 'harvested ✓' : 'unexplained signal', state.hovered === anomaly.id);
  }

  // Autopilot waypoint.
  if (ship.autopilot) {
    const s = toScreen(ship.autopilot.x, ship.autopilot.y);
    ctx.strokeStyle = 'rgba(125, 255, 176, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 12 + 3 * Math.sin(time * 4), 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s.x - 18, s.y);
    ctx.lineTo(s.x + 18, s.y);
    ctx.moveTo(s.x, s.y - 18);
    ctx.lineTo(s.x, s.y + 18);
    ctx.stroke();
  }

  // Exhaust particles.
  for (const p of particles) {
    const s = toScreen(p.x, p.y);
    const life = p.life / p.maxLife;
    ctx.globalAlpha = Math.max(0, life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.size * life + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The ship.
  drawShip(ctx, toScreen(ship.x, ship.y), ship, time);

  // Scan pulse.
  if (ship.scanPulse) {
    const s = toScreen(ship.x, ship.y);
    const progress = ship.scanPulse.r / ship.scanPulse.max;
    ctx.strokeStyle = `rgba(120, 220, 255, ${0.85 * (1 - progress)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(s.x, s.y, ship.scanPulse.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(120, 220, 255, ${0.4 * (1 - progress)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(s.x, s.y, ship.scanPulse.r * 0.7, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawBodyLabel(ctx, x, y, name, sub, hovered) {
  // Keep labels off the HUD: top bar, right panel, and minimap corner.
  if (y < 58 || y > VIEW_H - 8 || x < 40 || x > 1000) return;
  if (x < 250 && y > 510) return;
  ctx.textAlign = 'center';
  ctx.font = 'bold 12px monospace';
  ctx.fillStyle = hovered ? '#ffffff' : 'rgba(220, 235, 255, 0.92)';
  ctx.fillText(name.toUpperCase(), x, y);
  ctx.font = '11px monospace';
  ctx.fillStyle = 'rgba(160, 190, 220, 0.8)';
  ctx.fillText(sub, x, y + 14);
}

function drawStation(ctx, x, y, radius, derelict, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(derelict ? 0.3 + Math.sin(time * 0.2) * 0.05 : time * 0.05);
  const color = derelict ? '#c9a86a' : '#7dd8ff';
  ctx.strokeStyle = color;
  ctx.fillStyle = derelict ? 'rgba(120, 90, 40, 0.85)' : 'rgba(40, 90, 120, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = Math.cos(a) * radius;
    const py = Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.45, 0, Math.PI * 2);
  ctx.fillStyle = derelict ? '#3a2c14' : '#0e2f42';
  ctx.fill();
  ctx.stroke();
  // Docking arms.
  ctx.beginPath();
  ctx.moveTo(-radius * 1.5, 0);
  ctx.lineTo(-radius, 0);
  ctx.moveTo(radius, 0);
  ctx.lineTo(radius * 1.5, 0);
  ctx.stroke();
  ctx.restore();
  // Blinking beacon.
  const blink = Math.sin(time * 3) > 0;
  ctx.fillStyle = blink ? '#ff5a5a' : 'rgba(255, 90, 90, 0.25)';
  ctx.beginPath();
  ctx.arc(x, y - radius - 6, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawShip(ctx, pos, ship, time) {
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 0.75 + 0.25 * Math.sin(time * 42) + range(Math.random, -0.08, 0.08);
    const flame = 22 * flick;
    const grad = ctx.createLinearGradient(-12, 0, -12 - flame, 0);
    grad.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    grad.addColorStop(0.5, 'rgba(255, 120, 40, 0.8)');
    grad.addColorStop(1, 'rgba(255, 60, 20, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-10, -6);
    ctx.lineTo(-12 - flame, 0);
    ctx.lineTo(-10, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a slim survey dart, pale against the dark.
  const hull = ctx.createLinearGradient(0, -10, 0, 10);
  hull.addColorStop(0, '#e8f2ff');
  hull.addColorStop(0.5, '#9db8d8');
  hull.addColorStop(1, '#5a7292');
  ctx.fillStyle = hull;
  ctx.strokeStyle = '#dfeeff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-8, 11);
  ctx.lineTo(-14, 11);
  ctx.lineTo(-9, 0);
  ctx.lineTo(-14, -11);
  ctx.lineTo(-8, -11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit.
  ctx.fillStyle = '#37e0ff';
  ctx.beginPath();
  ctx.arc(8, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  // Survey dish on the flank.
  ctx.strokeStyle = '#cfe6ff';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(-2, -11, 4, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Soft engine glow under the ship, so it reads at a glance.
  ctx.fillStyle = 'rgba(120, 200, 255, 0.10)';
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, 26, 0, Math.PI * 2);
  ctx.fill();
}
