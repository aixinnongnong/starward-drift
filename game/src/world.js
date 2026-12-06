// The expedition itself: one star chart, dealt from a seed — planets worth reaching, drifting
// asteroids, and the ship that crosses between them. This module owns the rules: how the ship
// drifts, what a scan costs and finds, when the hull gives out, and when the chart is done.
// It knows nothing of keys, canvas or sound; main.js feeds it controls and render.js paints it.

import { FIND, FLEET, PLANET_TYPES, SHIP, STEP, TANKS, TYPE_DEAL, WORLD } from './config.js';
import { FIND_LINES, planetName } from './names.js';

export const EVENT_SCAN = 1;
export const EVENT_FIND = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_WIN = 16;

const TAU = Math.PI * 2;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Deal one chart: planets spaced apart, asteroids adrift, stars and nebulae for the backdrop. */
function dealChart(rng) {
  const planets = [];
  const taken = new Set();
  const spawn = { x: WORLD.width / 2, y: WORLD.height / 2 };
  for (let index = 0; index < FLEET.planetCount; index += 1) {
    let x = 0;
    let y = 0;
    for (let attempt = 0; attempt < 60; attempt += 1) {
      x = rng.range(220, WORLD.width - 220);
      y = rng.range(220, WORLD.height - 220);
      const clear = distance(x, y, spawn.x, spawn.y) > FLEET.planetSpacing
        && planets.every((p) => distance(x, y, p.x, p.y) > FLEET.planetSpacing);
      if (clear) break;
    }
    const type = TYPE_DEAL[index % TYPE_DEAL.length];
    planets.push({
      id: index,
      name: planetName(rng, taken),
      type,
      x,
      y,
      radius: type === 'gas' ? rng.range(52, 66) : rng.range(28, 46),
      ring: type === 'gas' || rng.chance(0.18),
      spin: rng.range(0, TAU),
      spinRate: rng.range(0.008, 0.03),
      seed: rng.next(),
      scanned: false,
      find: null,
    });
  }
  const asteroids = [];
  for (let index = 0; index < FLEET.asteroidCount; index += 1) {
    asteroids.push({
      x: rng.range(80, WORLD.width - 80),
      y: rng.range(80, WORLD.height - 80),
      vx: rng.range(-16, 16),
      vy: rng.range(-16, 16),
      radius: rng.range(9, 22),
      spin: rng.range(0, TAU),
      spinRate: rng.range(-0.4, 0.4),
      seed: rng.next(),
    });
  }
  const stars = [];
  for (let index = 0; index < 420; index += 1) {
    stars.push({ x: rng.range(0, WORLD.width), y: rng.range(0, WORLD.height), r: rng.range(0.6, 1.9), tw: rng.range(0, TAU) });
  }
  const nebulae = [];
  for (let index = 0; index < 9; index += 1) {
    nebulae.push({
      x: rng.range(0, WORLD.width),
      y: rng.range(0, WORLD.height),
      r: rng.range(260, 560),
      hue: rng.pick(['rgba(64,50,140,', 'rgba(20,80,110,', 'rgba(120,40,90,', 'rgba(30,60,120,']),
    });
  }
  return { planets, asteroids, stars, nebulae, spawn };
}

