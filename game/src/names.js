// Planet names, built from syllables so no chart repeats a name and none is borrowed from a
// game or a film: two or three syllables, then sometimes a numeral or a survey letter, the way
// a cartographer's catalogue would list a world nobody has stood on yet.

const OPEN = ['Ve', 'Kal', 'Tho', 'Mir', 'Asa', 'Ore', 'Sel', 'Dra', 'Ith', 'Vor', 'Hal', 'Nyx', 'Cor', 'Ael', 'Rus', 'Tal'];
const MIDDLE = ['spe', 'ran', 'tho', 'mia', 'vek', 'lor', 'sun', 'gar', 'ith', 'ora', 'quen', 'dil'];
const CLOSE = ['ra', 'on', 'is', 'um', 'ath', 'ea', 'or', 'une', ' prime', ' Minor'];
const NUMERAL = ['II', 'III', 'IV', 'V', 'VI', 'VII', 'IX'];

export function planetName(rng, taken) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    let name = rng.pick(OPEN) + rng.pick(MIDDLE);
    if (rng.chance(0.45)) name += rng.pick(MIDDLE);
    name += rng.pick(CLOSE);
    if (rng.chance(0.4)) name += ' ' + rng.pick(NUMERAL);
    if (!taken.has(name)) {
      taken.add(name);
      return name;
    }
  }
  const fallback = 'Survey ' + rng.int(100, 999);
  taken.add(fallback);
  return fallback;
}

/** Short flavour lines the log adds under a find, one per find kind, picked by the scan's roll. */
export const FIND_LINES = {
  artifact: [
    'A machine older than the chart itself, still warm.',
    'It hums when the ship passes. The crew says nothing.',
    'No maker’s mark. The catalogue has no page for it.',
  ],
  life: [
    'Green in the survey scope, moving against the wind.',
    'Something down there is breathing with the tides.',
    'The signal repeats every eleven seconds. It is not ours.',
  ],
  data: [
    'A dead probe’s memory, gladly given up.',
    'The chart corrects itself in three places.',
    'Old star fixes, still true after a thousand years.',
  ],
  minerals: [
    'Veins bright enough to read by.',
    'The assay drone comes back dusted gold.',
    'Enough here to ballast a fleet.',
  ],
  fuel: [
    'Ice-locked tanks from a ship that never filed a plan.',
    'Someone cached this against a worse day. Today is ours.',
    'Cold, clean, and exactly what the gauge wanted.',
  ],
  hazard: [
    'The hull ticks like a cooling stove. Medics on standby.',
    'Counts off the scale near the pole. Backing away.',
    'The paint on the prow will not forgive this.',
  ],
  empty: [
    'Dust, silence, and a very good view.',
    'Nothing that wants naming. Onward.',
    'The log-keeper writes “quiet” and underlines it.',
  ],
};
