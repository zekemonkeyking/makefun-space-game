// world.js — one job: build the sector from a seed.
// Places the star, the seven planets on their orbits, the derelict
// stations, the signal anomalies, and the asteroids (belt + scattered
// field). Nothing here draws anything; render.js paints what this returns.

import {
  ANOMALIES, ASTEROID_BELT, ASTEROID_FIELD, DERELICTS,
  HOME_STATION, PLANETS, STAR, WORLD_H, WORLD_W,
} from './config.js';
import { mulberry32, range } from './random.js';

export function buildWorld(seed) {
  const rng = mulberry32(seed);

  const planets = PLANETS.map((p, i) => {
    const x = STAR.x + Math.cos(p.angle) * p.orbit;
    const y = STAR.y + Math.sin(p.angle) * p.orbit;
    return {
      ...p,
      id: `planet-${i}`,
      x,
      y,
      surveyed: false,
      harvested: false,
      charted: false,
      // Pre-baked surface detail so every render of this planet matches.
      craters: Array.from({ length: 14 }, () => ({
        dx: range(rng, -0.7, 0.7),
        dy: range(rng, -0.7, 0.7),
        r: range(rng, 0.06, 0.2),
        shade: rng(),
      })),
      bands: Array.from({ length: 5 }, () => ({
        y: range(rng, -0.8, 0.8),
        w: range(rng, 0.08, 0.3),
        shade: rng(),
      })),
    };
  });

  const stations = [
    {
      ...HOME_STATION,
      id: 'home',
      derelict: false,
      charted: true,
      label: HOME_STATION.name,
    },
    ...DERELICTS.map((d, i) => ({
      ...d,
      id: `derelict-${i}`,
      derelict: true,
      charted: false,
      surveyed: false,
      label: d.name,
    })),
  ];

  const anomalies = ANOMALIES.map((a, i) => ({
    ...a,
    id: `anomaly-${i}`,
    charted: false,
    harvested: false,
    pulse: range(rng, 0, Math.PI * 2),
    label: a.name,
  }));

  const asteroids = [];
  for (let i = 0; i < ASTEROID_BELT.count; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = range(rng, ASTEROID_BELT.inner, ASTEROID_BELT.outer);
    asteroids.push(makeAsteroid(rng, STAR.x + Math.cos(angle) * dist,
      STAR.y + Math.sin(angle) * dist));
  }
  for (let i = 0; i < ASTEROID_FIELD.count; i++) {
    asteroids.push(makeAsteroid(rng, range(rng, 200, WORLD_W - 200),
      range(rng, 200, WORLD_H - 200)));
  }

  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const layerStars = [];
    const count = [260, 160, 90][layer];
    for (let i = 0; i < count; i++) {
      layerStars.push({
        x: rng() * WORLD_W,
        y: rng() * WORLD_H,
        r: range(rng, 0.5, 1.6 + layer * 0.5),
        twinkle: range(rng, 0, Math.PI * 2),
      });
    }
    stars.push(layerStars);
  }

  return { star: STAR, planets, stations, anomalies, asteroids, stars };
}

function makeAsteroid(rng, x, y) {
  return {
    x,
    y,
    radius: range(rng, 8, 20),
    rotation: range(rng, 0, Math.PI * 2),
    spin: range(rng, -0.4, 0.4),
    // Jagged outline, baked once so the rock keeps its shape.
    verts: Array.from({ length: 9 }, (_, k) => ({
      angle: (k / 9) * Math.PI * 2,
      dist: range(rng, 0.72, 1.08),
    })),
    shade: range(rng, 0.25, 0.55),
  };
}

// Nearest chartable body (planet, station, anomaly) within range of a point.
export function nearestSite(world, x, y, maxDist) {
  let best = null;
  let bestDist = maxDist;
  const consider = (site) => {
    const d = Math.hypot(site.x - x, site.y - y) - (site.radius || 0);
    if (d < bestDist) {
      bestDist = d;
      best = site;
    }
  };
  for (const p of world.planets) consider(p);
  for (const s of world.stations) consider(s);
  for (const a of world.anomalies) consider(a);
  return best;
}
