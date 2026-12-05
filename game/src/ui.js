// ui.js — one job: every interface element drawn over the sector.
// Top bar with the resource figures, the ship's log on the right, the
// mission objectives, the minimap, the discovery banner, and the title,
// complete, and game-over screens. All canvas, so a screenshot shows
// exactly what the player sees.

import { CONTROLS, GAME_TITLE, MISSION, RESOURCES, SECTOR_NAME, SHIP_NAME, VIEW_H, VIEW_W } from './config.js';
import { worldToScreen } from './render.js';

const PANEL = 'rgba(4, 10, 22, 0.78)';
const PANEL_EDGE = 'rgba(120, 190, 255, 0.35)';
const TEXT = '#dceaff';
const DIM = '#9db8d4';
const ACCENT = '#7dd8ff';
const GOOD = '#7dffb0';
const WARN = '#ffb347';
const BAD = '#ff6b6b';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

function bar(ctx, x, y, w, h, frac, color, bg) {
  ctx.fillStyle = bg || 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

function fmtTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function drawHud(ctx, state) {
  const { ship, log, world, camera, mission, elapsed } = state;

  // ---- Top bar: title + resource figures ----
  panel(ctx, 0, 0, VIEW_W, 46);
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px monospace';
  ctx.fillStyle = TEXT;
  ctx.fillText(`${GAME_TITLE}`, 14, 20);
  ctx.font = '11px monospace';
  ctx.fillStyle = DIM;
  ctx.fillText(`${SECTOR_NAME}  ·  SURVEY SHIP ${SHIP_NAME}  ·  T+${fmtTime(elapsed)}`, 14, 37);

  ctx.font = 'bold 15px monospace';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(`◈ ${mission.credits} cr`, 400, 20);
  ctx.font = '11px monospace';
  ctx.fillStyle = DIM;
  ctx.fillText('CREDITS', 400, 37);

  // Fuel gauge.
  ctx.fillStyle = DIM;
  ctx.fillText('FUEL', 520, 13);
  bar(ctx, 520, 19, 120, 12, ship.fuel / 100, ship.fuel > 25 ? ACCENT : BAD);
  ctx.fillStyle = TEXT;
  ctx.font = 'bold 12px monospace';
  ctx.fillText(`${Math.ceil(ship.fuel)}`, 646, 30);

  // Hull gauge.
  ctx.fillStyle = DIM;
  ctx.font = '11px monospace';
  ctx.fillText('HULL', 680, 13);
  bar(ctx, 680, 19, 120, 12, ship.hull / 100, ship.hull > 30 ? GOOD : BAD);
  ctx.fillStyle = TEXT;
  ctx.font = 'bold 12px monospace';
  ctx.fillText(`${Math.ceil(ship.hull)}`, 806, 30);

  // Cargo chips: the resource figure, always visible.
  ctx.font = '11px monospace';
  ctx.fillStyle = DIM;
  ctx.fillText('CARGO', 840, 13);
  let cx = 840;
  ctx.font = 'bold 12px monospace';
  for (const res of RESOURCES) {
    const n = mission.cargo[res] || 0;
    const label = `${res} ${n}`;
    ctx.fillStyle = n > 0 ? '#ffd76a' : DIM;
    ctx.fillText(label, cx, 30);
    cx += ctx.measureText(label).width + 16;
  }

  // ---- Right panel: mission + ship's log ----
  const px = VIEW_W - 268;
  panel(ctx, px, 54, 260, 240);
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px monospace';
  ctx.fillStyle = ACCENT;
  ctx.fillText('MISSION — CHART THE REACH', px + 12, 74);
  ctx.font = '12px monospace';
  const objectives = [
    [`Survey planets`, `${mission.surveys} / ${MISSION.surveysNeeded}`],
    [`Collect Xenocrystal`, `${mission.cargo['Xenocrystal'] || 0} / ${MISSION.xenocrystalsNeeded}`],
    [`Return to Waystation`, mission.returned ? 'DONE ✓' : '—'],
  ];
  let oy = 96;
  for (const [label, value] of objectives) {
    const done = value.includes('✓') || (label === 'Survey planets' && mission.surveys >= MISSION.surveysNeeded)
      || (label === 'Collect Xenocrystal' && (mission.cargo['Xenocrystal'] || 0) >= MISSION.xenocrystalsNeeded);
    ctx.fillStyle = done ? GOOD : TEXT;
    ctx.fillText((done ? '✓ ' : '○ ') + label, px + 12, oy);
    ctx.fillStyle = done ? GOOD : DIM;
    ctx.textAlign = 'right';
    ctx.fillText(value, px + 248, oy);
    ctx.textAlign = 'left';
    oy += 20;
  }
  ctx.fillStyle = DIM;
  ctx.fillText(`Speed ${Math.round(Math.hypot(ship.vx, ship.vy))} m/s`, px + 12, oy + 4);
  ctx.fillText(ship.autopilot ? 'Autopilot: ON — click to cancel' : 'Click a planet to set autopilot', px + 12, oy + 22);

  // Log: word-wrapped to the panel, newest entries last.
  panel(ctx, px, 302, 260, 300);
  ctx.font = 'bold 13px monospace';
  ctx.fillStyle = ACCENT;
  ctx.fillText("SHIP'S LOG", px + 12, 322);
  ctx.font = '11px monospace';
  const wrapWidth = 236;
  const wrapLine = (text) => {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const test = line === '' ? word : `${line} ${word}`;
      if (ctx.measureText(test).width > wrapWidth && line !== '') {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line !== '') lines.push(line);
    return lines;
  };
  const entries = log.slice(-9);
  let ly = 342;
  for (const entry of entries) {
    const lines = wrapLine(`${entry.time}  ${entry.text}`).slice(0, 2);
    for (const line of lines) {
      if (ly > 586) break;
      ctx.fillStyle = entry.kind === 'discovery' ? '#ffd76a' : entry.kind === 'warn' ? WARN : TEXT;
      ctx.fillText(line, px + 12, ly);
      ly += 16;
    }
    ly += 3;
  }
  if (entries.length === 0) {
    ctx.fillStyle = DIM;
    ctx.fillText('No entries yet — scan something.', px + 12, 342);
  }

  // ---- Minimap: the whole sector, bottom left ----
  const mw = 218;
  const mh = 152;
  const mx = 14;
  const my = VIEW_H - mh - 46;
  panel(ctx, mx, my, mw, mh);
  ctx.font = 'bold 11px monospace';
  ctx.fillStyle = ACCENT;
  ctx.fillText('SECTOR MAP', mx + 8, my + 15);
  const sx = (wx) => mx + 8 + (wx / 6000) * (mw - 16);
  const sy = (wy) => my + 22 + (wy / 4200) * (mh - 30);
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath();
  ctx.arc(sx(world.star.x), sy(world.star.y), 5, 0, Math.PI * 2);
  ctx.fill();
  for (const planet of world.planets) {
    ctx.fillStyle = planet.surveyed ? GOOD : planet.charted ? ACCENT : '#8fa8c8';
    ctx.beginPath();
    ctx.arc(sx(planet.x), sy(planet.y), planet.surveyed ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const station of world.stations) {
    ctx.fillStyle = station.derelict ? '#c9a86a' : '#7dd8ff';
    ctx.fillRect(sx(station.x) - 3, sy(station.y) - 3, 6, 6);
  }
  for (const anomaly of world.anomalies) {
    ctx.fillStyle = anomaly.harvested ? '#5a4a5a' : '#ff78dc';
    ctx.fillRect(sx(anomaly.x) - 2, sy(anomaly.y) - 2, 4, 4);
  }
  if (ship.autopilot) {
    ctx.strokeStyle = GOOD;
    ctx.beginPath();
    ctx.arc(sx(ship.autopilot.x), sy(ship.autopilot.y), 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Ship marker + view frustum.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx(ship.x), sy(ship.y), 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.strokeRect(sx(camera.x - 640), sy(camera.y - 360), (1280 / 6000) * (mw - 16), (720 / 4200) * (mh - 30));

  // ---- Bottom hint bar (playing only; title and end screens have their own) ----
  if (state.mode === 'playing') {
    ctx.font = '12px monospace';
    ctx.fillStyle = DIM;
    ctx.textAlign = 'center';
    ctx.fillText('WASD thrust · SPACE scan · E dock / survey · Click planet: autopilot · M mute · R restart', VIEW_W / 2, VIEW_H - 14);
  }

  // ---- Scan cooldown pip ----
  if (ship.scanTimer > 0) {
    ctx.fillStyle = DIM;
    ctx.textAlign = 'left';
    ctx.font = '11px monospace';
    ctx.fillText(`SCAN RECHARGING ${ship.scanTimer.toFixed(1)}s`, 14, 66);
  }

  // ---- Discovery banner ----
  if (state.banner) {
    const age = state.now - state.banner.at;
    const alpha = age < 0.3 ? age / 0.3 : age > 2.6 ? Math.max(0, 1 - (age - 2.6) / 0.6) : 1;
    if (alpha > 0) {
      ctx.globalAlpha = alpha;
      const bw = 560;
      const bx = (VIEW_W - bw) / 2;
      const by = 92;
      ctx.fillStyle = 'rgba(20, 16, 4, 0.88)';
      ctx.fillRect(bx, by, bw, 58);
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, 57);
      ctx.textAlign = 'center';
      ctx.font = 'bold 16px monospace';
      ctx.fillStyle = '#ffd76a';
      ctx.fillText(state.banner.title, VIEW_W / 2, by + 24);
      ctx.font = '12px monospace';
      ctx.fillStyle = TEXT;
      ctx.fillText(state.banner.sub, VIEW_W / 2, by + 44);
      ctx.globalAlpha = 1;
    }
  }
}

export function drawTitle(ctx, state) {
  const { world, camera } = state;
  // Dim the sector behind the title so the map still shows through.
  ctx.fillStyle = 'rgba(2, 4, 12, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('A  S U R V E Y  O F  T H E', VIEW_W / 2, 128);
  ctx.fillStyle = '#f2f7ff';
  ctx.font = 'bold 64px monospace';
  ctx.fillText(GAME_TITLE, VIEW_W / 2, 196);
  ctx.font = 'bold 17px monospace';
  ctx.fillStyle = ACCENT;
  ctx.fillText(`${SECTOR_NAME}  ·  SURVEY SHIP ${SHIP_NAME}`, VIEW_W / 2, 228);

  ctx.font = '14px monospace';
  ctx.fillStyle = TEXT;
  const lines = [
    'Seven worlds circle the star Aurelia. Nobody has charted them.',
    'Fly the Kestrel, scan what you find, and bring the map home.',
    'Fuel is finite. The belt is full of rocks. The signals are strange.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 268 + i * 22));

  // Controls card.
  const cw = 460;
  const cx = (VIEW_W - cw) / 2;
  const cy = 356;
  panel(ctx, cx, cy, cw, 26 + CONTROLS.length * 22);
  ctx.textAlign = 'left';
  ctx.font = 'bold 12px monospace';
  ctx.fillStyle = ACCENT;
  ctx.fillText('FLIGHT MANUAL', cx + 16, cy + 20);
  ctx.font = '13px monospace';
  CONTROLS.forEach(([key, action], i) => {
    const y = cy + 44 + i * 22;
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(key, cx + 16, y);
    ctx.fillStyle = TEXT;
    ctx.fillText(action, cx + 230, y);
  });

  // Launch prompt, pulsing.
  const pulse = 0.6 + 0.4 * Math.sin(state.now * 3);
  ctx.globalAlpha = pulse;
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = GOOD;
  ctx.fillText('▶  PRESS ENTER OR CLICK TO LAUNCH', VIEW_W / 2, 640);
  ctx.globalAlpha = 1;

  // Objective strip at the bottom.
  ctx.font = '12px monospace';
  ctx.fillStyle = DIM;
  ctx.fillText(`MISSION: survey ${MISSION.surveysNeeded} planets  ·  collect ${MISSION.xenocrystalsNeeded} Xenocrystal  ·  return to Waystation Kestrel`, VIEW_W / 2, 676);
}

export function drawEnd(ctx, state, won) {
  ctx.fillStyle = 'rgba(2, 4, 12, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  if (won) {
    ctx.fillStyle = GOOD;
    ctx.font = 'bold 52px monospace';
    ctx.fillText('MISSION COMPLETE', VIEW_W / 2, 150);
    ctx.fillStyle = TEXT;
    ctx.font = '16px monospace';
    ctx.fillText('The Reach is charted. The Kestrel came home.', VIEW_W / 2, 186);
  } else {
    ctx.fillStyle = BAD;
    ctx.font = 'bold 52px monospace';
    ctx.fillText('SIGNAL LOST', VIEW_W / 2, 150);
    ctx.fillStyle = TEXT;
    ctx.font = '15px monospace';
    ctx.fillText(state.ship.deathReason, VIEW_W / 2, 186);
  }

  const m = state.mission;
  const score = m.credits + m.surveys * 50 + (m.cargo['Xenocrystal'] || 0) * 80;
  const rows = [
    ['Final credits', `${m.credits} cr`],
    ['Planets surveyed', `${m.surveys} of 7`],
    ['Xenocrystal recovered', `${m.cargo['Xenocrystal'] || 0}`],
    ['Cargo — He-3 / Ice / Alloy', `${m.cargo['He-3'] || 0} / ${m.cargo['Ice'] || 0} / ${m.cargo['Alloy'] || 0}`],
    ['Time in the Reach', fmtTime(state.elapsed)],
    ['CARTOGRAPHER SCORE', `${score}`],
  ];
  const bw = 520;
  const bx = (VIEW_W - bw) / 2;
  const by = 220;
  panel(ctx, bx, by, bw, 40 + rows.length * 26);
  ctx.textAlign = 'left';
  rows.forEach(([label, value], i) => {
    const y = by + 30 + i * 26;
    const last = i === rows.length - 1;
    ctx.font = last ? 'bold 15px monospace' : '13px monospace';
    ctx.fillStyle = last ? '#ffd76a' : TEXT;
    ctx.fillText(label, bx + 20, y);
    ctx.textAlign = 'right';
    ctx.fillText(value, bx + bw - 20, y);
    ctx.textAlign = 'left';
  });

  // Discoveries recap.
  const found = state.log.filter((e) => e.kind === 'discovery');
  ctx.textAlign = 'center';
  ctx.font = 'bold 13px monospace';
  ctx.fillStyle = ACCENT;
  ctx.fillText('DISCOVERIES LOGGED', VIEW_W / 2, by + 40 + rows.length * 26 + 18);
  ctx.font = '12px monospace';
  ctx.fillStyle = TEXT;
  found.slice(0, 6).forEach((entry, i) => {
    ctx.fillText(`${entry.time}  ${entry.text}`, VIEW_W / 2, by + 40 + rows.length * 26 + 42 + i * 18);
  });
  if (found.length === 0) {
    ctx.fillStyle = DIM;
    ctx.fillText('Nothing was ever found. The Reach keeps its secrets.', VIEW_W / 2, by + 40 + rows.length * 26 + 42);
  }

  ctx.font = 'bold 16px monospace';
  ctx.fillStyle = GOOD;
  const pulse = 0.6 + 0.4 * Math.sin(state.now * 3);
  ctx.globalAlpha = pulse;
  ctx.fillText('Press R to fly again', VIEW_W / 2, 668);
  ctx.globalAlpha = 1;
}
