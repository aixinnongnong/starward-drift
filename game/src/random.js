// A small seeded random source (mulberry32). One seed makes one chart: the world generator,
// the discovery tables and the screenshot scenes all draw from it, so a seed always deals the
// same expedition and a staged scene is the same frame every time it is taken.

export function createRandom(seed) {
  let state = seed >>> 0;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    /** Float in [min, max). */
    range(min, max) {
      return min + next() * (max - min);
    },
    /** Integer in [min, max], both ends included. */
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    /** One item of the list. */
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    /** True with probability p. */
    chance(p) {
      return next() < p;
    },
    /**
     * One key of a [key, weight] table, by weight. The discovery tables in config.js are
     * written this way so a scan's odds read as a list.
     */
    weighted(pairs) {
      let total = 0;
      for (const [, weight] of pairs) total += weight;
      let roll = next() * total;
      for (const [key, weight] of pairs) {
        roll -= weight;
        if (roll <= 0) return key;
      }
      return pairs[pairs.length - 1][0];
    },
  };
}
