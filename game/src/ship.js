// ship.js — one job: the survey ship's physics and state.
// Thrust with inertia and drift, fuel that only falls while thrusting,
// hull that only falls on impacts, and an autopilot that steers the ship
// toward a clicked waypoint until the pilot takes over again.

import { SHIP, WORLD_H, WORLD_W } from './config.js';

export function createShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // nose up
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    thrusting: false,
    autopilot: null, // {x, y} world waypoint, or null
    scanTimer: 0, // seconds until the next scan is allowed
    scanPulse: null, // {r, max} expanding scan ring, or null
    dockTimer: 0, // seconds spent docked on the current survey
    docking: null, // site being surveyed, or null
    dead: false,
    deathReason: '',
  };
}

function clampSpeed(ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
}

function steerToward(ship, tx, ty, dt) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 24) {
    ship.autopilot = null;
    return false;
  }
  const want = Math.atan2(dy, dx);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const step = Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, diff));
  ship.angle += step;
  // Only burn when roughly lined up, so the ship visibly turns first.
  if (Math.abs(diff) < 0.7 && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.accel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.accel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.thrustDrain * dt);
    ship.thrusting = true;
  }
  return true;
}

export function updateShip(ship, input, dt, onExhaust) {
  if (ship.dead) return;
  ship.thrusting = false;
  if (ship.scanTimer > 0) ship.scanTimer -= dt;
  if (ship.scanPulse) {
    ship.scanPulse.r += dt * 620;
    if (ship.scanPulse.r >= ship.scanPulse.max) ship.scanPulse = null;
  }

  let ax = 0;
  let ay = 0;
  if (input.left) ax -= 1;
  if (input.right) ax += 1;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;

  if (ax !== 0 || ay !== 0) {
    // Manual thrust cancels autopilot: the pilot is flying now.
    ship.autopilot = null;
    const len = Math.hypot(ax, ay);
    const tx = ax / len;
    const ty = ay / len;
    if (ship.fuel > 0) {
      ship.vx += tx * SHIP.accel * dt;
      ship.vy += ty * SHIP.accel * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.thrustDrain * dt);
      ship.thrusting = true;
      const want = Math.atan2(ty, tx);
      let diff = want - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.angle += Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, diff));
    }
  } else if (ship.autopilot) {
    steerToward(ship, ship.autopilot.x, ship.autopilot.y, dt);
  }

  // Drag: the ship drifts, it never stops dead.
  const drag = Math.exp(-SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  clampSpeed(ship);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Soft world edge: bounce back in-bounds instead of leaving the sector.
  if (ship.x < 60) { ship.x = 60; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_W - 60) { ship.x = WORLD_W - 60; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 60) { ship.y = 60; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_H - 60) { ship.y = WORLD_H - 60; ship.vy = -Math.abs(ship.vy) * 0.5; }

  if (ship.thrusting && onExhaust) {
    onExhaust(ship.x - Math.cos(ship.angle) * 16, ship.y - Math.sin(ship.angle) * 16,
      ship.angle + Math.PI);
  }

  if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 4) {
    ship.dead = true;
    ship.deathReason = 'Out of fuel — Kestrel drifted dark among the stars.';
  }
}

// A hard knock: bounce off and lose hull. Returns true when a hit landed.
export function collideShip(ship, cx, cy, radius, push) {
  const dx = ship.x - cx;
  const dy = ship.y - cy;
  const dist = Math.hypot(dx, dy);
  const min = radius + 14;
  if (dist >= min || dist === 0) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  const into = ship.vx * nx + ship.vy * ny;
  if (into < 0) {
    const speed = Math.abs(into);
    ship.vx -= 2 * into * nx;
    ship.vy -= 2 * into * ny;
    ship.vx *= 0.6;
    ship.vy *= 0.6;
    const damage = Math.min(26, 4 + speed * 0.09);
    ship.hull = Math.max(0, ship.hull - damage);
    if (ship.hull <= 0) {
      ship.dead = true;
      ship.deathReason = 'Hull breached — Kestrel broke apart on impact.';
    }
  }
  if (push) {
    ship.x = cx + nx * min;
    ship.y = cy + ny * min;
  }
  return true;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