export function createWorld(rng) {
  const state = {
    ship: { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2 },
    fuel: TANKS.fuelMax,
    hull: TANKS.hullMax,
    score: 0,
    artifacts: 0,
    data: 0,
    scannedCount: 0,
    time: 0,
    status: 'flying', // flying | complete | lost
    lostReason: '',
    nearPlanet: null,
    banner: null, // { title, line, until } — a find, shown big while it lasts
    log: [],
    particles: [],
    pulses: [], // scan rings, { x, y, r, max }
    hitCooldown: 0,
    thrusting: false,
    chart: null,
  };

  function log(text, kind) {
    state.log.push({ t: state.time, text, kind });
    if (state.log.length > 60) state.log.shift();
  }

  function reset() {
    const chart = dealChart(rng);
    state.chart = chart;
    state.ship = { x: chart.spawn.x, y: chart.spawn.y, vx: 0, vy: 0, angle: -Math.PI / 2 };
    state.fuel = TANKS.fuelMax;
    state.hull = TANKS.hullMax;
    state.score = 0;
    state.artifacts = 0;
    state.data = 0;
    state.scannedCount = 0;
    state.time = 0;
    state.status = 'flying';
    state.lostReason = '';
    state.nearPlanet = null;
    state.banner = null;
    state.log = [];
    state.particles = [];
    state.pulses = [];
    state.hitCooldown = 0;
    state.thrusting = false;
    log('Expedition launched. ' + chart.planets.length + ' worlds on the chart, none of them read.', 'info');
    log('Fuel full, hull sound. The first scan is the hardest: choosing where.', 'info');
  }

  /**
   * Scan one planet for real: pay the fuel, roll its table, apply the find, write the log.
   * The game calls this from the step when the pilot orders it; the screenshot scenes call
   * it directly, so a staged frame's log is a log a real scan wrote.
   */
  function scan(planet) {
    if (planet.scanned || state.status !== 'flying') return 0;
    planet.scanned = true;
    state.scannedCount += 1;
    state.fuel = Math.max(0, state.fuel - TANKS.scanCost);
    const kind = rng.weighted(PLANET_TYPES[planet.type].weights);
    planet.find = kind;
    const find = FIND[kind];
    state.score += find.score;
    state.pulses.push({ x: planet.x, y: planet.y, r: planet.radius, max: planet.radius + TANKS.scanRangePad });
    let events = EVENT_SCAN;
    if (kind === 'artifact') state.artifacts += 1;
    if (kind === 'data') state.data += 1;
    if (kind === 'fuel') state.fuel = Math.min(TANKS.fuelMax, state.fuel + find.amount);
    if (kind === 'hazard') {
      state.hull = Math.max(0, state.hull - find.hull);
      events |= EVENT_HIT;
    }
    if (kind !== 'empty' && kind !== 'hazard') events |= EVENT_FIND;
    const line = rng.pick(FIND_LINES[kind]);
    log(planet.name + ' (' + PLANET_TYPES[planet.type].label + '): ' + find.label + '. ' + line, kind);
    state.banner = { title: find.label, planet: planet.name, until: state.time + 3.4 };
    if (state.hull <= 0) {
      state.status = 'lost';
      state.lostReason = 'The hull gave out over ' + planet.name + '.';
      events |= EVENT_OVER;
    } else if (state.scannedCount >= state.chart.planets.length) {
      state.status = 'complete';
      state.score += Math.round(state.fuel) * 2 + Math.round(state.hull);
      log('Chart complete. Every world read, and the ship still flying.', 'win');
      events |= EVENT_WIN;
    }
    return events;
  }

  function nearestScannable() {
    let best = null;
    let bestDistance = Infinity;
    for (const planet of state.chart.planets) {
      if (planet.scanned) continue;
      const d = distance(state.ship.x, state.ship.y, planet.x, planet.y) - planet.radius;
      if (d < bestDistance) {
        bestDistance = d;
        best = planet;
      }
    }
    return bestDistance <= TANKS.scanRangePad ? best : null;
  }

  function spawnParticles(dt) {
    const ship = state.ship;
    const back = ship.angle + Math.PI;
    for (let index = 0; index < 3; index += 1) {
      state.particles.push({
        x: ship.x + Math.cos(back) * SHIP.radius,
        y: ship.y + Math.sin(back) * SHIP.radius,
        vx: Math.cos(back + rng.range(-0.3, 0.3)) * rng.range(60, 130) + ship.vx * 0.4,
        vy: Math.sin(back + rng.range(-0.3, 0.3)) * rng.range(60, 130) + ship.vy * 0.4,
        life: rng.range(0.25, 0.55),
        age: 0,
      });
    }
    void dt;
  }

  /**
   * Advance one fixed step. `controls` is { turn, thrust, brake, scan } as input.js reads
   * them; the screenshot scenes pass an autopilot's word instead.
   */
  function step(dt, controls) {
    if (state.status !== 'flying') return 0;
    let events = 0;
    const ship = state.ship;
    state.time += dt;
    state.hitCooldown = Math.max(0, state.hitCooldown - dt);

    ship.angle += controls.turn * SHIP.turnRate * dt;
    state.thrusting = Boolean(controls.thrust && state.fuel > 0);
    if (state.thrusting) {
      const speed = Math.hypot(ship.vx, ship.vy);
      const bite = speed > SHIP.softTopSpeed ? 0.25 : 1;
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * bite * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * bite * dt;
      state.fuel = Math.max(0, state.fuel - TANKS.thrustBurn * dt);
      spawnParticles(dt);
    }
    if (controls.brake) {
      const keep = Math.pow(SHIP.brake, dt);
      ship.vx *= keep;
      ship.vy *= keep;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // The chart's edge is a wall of warning buoys: bounce off it, gently.
    if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.6; }
    if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.6; }
    if (ship.x > WORLD.width - SHIP.radius) { ship.x = WORLD.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.6; }
    if (ship.y > WORLD.height - SHIP.radius) { ship.y = WORLD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.6; }

    for (const rock of state.chart.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.spin += rock.spinRate * dt;
      if (rock.x < rock.radius || rock.x > WORLD.width - rock.radius) rock.vx *= -1;
      if (rock.y < rock.radius || rock.y > WORLD.height - rock.radius) rock.vy *= -1;
      rock.x = Math.min(WORLD.width - rock.radius, Math.max(rock.radius, rock.x));
      rock.y = Math.min(WORLD.height - rock.radius, Math.max(rock.radius, rock.y));
      const d = distance(ship.x, ship.y, rock.x, rock.y);
      if (d < rock.radius + SHIP.radius && state.hitCooldown <= 0) {
        const impact = Math.hypot(ship.vx - rock.vx, ship.vy - rock.vy);
        const damage = Math.max(2, Math.round(impact / 22));
        state.hull = Math.max(0, state.hull - damage);
        state.hitCooldown = 0.9;
        // Bounce away along the line of centres, keeping most of the speed.
        const nx = (ship.x - rock.x) / (d || 1);
        const ny = (ship.y - rock.y) / (d || 1);
        const along = ship.vx * nx + ship.vy * ny;
        ship.vx -= 1.7 * along * nx;
        ship.vy -= 1.7 * along * ny;
        log('Hull strike on a drifting rock. −' + damage + ' hull. The chart did not mark it.', 'hazard');
        events |= EVENT_HIT;
        if (state.hull <= 0) {
          state.status = 'lost';
          state.lostReason = 'Broken on an unmarked rock, mid-chart.';
          events |= EVENT_OVER;
        }
      }
    }

    for (const planet of state.chart.planets) planet.spin += planet.spinRate * dt;
    state.nearPlanet = nearestScannable();
    if (controls.scan && state.nearPlanet) events |= scan(state.nearPlanet);

    for (const p of state.particles) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    state.particles = state.particles.filter((p) => p.age < p.life);
    for (const pulse of state.pulses) pulse.r += 190 * dt;
    state.pulses = state.pulses.filter((pulse) => pulse.r < pulse.max);

    if (state.status === 'flying' && state.fuel <= 0) {
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed < 24) {
        state.status = 'lost';
        state.lostReason = 'Out of fuel, adrift between worlds.';
        log('The tanks read empty. The ship keeps her silence now.', 'hazard');
        events |= EVENT_OVER;
      }
    }
    return events;
  }

  reset();
  return { state, reset, scan, step };
}

export { STEP };
