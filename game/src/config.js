// Starward Drift — tuning constants. Everything the other modules need to agree on lives here:
// the size of the star chart, how the ship flies, what a scan costs, and the planet types with
// the colours and discovery odds each one carries.

/** The chart is one big rectangle of space; the camera follows the ship inside it. */
export const WORLD = { width: 3600, height: 2700 };

/** Fixed simulation step, in seconds: the world advances in these and only these. */
export const STEP = 1 / 60;

/** localStorage key for the best expedition score. */
export const BEST_KEY = 'starward-drift-best';

export const SHIP = {
  radius: 11,
  /** Acceleration while the engine burns, pixels per second squared. */
  thrust: 250,
  /** How fast the nose swings, radians per second. */
  turnRate: 3.4,
  /** Brake strength: velocity is multiplied by this each second while braking. */
  brake: 0.12,
  /** Top speed is soft: thrust stops biting past this, drift does the rest. */
  softTopSpeed: 340,
};

export const TANKS = {
  fuelMax: 100,
  hullMax: 100,
  /** Fuel burned per second of thrust. Drifting is free: a thrifty pilot crosses on a few seconds of burn a leg. */
  thrustBurn: 1.6,
  /** Fuel one long-range scan costs. */
  scanCost: 1,
  /** How close, centre to centre, the ship must be to scan a planet. */
  scanRangePad: 95,
};

export const FLEET = {
  planetCount: 14,
  asteroidCount: 26,
  /** Planets keep at least this far from each other and from the spawn point. */
  planetSpacing: 430,
};

/** What a scan can turn up, and what each find is worth. */
export const FIND = {
  artifact: { score: 120, label: 'Precursor artifact' },
  life: { score: 200, label: 'Signs of life' },
  data: { score: 45, label: 'Star-chart data' },
  minerals: { score: 60, label: 'Rich mineral veins' },
  fuel: { score: 25, label: 'Frozen fuel cache', amount: 36 },
  hazard: { score: 0, label: 'Radiation surge', hull: 12 },
  empty: { score: 10, label: 'Dust and silence' },
};

/**
 * The planet types. `weights` is the discovery table for a scan of that type, as
 * [find, weight] pairs; `bands` and `glow` drive how render.js paints the world.
 */
export const PLANET_TYPES = {
  terran: {
    label: 'Terran',
    base: '#3f7fbf', deep: '#274b73', glow: 'rgba(110,180,255,0.35)',
    weights: [['life', 3], ['artifact', 2], ['data', 3], ['minerals', 2], ['fuel', 2], ['empty', 2]],
  },
  ocean: {
    label: 'Ocean',
    base: '#2b6fd6', deep: '#173f7d', glow: 'rgba(90,170,255,0.4)',
    weights: [['life', 3], ['data', 3], ['artifact', 2], ['fuel', 2], ['empty', 3]],
  },
  desert: {
    label: 'Desert',
    base: '#c98d4b', deep: '#7d5326', glow: 'rgba(230,180,100,0.3)',
    weights: [['artifact', 3], ['minerals', 3], ['data', 2], ['empty', 3], ['hazard', 1]],
  },
  ice: {
    label: 'Ice',
    base: '#bcd8e8', deep: '#6d93ad', glow: 'rgba(200,230,250,0.4)',
    weights: [['fuel', 4], ['data', 2], ['minerals', 2], ['empty', 3]],
  },
  volcanic: {
    label: 'Volcanic',
    base: '#8f4433', deep: '#4d2018', glow: 'rgba(255,120,60,0.4)',
    weights: [['minerals', 4], ['hazard', 3], ['artifact', 1], ['empty', 2]],
  },
  gas: {
    label: 'Gas giant',
    base: '#b08cc7', deep: '#5f4477', glow: 'rgba(190,150,230,0.35)',
    weights: [['fuel', 4], ['data', 3], ['hazard', 2], ['empty', 2]],
  },
  barren: {
    label: 'Barren',
    base: '#8d8578', deep: '#4f4a41', glow: 'rgba(170,160,140,0.25)',
    weights: [['artifact', 2], ['minerals', 2], ['empty', 5], ['data', 1]],
  },
};

/** The order types are dealt to planets in, so every chart holds a mix. */
export const TYPE_DEAL = [
  'terran', 'desert', 'ice', 'gas', 'ocean', 'volcanic', 'barren',
  'desert', 'terran', 'gas', 'ice', 'barren', 'ocean', 'volcanic',
];
