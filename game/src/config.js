// config.js — every fixed number and named place of VOIDLIGHT CARTOGRAPHER.
// One job: hold the game's constants and the sector's named bodies so the
// rest of the code never hard-codes a planet, a price, or a screen size.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const WORLD_W = 6000;
export const WORLD_H = 4200;

export const SECTOR_NAME = 'AURELIA REACH';
export const SHIP_NAME = 'KESTREL';
export const GAME_TITLE = 'VOIDLIGHT CARTOGRAPHER';

export const STAR = {
  name: 'Aurelia',
  x: 3000,
  y: 2100,
  radius: 190,
  color: '#ffd9a0',
  core: '#fff3d6',
};

export const HOME_STATION = {
  name: 'Waystation Kestrel',
  x: 2280,
  y: 1560,
  radius: 34,
};

// Planets: orbit radius and angle are measured from the star. Each planet
// carries its survey reward, its harvest yield, and the palette its
// pre-rendered surface is painted from.
export const PLANETS = [
  {
    name: 'Emberfall', kind: 'lava world', orbit: 520, angle: 0.6,
    radius: 46, reward: 140, yield: { resource: 'Alloy', amount: 6 },
    palette: { deep: '#3a0d02', mid: '#a3320b', light: '#ff7a2a', spot: '#ffd23e' },
  },
  {
    name: 'Tidehollow', kind: 'ocean world', orbit: 760, angle: 2.4,
    radius: 58, reward: 120, yield: { resource: 'Ice', amount: 8 },
    palette: { deep: '#04263e', mid: '#0e6f8f', light: '#37c4d6', spot: '#b8f2e6' },
  },
  {
    name: 'Verdance', kind: 'jungle world', orbit: 980, angle: 4.4,
    radius: 52, reward: 160, yield: { resource: 'Xenocrystal', amount: 2 },
    palette: { deep: '#0a2e12', mid: '#1f7a33', light: '#7fd069', spot: '#d9f99d' },
  },
  {
    name: 'Rustwatch', kind: 'desert world', orbit: 1240, angle: 1.5,
    radius: 48, reward: 110, yield: { resource: 'Alloy', amount: 5 },
    palette: { deep: '#3d1c08', mid: '#a85c1e', light: '#e8a04c', spot: '#f5d6a0' },
  },
  {
    name: 'Glassmere', kind: 'ice world', orbit: 1520, angle: 3.5,
    radius: 44, reward: 130, yield: { resource: 'Ice', amount: 7 },
    palette: { deep: '#12303f', mid: '#5fa8b8', light: '#cfeef5', spot: '#ffffff' },
  },
  {
    name: 'Pale Choir', kind: 'ringed gas giant', orbit: 1860, angle: 5.5,
    radius: 86, reward: 180, yield: { resource: 'He-3', amount: 9 },
    palette: { deep: '#4a3a1c', mid: '#b3924a', light: '#ecd9a0', spot: '#fff6d8' },
    ringed: true,
  },
  {
    name: 'Hollow', kind: 'barren rock', orbit: 2140, angle: 0.1,
    radius: 38, reward: 90, yield: { resource: 'Alloy', amount: 4 },
    palette: { deep: '#1c1c22', mid: '#5a5a66', light: '#9a9aa8', spot: '#d5d5de' },
  },
];

// Derelict stations drifting far from the lanes. Docking one charts it.
export const DERELICTS = [
  { name: 'Derelict Meridian', x: 980, y: 3300, radius: 30, reward: 150 },
  { name: 'Derelict Vesper', x: 5050, y: 900, radius: 30, reward: 150 },
  { name: 'Derelict Halcyon', x: 5200, y: 3350, radius: 30, reward: 150 },
];

// Signal anomalies: strange readings worth a Xenocrystal each.
export const ANOMALIES = [
  { name: 'Signal Anomaly A-1', x: 1450, y: 1150, radius: 26 },
  { name: 'Signal Anomaly A-2', x: 4300, y: 3050, radius: 26 },
  { name: 'Signal Anomaly A-3', x: 2950, y: 3900, radius: 26 },
];

export const ASTEROID_BELT = { inner: 1380, outer: 1680, count: 110 };
export const ASTEROID_FIELD = { count: 40 };

export const MISSION = {
  surveysNeeded: 5,
  xenocrystalsNeeded: 3,
  surveyReward: 0, // per-planet reward comes from the planet itself
};

export const SHIP = {
  accel: 260,
  maxSpeed: 360,
  drag: 0.42,
  turnRate: 5.2,
  fuelMax: 100,
  thrustDrain: 5.5,
  hullMax: 100,
  scanCooldown: 3.0,
  scanRange: 950,
  dockRange: 130,
  dockSpeed: 70,
};

export const PRICES = {
  surveyBase: 0,
  anomaly: 220,
  derelict: 150,
  refuel: 0,
};

export const RESOURCES = ['He-3', 'Xenocrystal', 'Ice', 'Alloy'];

export const CONTROLS = [
  ['W A S D / Arrows', 'thrust'],
  ['SPACE', 'scan pulse'],
  ['E', 'dock / survey / harvest'],
  ['Click a planet', 'autopilot waypoint'],
  ['M', 'mute sound'],
  ['R', 'restart'],
  ['ENTER', 'launch'],
];
