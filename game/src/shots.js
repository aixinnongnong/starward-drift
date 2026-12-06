// The screenshot scenes behind ?shot=title|chart|discovery|end. Each one is staged with the
// game's own machinery — real scans through world.scan, real flight through world.step under
// a simple pilot — so every screenshot is a frame the game itself produces, and the same
// seed stages the same frame every time.

import { STEP, TANKS } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

/**
 * The pilot's word for one step toward a planet: match a desired velocity — toward the
 * world, slower as it nears — by aiming the nose along the velocity error and burning while
 * the error is large. It flies the way the game rewards: a short burn, a long drift, a
 * gentle arrival inside scan range instead of a wreck against the scenery.
 */
function pilotControls(state, planet) {
  const ship = state.ship;
  const dx = planet.x - ship.x;
  const dy = planet.y - ship.y;
  const dist = Math.hypot(dx, dy) - planet.radius;
  const wanted = Math.min(230, Math.max(36, dist * 0.55));
  const dvx = (dx / (Math.hypot(dx, dy) || 1)) * wanted - ship.vx;
  const dvy = (dy / (Math.hypot(dx, dy) || 1)) * wanted - ship.vy;
  const error = Math.hypot(dvx, dvy);
  let turn = 0;
  let thrust = false;
  if (error > 14) {
    let diff = Math.atan2(dvy, dvx) - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    turn = Math.max(-1, Math.min(1, diff * 4));
    thrust = Math.abs(diff) < 0.45;
  }
  return { turn, thrust, brake: false, scan: dist <= TANKS.scanRangePad - 6 };
}

/** Fly the pilot's course to a planet and scan it; returns once the scan lands. */
function flyToAndScan(world, planet, maxSeconds) {
  const state = world.state;
  for (let t = 0; t < maxSeconds; t += STEP) {
    const before = planet.scanned;
    world.step(STEP, pilotControls(state, planet));
    if (!before && planet.scanned) return true;
    if (state.status !== 'flying') return planet.scanned;
  }
  return planet.scanned;
}

/** The nearest unscanned planet to the ship, the pilot's next port of call. */
function nearestUnscanned(world) {
  const ship = world.state.ship;
  let best = null;
  let bestDist = Infinity;
  for (const planet of world.state.chart.planets) {
    if (planet.scanned) continue;
    const d = Math.hypot(planet.x - ship.x, planet.y - ship.y);
    if (d < bestDist) {
      bestDist = d;
      best = planet;
    }
  }
  return best;
}

/**
 * Stage the named scene in `world` and return the screen to draw over it.
 * - title: the chart at rest behind the title card.
 * - chart: mid-expedition — four worlds read, the log written, fuel partly spent.
 * - discovery: the moment a find lands, banner up, one world still to read nearby.
 * - end: the whole chart read, the completion card over the finished map.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'chart' || name === 'discovery' || name === 'end') {
    const count = name === 'end' ? state.chart.planets.length : name === 'chart' ? 4 : 3;
    for (let done = 0; done < count; done += 1) {
      const target = nearestUnscanned(world);
      if (!target || !flyToAndScan(world, target, 90)) break;
    }
    // A short cruise afterward, so the frame shows a ship under way, not parked on a scan.
    const next = nearestUnscanned(world);
    if (next && name !== 'end') {
      for (let t = 0; t < 2.2; t += STEP) {
        const controls = pilotControls(state, next);
        controls.scan = false;
        world.step(STEP, controls);
        if (state.status !== 'flying') break;
      }
    }
    if (name === 'discovery') {
      // Rewind the banner clock so the discovery card is up in the frame.
      if (state.banner) state.banner.until = state.time + 30;
    }
    if (name === 'end') return { screen: SCREEN_WIN };
    return { screen: SCREEN_PLAY };
  }
  // Title: park the ship off the chart's grandest world — a ringed giant if it dealt one —
  // and let the chart breathe behind the card, so the cover shows a place, not empty space.
  let grandest = state.chart.planets[0];
  for (const planet of state.chart.planets) {
    if (planet.radius > grandest.radius) grandest = planet;
  }
  state.ship.x = grandest.x - grandest.radius - 330;
  state.ship.y = grandest.y + grandest.radius + 30;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.ship.angle = Math.atan2(grandest.y - state.ship.y, grandest.x - state.ship.x);
  for (let t = 0; t < 3; t += STEP) world.step(STEP, { turn: 0, thrust: false, brake: false, scan: false });
  return { screen: SCREEN_TITLE };
}
