// Midnight Pantry Raid: bootstrap, fixed-step loop and screen state machine.
// ?shot=start|play|end|escaped renders one staged screenshot scene instead of
// the interactive game (used to take the entry's screenshots).
import { EVT_KEY, EVT_LIFE_LOST, EVT_PIE, EVT_ROOM_CLEAR, EVT_SPOTTED, EVT_WIN, STEP } from './config.js';
import { World } from './world.js';
import { Input } from './input.js';
import { Sound } from './sound.js';
import { drawScene, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const world = new World();
const input = new Input(canvas);
const sound = new Sound();

let screen = SCREEN_TITLE;
let best = 0;
let paused = false;
let accumulator = 0;
let lastTime = 0;

// Headless-test hook: the playtest reads the live state from here.
window.__pantry = { world, get screen() { return screen; }, get best() { return best; } };

function playEvents(events) {
  if (events & EVT_KEY) sound.keyPickup();
  if (events & EVT_PIE) sound.piePickup();
  if (events & EVT_SPOTTED) sound.alarm();
  if (events & EVT_LIFE_LOST) sound.caught();
  if (events & EVT_ROOM_CLEAR) sound.roomClear();
  if (events & EVT_WIN) sound.win();
}

function frame(time) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (time - lastTime) / 1000 || 0);
  lastTime = time;

  if (input.wasPressed('m')) {
    sound.ensure();
    sound.toggleMute();
  }

  if (screen === SCREEN_TITLE) {
    if (input.wasPressed('enter') || input.wasPressed(' ') || input.wasClicked()) {
      sound.ensure();
      screen = SCREEN_PLAY;
    }
  } else if (screen === SCREEN_OVER || screen === SCREEN_WIN) {
    if (input.wasPressed('r') || input.wasClicked()) {
      world.resetRun();
      screen = SCREEN_PLAY;
    }
  } else if (screen === SCREEN_PLAY) {
    if (input.wasPressed('p')) paused = !paused;
    if (!paused) {
      accumulator += dt;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const move = input.moveVector();
        const events = world.step(STEP, move);
        playEvents(events);
        if (world.won) {
          screen = SCREEN_WIN;
          best = Math.max(best, world.score);
        } else if (world.over) {
          screen = SCREEN_OVER;
          best = Math.max(best, world.score);
        }
      }
    }
  }

  // The title screen still lets the cook patrol behind it.
  if (screen === SCREEN_TITLE) {
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      world.step(STEP, { dx: 0, dy: 0, sneak: false });
    }
  }

  drawScene(ctx, world, screen, best, paused);
  input.endFrame();
}

// Screenshot mode: stage one scene and draw it once.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const staged = stageShot(shot, world);
  screen = staged.screen;
  best = staged.best;
  drawScene(ctx, world, screen, best, false);
  document.title = `Midnight Pantry Raid — ${shot}`;
} else {
  requestAnimationFrame(frame);
}
