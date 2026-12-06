// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps,
// and the renderer paints what is there. Screens: title, play, paused, lost and complete.
// Events the world reports (a scan, a find, a hull strike, the end) drive the sounds and the
// screen-reader announcements.
//
// ?seed=N fixes the chart. ?shot=title|chart|discovery|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FIND, EVENT_HIT, EVENT_OVER, EVENT_SCAN, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_SCAN, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, readBest());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Expedition launched. ' + world.state.chart.planets.length + ' worlds to read.');
  }

  function finish() {
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (world.state.status === 'complete') {
      screen = SCREEN_WIN;
      announce('Chart complete. Score ' + world.state.score + '.');
    } else {
      screen = SCREEN_OVER;
      announce('Expedition lost. ' + world.state.lostReason + ' Score ' + world.state.score + '.');
    }
    audio.setThrust(false);
  }

  function controls() {
    const pointer = input.pointer();
    let turn = input.turn();
    let thrust = input.thrust();
    if (pointer && pointer.down) {
      // Mouse flight: nose toward the pointer (it sits where the ship is drawn, centre-out),
      // burning while held. The camera centres the ship, so page centre is the ship.
      const dx = pointer.x - window.innerWidth / 2;
      const dy = pointer.y - window.innerHeight / 2;
      if (Math.hypot(dx, dy) > 24) {
        const wanted = Math.atan2(dy, dx);
        let diff = wanted - world.state.ship.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        turn = Math.max(-1, Math.min(1, diff * 5));
        thrust = Math.abs(diff) < 0.9;
      }
    }
    const actions = input.takeActions();
    return { turn, thrust, brake: input.brake(), scan: Boolean(actions & ACTION_SCAN), actions };
  }

  function handleActions(actions) {
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      audio.unlock();
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.setThrust(false);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Flying.');
    }
  }

  function stepOnce() {
    const c = controls();
    handleActions(c.actions);
    if (screen !== SCREEN_PLAY && screen !== SCREEN_TITLE) return;
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { turn: 0, thrust: false, brake: false, scan: false });
      return;
    }
    const events = world.step(STEP, c);
    if (events & EVENT_SCAN) audio.scan();
    if (events & EVENT_FIND) audio.find();
    if (events & EVENT_HIT) {
      audio.hit();
      announce('Hull strike. Hull ' + Math.round(world.state.hull) + '.');
    }
    if (events & (EVENT_OVER | EVENT_WIN)) {
      if (events & EVENT_OVER) audio.over();
      else audio.find();
      finish();
    }
    audio.setThrust(world.state.thrusting && screen === SCREEN_PLAY);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (screen === SCREEN_PAUSED || screen === SCREEN_OVER || screen === SCREEN_WIN) {
      handleActions(input.takeActions());
      accumulator = 0;
    } else {
      while (accumulator >= STEP) {
        stepOnce();
        accumulator -= STEP;
        if (screen === SCREEN_PAUSED || screen === SCREEN_OVER || screen === SCREEN_WIN) {
          accumulator = 0;
          break;
        }
      }
    }
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.setThrust(false);
      announce('Paused.');
    }
  });

  announce('Starward Drift. Press Enter to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
