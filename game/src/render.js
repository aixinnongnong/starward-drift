// Everything the player sees: the chart with its nebulae and starfields, planets painted by
// type, the ship and her engine fire, and the instrument layer over it — fuel and hull gauges,
// the score, a minimap, and the expedition log the whole voyage is judged by. Canvas 2D only,
// no images: every world is drawn from its numbers, so a screenshot is the game's own render.

import { FIND, PLANET_TYPES, SHIP, TANKS, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const TAU = Math.PI * 2;
const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

/** Deterministic little hash so a planet's craters and bands sit still between frames. */
function jitter(seed, index) {
  const x = Math.sin(seed * 12743.13 + index * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return m + ':' + String(s).padStart(2, '0');
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let view = { w: 1280, h: 800, dpr: 1 };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    view = { w: window.innerWidth, h: window.innerHeight, dpr };
    canvas.width = Math.round(view.w * dpr);
    canvas.height = Math.round(view.h * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function camera(state) {
    const ship = state.ship;
    return {
      x: Math.min(Math.max(ship.x - view.w / 2, 0), Math.max(0, WORLD.width - view.w)),
      y: Math.min(Math.max(ship.y - view.h / 2, 0), Math.max(0, WORLD.height - view.h)),
    };
  }

  function paintBackdrop(state, cam) {
    const grad = ctx.createLinearGradient(0, 0, 0, view.h);
    grad.addColorStop(0, '#070b1a');
    grad.addColorStop(0.6, '#0a1024');
    grad.addColorStop(1, '#0d0a1e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, view.w, view.h);
    // Nebulae drift slowest, far stars slower than near ones: three depths of space.
    for (const neb of state.chart.nebulae) {
      const x = neb.x - cam.x * 0.92;
      const y = neb.y - cam.y * 0.92;
      if (x < -neb.r || y < -neb.r || x > view.w + neb.r || y > view.h + neb.r) continue;
      const g = ctx.createRadialGradient(x, y, 0, x, y, neb.r);
      g.addColorStop(0, neb.hue + '0.27)');
      g.addColorStop(1, neb.hue + '0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - neb.r, y - neb.r, neb.r * 2, neb.r * 2);
    }
    for (const layer of [0.86, 0.97]) {
      for (const star of state.chart.stars) {
        const x = star.x - cam.x * layer;
        const y = star.y - cam.y * layer;
        if (x < -2 || y < -2 || x > view.w + 2 || y > view.h + 2) continue;
        const tw = 0.55 + 0.45 * Math.sin(state.time * 1.7 + star.tw);
        ctx.globalAlpha = (layer === 0.86 ? 0.4 : 0.85) * tw;
        ctx.fillStyle = '#dfe8ff';
        ctx.beginPath();
        ctx.arc(x, y, star.r * (layer === 0.86 ? 0.7 : 1), 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    // The chart's edge, so a pilot can see the surveyed ground end.
    ctx.strokeStyle = 'rgba(120,150,220,0.35)';
    ctx.setLineDash([10, 8]);
    ctx.strokeRect(-cam.x, -cam.y, WORLD.width, WORLD.height);
    ctx.setLineDash([]);
  }

  function paintPlanet(planet, cam) {
    const x = planet.x - cam.x;
    const y = planet.y - cam.y;
    const r = planet.radius;
    if (x < -r * 2 || y < -r * 2 || x > view.w + r * 2 || y > view.h + r * 2) return;
    const spec = PLANET_TYPES[planet.type];
    if (planet.ring) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.32);
      ctx.scale(1, 0.34);
      ctx.strokeStyle = 'rgba(210,200,180,0.5)';
      ctx.lineWidth = r * 0.16;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.45, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      ctx.restore();
    }
    const glow = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 1.5);
    glow.addColorStop(0, spec.glow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3);
    const body = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.15, x, y, r);
    body.addColorStop(0, spec.base);
    body.addColorStop(1, spec.deep);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.clip();
    paintSurface(planet, x, y, r);
    // Terminator: the night side.
    const shade = ctx.createLinearGradient(x - r, y, x + r, y);
    shade.addColorStop(0.55, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(2,4,14,0.55)');
    ctx.fillStyle = shade;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
    if (planet.ring) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.32);
      ctx.scale(1, 0.34);
      ctx.strokeStyle = 'rgba(225,215,190,0.65)';
      ctx.lineWidth = r * 0.14;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.45, Math.PI * 0.05, Math.PI * 0.95);
      ctx.stroke();
      ctx.restore();
    }
    // Name and survey state: the two things a pilot reads at a glance.
    ctx.textAlign = 'center';
    ctx.font = '600 13px ' + FONT;
    ctx.fillStyle = planet.scanned ? 'rgba(190,220,255,0.95)' : 'rgba(235,240,255,0.9)';
    ctx.fillText(planet.name, x, y - r - 14);
    ctx.font = '11px ' + FONT;
    if (planet.scanned) {
      ctx.fillStyle = 'rgba(140,230,170,0.9)';
      ctx.fillText('✓ ' + FIND[planet.find].label, x, y + r + 18);
    } else {
      ctx.fillStyle = 'rgba(255,214,120,0.95)';
      ctx.fillText('◆ unscanned · ' + spec.label, x, y + r + 18);
    }
  }

  /** Type-specific surface work, clipped to the disc: bands, caps, cracks, craters, swirls. */
  function paintSurface(planet, x, y, r) {
    const seed = planet.seed * 1000;
    ctx.save();
    if (planet.type === 'gas') {
      for (let band = 0; band < 6; band += 1) {
        ctx.fillStyle = band % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(40,20,70,0.12)';
        const by = y - r + (band + 0.5) * (r / 3) + Math.sin(planet.spin + band) * 2;
        ctx.fillRect(x - r, by - r / 6, r * 2, r / 3);
      }
    } else if (planet.type === 'ice') {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.ellipse(x, y - r * 0.82, r * 0.55, r * 0.24, 0, 0, TAU);
      ctx.ellipse(x, y + r * 0.85, r * 0.45, r * 0.2, 0, 0, TAU);
      ctx.fill();
    } else if (planet.type === 'volcanic') {
      ctx.strokeStyle = 'rgba(255,110,40,0.75)';
      ctx.lineWidth = 2;
      for (let crack = 0; crack < 5; crack += 1) {
        const a = jitter(seed, crack) * TAU;
        const d = jitter(seed, crack + 9) * r * 0.6;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
        ctx.lineTo(x + Math.cos(a + 0.5) * (d + r * 0.35), y + Math.sin(a + 0.5) * (d + r * 0.35));
        ctx.stroke();
      }
    } else if (planet.type === 'barren' || planet.type === 'desert') {
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      for (let crater = 0; crater < 6; crater += 1) {
        const a = jitter(seed, crater) * TAU;
        const d = jitter(seed, crater + 20) * r * 0.62;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.1 + jitter(seed, crater + 40) * 0.13), 0, TAU);
        ctx.fill();
      }
    } else {
      // Terran and ocean: drifting cloud swirls and, for terran, green coasts.
      if (planet.type === 'terran') {
        ctx.fillStyle = 'rgba(70,170,90,0.5)';
        for (let mass = 0; mass < 4; mass += 1) {
          const a = jitter(seed, mass) * TAU + planet.spin * 0.4;
          const d = jitter(seed, mass + 30) * r * 0.5;
          ctx.beginPath();
          ctx.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.34, r * 0.2, a, 0, TAU);
          ctx.fill();
        }
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = r * 0.09;
      for (let swirl = 0; swirl < 4; swirl += 1) {
        const a = jitter(seed, swirl + 50) * TAU + planet.spin;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4, r * 0.22, a, a + 2.2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function paintAsteroid(rock, cam) {
    const x = rock.x - cam.x;
    const y = rock.y - cam.y;
    if (x < -40 || y < -40 || x > view.w + 40 || y > view.h + 40) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.spin);
    ctx.fillStyle = '#6f6a60';
    ctx.strokeStyle = '#948d7e';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let point = 0; point < 8; point += 1) {
      const a = (point / 8) * TAU;
      const rr = rock.radius * (0.72 + jitter(rock.seed * 900, point) * 0.45);
      if (point === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function paintShip(state, cam) {
    const ship = state.ship;
    const x = ship.x - cam.x;
    const y = ship.y - cam.y;
    for (const p of state.particles) {
      const fade = 1 - p.age / p.life;
      ctx.globalAlpha = fade * 0.8;
      ctx.fillStyle = '#ffb35c';
      ctx.beginPath();
      ctx.arc(p.x - cam.x, p.y - cam.y, 2.4 * fade + 0.6, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle);
    if (state.thrusting) {
      const flicker = 0.8 + Math.random() * 0.45;
      const flame = ctx.createLinearGradient(-SHIP.radius, 0, -SHIP.radius - 20 * flicker, 0);
      flame.addColorStop(0, 'rgba(255,220,150,0.95)');
      flame.addColorStop(0.5, 'rgba(255,130,50,0.75)');
      flame.addColorStop(1, 'rgba(255,80,30,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-SHIP.radius + 2, -4.5);
      ctx.lineTo(-SHIP.radius - 20 * flicker, 0);
      ctx.lineTo(-SHIP.radius + 2, 4.5);
      ctx.closePath();
      ctx.fill();
    }
    // The survey ship Kestrel: a long dart with swept fins and a glass eye.
    const hull = ctx.createLinearGradient(-SHIP.radius, 0, SHIP.radius + 6, 0);
    hull.addColorStop(0, '#8d99ae');
    hull.addColorStop(0.6, '#e8edf5');
    hull.addColorStop(1, '#f7fafc');
    ctx.fillStyle = hull;
    ctx.strokeStyle = '#2c3646';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(SHIP.radius + 7, 0);
    ctx.lineTo(-SHIP.radius + 3, -6.5);
    ctx.lineTo(-SHIP.radius - 5, -12);
    ctx.lineTo(-SHIP.radius - 1, -2.5);
    ctx.lineTo(-SHIP.radius - 1, 2.5);
    ctx.lineTo(-SHIP.radius - 5, 12);
    ctx.lineTo(-SHIP.radius + 3, 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#57c7e8';
    ctx.beginPath();
    ctx.arc(3.5, 0, 3.4, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,40,60,0.6)';
    ctx.stroke();
    ctx.restore();
  }

  function bar(x, y, w, frac, fill, label, value) {
    ctx.textAlign = 'left';
    ctx.font = '600 11px ' + FONT;
    ctx.fillStyle = 'rgba(200,215,240,0.85)';
    ctx.fillText(label, x, y - 4);
    ctx.textAlign = 'right';
    ctx.fillText(value, x + w, y - 4);
    ctx.fillStyle = 'rgba(16,22,40,0.72)';
    ctx.fillRect(x, y, w, 9);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, 9);
    ctx.strokeStyle = 'rgba(150,175,220,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, 8);
  }

  function paintLog(state) {
    const w = 348;
    const x = view.w - w - 14;
    const y = 64;
    const entries = state.log.slice(-7);
    const h = 30 + entries.length * 17 + 8;
    ctx.fillStyle = 'rgba(8,12,26,0.78)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(130,160,220,0.45)';
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.textAlign = 'left';
    ctx.font = '700 12px ' + FONT;
    ctx.fillStyle = '#ffd678';
    ctx.fillText('EXPEDITION LOG', x + 12, y + 20);
    ctx.font = '11.5px ' + FONT;
    const colors = {
      info: '#b9c7e2', artifact: '#ffc46b', life: '#8bf0a4', data: '#8fd0ff',
      minerals: '#ffe28a', fuel: '#9fe8ff', hazard: '#ff9a8a', win: '#a4ffb8', empty: '#9aa7bd',
    };
    entries.forEach((entry, index) => {
      ctx.fillStyle = colors[entry.kind] || colors.info;
      wrapLine(entry.text, x + 12, y + 40 + index * 17, w - 24);
    });
  }

  /** One log line, clipped with an ellipsis: the panel shows one line per entry. */
  function wrapLine(text, x, y, maxWidth) {
    let shown = text;
    while (shown.length > 4 && ctx.measureText(shown).width > maxWidth) shown = shown.slice(0, -2);
    if (shown !== text) shown = shown.slice(0, -1) + '…';
    ctx.fillText(shown, x, y);
  }

  function paintMinimap(state) {
    const w = 176;
    const h = 132;
    const x = view.w - w - 14;
    const y = view.h - h - 14;
    ctx.fillStyle = 'rgba(8,12,26,0.78)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(130,160,220,0.45)';
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    const sx = w / WORLD.width;
    const sy = h / WORLD.height;
    for (const planet of state.chart.planets) {
      ctx.fillStyle = planet.scanned ? '#7ce79b' : '#ffd678';
      ctx.beginPath();
      ctx.arc(x + planet.x * sx, y + planet.y * sy, planet.scanned ? 2.6 : 3.2, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + state.ship.x * sx, y + state.ship.y * sy, 3, 0, TAU);
    ctx.fill();
    ctx.font = '600 9.5px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(190,205,235,0.8)';
    ctx.fillText('STAR CHART', x + 6, y + 12);
  }

  function paintHud(state, screen) {
    ctx.fillStyle = 'rgba(8,12,26,0.66)';
    ctx.fillRect(0, 0, view.w, 50);
    bar(16, 22, 168, state.fuel / TANKS.fuelMax, state.fuel < 25 ? '#ff7a5c' : '#57c7e8', 'FUEL', Math.round(state.fuel) + ' / ' + TANKS.fuelMax);
    bar(204, 22, 168, state.hull / TANKS.hullMax, state.hull < 30 ? '#ff7a5c' : '#7ce79b', 'HULL', Math.round(state.hull) + ' / ' + TANKS.hullMax);
    ctx.textAlign = 'left';
    ctx.font = '600 13px ' + FONT;
    ctx.fillStyle = '#e8eefc';
    ctx.fillText('Worlds read: ' + state.scannedCount + ' / ' + state.chart.planets.length, 396, 30);
    ctx.fillText('◆ Artifacts ' + state.artifacts + '   ▣ Data ' + state.data, 580, 30);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd678';
    ctx.font = '700 15px ' + FONT;
    ctx.fillText('SCORE ' + state.score, view.w - 16, 22);
    ctx.font = '600 12px ' + FONT;
    ctx.fillStyle = '#b9c7e2';
    ctx.fillText('T+' + formatTime(state.time), view.w - 16, 40);
    if (screen === SCREEN_PLAY) {
      ctx.textAlign = 'left';
      ctx.font = '11.5px ' + FONT;
      ctx.fillStyle = 'rgba(185,199,226,0.75)';
      ctx.fillText('W/↑ burn · A D steer · S brake · E scan · P pause — or hold the mouse to fly', 16, view.h - 16);
      if (state.nearPlanet) {
        ctx.textAlign = 'center';
        ctx.font = '700 16px ' + FONT;
        ctx.fillStyle = '#ffd678';
        ctx.fillText('Press E — scan ' + state.nearPlanet.name + '  (−' + TANKS.scanCost + ' fuel)', view.w / 2, view.h - 54);
      }
      if (state.banner && state.time < state.banner.until) {
        const cx = view.w / 2;
        ctx.fillStyle = 'rgba(10,16,34,0.85)';
        ctx.fillRect(cx - 240, 66, 480, 58);
        ctx.strokeStyle = 'rgba(255,214,120,0.7)';
        ctx.strokeRect(cx - 239.5, 66.5, 479, 57);
        ctx.textAlign = 'center';
        ctx.font = '700 19px ' + FONT;
        ctx.fillStyle = '#ffd678';
        ctx.fillText('✦ DISCOVERY — ' + state.banner.title, cx, 92);
        ctx.font = '12.5px ' + FONT;
        ctx.fillStyle = '#cfe0ff';
        ctx.fillText('logged at ' + state.banner.planet, cx, 112);
      }
    }
  }

  function paintWorld(state, cam) {
    paintBackdrop(state, cam);
    for (const planet of state.chart.planets) paintPlanet(planet, cam);
    for (const rock of state.chart.asteroids) paintAsteroid(rock, cam);
    for (const pulse of state.pulses) {
      ctx.strokeStyle = 'rgba(140,220,255,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pulse.x - cam.x, pulse.y - cam.y, pulse.r, 0, TAU);
      ctx.stroke();
    }
    paintShip(state, cam);
    // The way home is the way onward: a bearing tick toward the nearest unread world.
    if (state.nearPlanet === null && state.status === 'flying') paintBearing(state, cam);
  }

  function paintBearing(state, cam) {
    let target = null;
    let best = Infinity;
    for (const planet of state.chart.planets) {
      if (planet.scanned) continue;
      const d = Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y);
      if (d < best) { best = d; target = planet; }
    }
    if (!target) return;
    const angle = Math.atan2(target.y - state.ship.y, target.x - state.ship.x);
    const x = state.ship.x - cam.x + Math.cos(angle) * 34;
    const y = state.ship.y - cam.y + Math.sin(angle) * 34;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(255,214,120,0.8)';
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-4, -4.5);
    ctx.lineTo(-4, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function panel(title, lines, accent, dim = 0.82) {
    const w = Math.min(620, view.w - 60);
    const h = 118 + lines.length * 24;
    const x = (view.w - w) / 2;
    const y = (view.h - h) / 2;
    ctx.fillStyle = 'rgba(6,9,20,' + dim + ')';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.fillStyle = 'rgba(10,16,34,0.95)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.textAlign = 'center';
    ctx.font = '800 34px ' + FONT;
    ctx.fillStyle = accent;
    ctx.fillText(title, view.w / 2, y + 52);
    ctx.font = '14.5px ' + FONT;
    lines.forEach((line, index) => {
      ctx.fillStyle = index === lines.length - 1 ? '#ffd678' : '#cfe0ff';
      ctx.font = (index === lines.length - 1 ? '700 ' : '') + '14.5px ' + FONT;
      ctx.fillText(line, view.w / 2, y + 88 + index * 24);
    });
  }

  function draw(state, screen, best) {
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    const cam = camera(state);
    paintWorld(state, cam);
    if (screen === SCREEN_TITLE) {
      panel('STARWARD DRIFT', [
        'Chart the ' + state.chart.planets.length + ' worlds of an unread star system.',
        'Burn fuel to fly, scan each world, log what you find — mind the rocks.',
        'Steer A/D · burn W · brake S · scan E · or hold the mouse to fly',
        'Press Enter or click to launch',
      ], '#ffd678', 0.42);
      return;
    }
    paintHud(state, screen);
    paintLog(state);
    paintMinimap(state);
    if (screen === SCREEN_PAUSED) {
      panel('PAUSED', ['The chart holds its breath.', 'Press P or Enter to fly on'], '#8fd0ff');
    } else if (screen === SCREEN_OVER) {
      panel('EXPEDITION LOST', [
        state.lostReason,
        'Worlds read: ' + state.scannedCount + ' · Artifacts: ' + state.artifacts + ' · Data: ' + state.data,
        'Score ' + state.score + ' · Best ' + Math.max(best, state.score),
        'Press Enter to fly a new chart',
      ], '#ff9a8a');
    } else if (screen === SCREEN_WIN) {
      panel('CHART COMPLETE', [
        'Every world in the system has been read and logged.',
        'Artifacts: ' + state.artifacts + ' · Data: ' + state.data + ' · Time T+' + formatTime(state.time),
        'Score ' + state.score + ' (with fuel and hull bonuses) · Best ' + Math.max(best, state.score),
        'Press Enter to chart a new system',
      ], '#a4ffb8');
    }
  }

  return { draw };
}
