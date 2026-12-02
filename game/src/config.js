// Petalstorm tuning: the garden's size, the fixed step the simulation runs at, the palette the
// renderer paints with, and every number that balances the wisp, its bolts and the four mite
// kinds. One place to tune the game; world.js and render.js read, never invent, these values.

/** The garden, in logical pixels. The canvas letterboxes this field into the window. */
export const FIELD = { width: 960, height: 720 };

/** The simulation's fixed step, in seconds: the same step live play and the staged shots run. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 13,
  speed: 268,
  startLives: 3,
  maxLives: 5,
  fireInterval: 0.145,
  rapidInterval: 0.075,
  rapidSeconds: 8,
  invulnerableSeconds: 2,
  boltSpeed: 660,
  boltRadius: 4,
  boltLife: 0.9,
};

/** How a kill chain pays: each kill within the window adds one link; every 4 links raise the multiplier by 1, to x8. */
export const CHAIN = { windowSeconds: 2.5, linksPerStep: 4, maxMultiplier: 8 };

/** The four mite kinds: radius, hit points, speed, score and the wave each first appears in. */
export const FOES = {
  mite: { radius: 13, hp: 1, speed: 98, score: 50, firstWave: 1 },
  dart: { radius: 11, hp: 1, speed: 120, score: 80, firstWave: 2 },
  spitter: { radius: 14, hp: 2, speed: 82, score: 120, firstWave: 3 },
  bulb: { radius: 27, hp: 6, speed: 44, score: 200, firstWave: 4 },
};

/** Enemy thorn orbs: slow enough to read, fast enough to matter. */
export const ORB = { radius: 6, speed: 196, life: 4.5, reloadSeconds: 2.3, keepDistance: 262 };

/** Pickup drop chances on a kill, and what each pickup does. */
export const DROPS = { fruitChance: 0.085, heartChance: 0.03, rapidChance: 0.05, life: 14 };
export const FRUIT_SCORE = 150;

/** Wave shape: how many mites a wave sends, and how the spawn gap tightens as waves climb. */
export const WAVES = {
  baseCount: 4,
  perWave: 2,
  spawnStart: 1.05,
  spawnPerWave: 0.07,
  spawnMin: 0.34,
  clearBonusPerWave: 50,
  bannerSeconds: 1.7,
};

/** Bold, high-contrast colours on a deep garden green: the eye stays on the nearest threat. */
export const COLORS = {
  skyTop: '#123524',
  skyBottom: '#081a10',
  petalDrift: '#2e5d3f',
  wisp: '#ffe066',
  wispCore: '#fff3bf',
  bolt: '#ffd43b',
  mite: '#ff6b6b',
  dart: '#f783ac',
  spitter: '#da77f2',
  bulb: '#ffa94d',
  orb: '#e599f7',
  fruit: '#ffa94d',
  heart: '#ff8787',
  rapid: '#66d9e8',
  ink: '#f1f8e9',
  inkDim: '#a9c6a4',
  danger: '#ff5252',
};
