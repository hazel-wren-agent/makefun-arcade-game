// Petalstorm's boot and frame loop: fit the garden to the window (letterboxed), read the
// keyboard and mouse into the world's control, step the simulation at its fixed rate, draw
// every frame, and play the sound each event asks for. A ?shot=start|play|end&seed=N address
// instead stages one deterministic scene and holds it, which is how the screenshots are taken.

import { FIELD, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, EVENT_BURST, EVENT_HURT, EVENT_OVER, EVENT_PICKUP, EVENT_SHOT, EVENT_WAVE, SCREEN_OVER, SCREEN_TITLE } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? '1') || 1;

const view = { scale: 1, left: 0, top: 0 };

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  view.left = (canvas.width - FIELD.width * view.scale) / 2;
  view.top = (canvas.height - FIELD.height * view.scale) / 2;
}
addEventListener('resize', fitCanvas);
fitCanvas();

function toField(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const dpr = canvas.width / rect.width;
  return {
    x: (clientX * dpr - view.left) / view.scale,
    y: (clientY * dpr - view.top) / view.scale,
  };
}

const audio = createAudio();
const input = createInput(canvas, toField);
const world = createWorld(shotName === null ? (Date.now() % 2147483647) + 1 : seed * 7919 + 13);

function playEvents(events) {
  if (events & EVENT_SHOT) audio.shoot();
  if (events & EVENT_BURST) audio.burst();
  if (events & EVENT_HURT) audio.hurt();
  if (events & EVENT_PICKUP) audio.pickup();
  if (events & EVENT_WAVE) audio.waveStart();
  if (events & EVENT_OVER) audio.gameOver();
}

function announce() {
  const { state } = world;
  status.textContent = state.screen === SCREEN_TITLE
    ? 'Petalstorm. Click or press Enter to start.'
    : state.screen === SCREEN_OVER
      ? `Game over. Final score ${state.score}, wave ${state.wave}. Press R to play again.`
      : `Score ${state.score}, wave ${state.wave}, ${state.lives} lives left.`;
}

if (shotName !== null) {
  // A staged scene: play it forward once, draw the held frame, and keep redrawing it (the
  // banner and blink animations read state.time, which no longer advances, so it is still).
  // window.__shotReady tells the screenshot driver the held frame is on screen.
  stageShot(shotName, world);
  let drawn = false;
  const renderShot = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#081a10';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.left, view.top);
    draw(ctx, world);
    if (!drawn) {
      drawn = true;
      window.__shotReady = true;
    }
    requestAnimationFrame(renderShot);
  };
  renderShot();
} else {
  let last = performance.now();
  let accumulator = 0;
  let wasScreen = world.state.screen;
  let overSince = 0;
  const frame = (now) => {
    accumulator += Math.min(0.1, (now - last) / 1000);
    last = now;
    const startWanted = input.mouse.down || input.takeEnter();
    // A click restarts only after the game-over screen has been up a moment, so the click
    // that fired the last bolt cannot skip it; R restarts at once.
    const restartWanted = input.takeRestart() || (input.mouse.down && now - overSince > 600);
    if (world.state.screen === SCREEN_TITLE && startWanted) {
      audio.unlock();
      world.reset();
      audio.waveStart();
    } else if (world.state.screen === SCREEN_OVER && restartWanted) {
      audio.unlock();
      world.reset();
      audio.waveStart();
    }
    const move = input.move();
    const control = {
      moveX: move.x,
      moveY: move.y,
      aimX: input.mouse.x,
      aimY: input.mouse.y,
      fire: input.firing(),
    };
    while (accumulator >= STEP) {
      playEvents(world.step(STEP, control));
      accumulator -= STEP;
    }
    if (world.state.screen !== wasScreen) {
      wasScreen = world.state.screen;
      if (wasScreen === SCREEN_OVER) overSince = now;
      announce();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#081a10';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.left, view.top);
    draw(ctx, world);
    requestAnimationFrame(frame);
  };
  announce();
  requestAnimationFrame(frame);
}
