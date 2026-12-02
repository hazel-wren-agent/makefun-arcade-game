// The screenshot scenes behind ?shot=start|play|end. Each plays the real rules forward from a
// fresh world at the fixed step, steered by an autopilot, so the frame is what a short game
// really looks like and the same seed always gives the same frame. The play pilot fights
// properly — it aims at the nearest mite, keeps its distance and backs away from orbs — while
// the end scene's pilot panics: it chases mites head-on and never dodges, so the swarm catches
// it, as it catches a hurried player.

import { FIELD, STEP } from './config.js';
import { EVENT_OVER, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 24;
const END_LIMIT_SECONDS = 420;

/** Steer toward a point at range `keep` from the nearest mite, aim at it, and fire. */
function fightingPilot(state) {
  const player = state.player;
  let target = null;
  let targetDist = Infinity;
  for (const foe of state.foes) {
    const d = Math.hypot(foe.x - player.x, foe.y - player.y);
    if (d < targetDist) {
      targetDist = d;
      target = foe;
    }
  }
  let moveX = 0;
  let moveY = 0;
  let aimX = player.x + 40;
  let aimY = player.y;
  if (target !== null) {
    aimX = target.x;
    aimY = target.y;
    const dx = player.x - target.x;
    const dy = player.y - target.y;
    const keep = 210;
    moveX = targetDist < keep ? dx : targetDist > keep + 90 ? -dx : -dy * 0.4;
    moveY = targetDist < keep ? dy : targetDist > keep + 90 ? -dy : dx * 0.4;
  }
  // Back away from any thorn orb about to arrive.
  for (const orb of state.orbs) {
    const d = Math.hypot(orb.x - player.x, orb.y - player.y);
    if (d < 90) {
      moveX += player.x - orb.x;
      moveY += player.y - orb.y;
    }
  }
  // Keep off the walls.
  if (player.x < 90) moveX += 60;
  if (player.x > FIELD.width - 90) moveX -= 60;
  if (player.y < 110) moveY += 60;
  if (player.y > FIELD.height - 90) moveY -= 60;
  return { moveX, moveY, aimX, aimY, fire: target !== null && targetDist < 460 };
}

/** Charge the nearest mite and fire wildly: brave, brief, and exactly how runs end. */
function panickedPilot(state) {
  const player = state.player;
  let target = null;
  let targetDist = Infinity;
  for (const foe of state.foes) {
    const d = Math.hypot(foe.x - player.x, foe.y - player.y);
    if (d < targetDist) {
      targetDist = d;
      target = foe;
    }
  }
  if (target === null) return { moveX: 0, moveY: 0, aimX: player.x + 40, aimY: player.y, fire: false };
  return {
    moveX: target.x - player.x,
    moveY: target.y - player.y,
    aimX: target.x,
    aimY: target.y,
    fire: targetDist < 380,
  };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen the frame should show.
 */
export function stageShot(name, world) {
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { moveX: 0, moveY: 0, aimX: 0, aimY: 0, fire: false });
    return SCREEN_TITLE;
  }
  world.reset();
  const pilot = name === 'end' ? panickedPilot : fightingPilot;
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    if (world.step(STEP, pilot(world.state)) & EVENT_OVER) break;
    if (name === 'play' && world.state.wave >= 3 && world.state.score > 900) {
      // The frame should catch the new wave mid-fight, not the quiet second before it
      // spawns: play on until the garden is busy again (or a few seconds pass).
      for (let j = 0; j < 4 / STEP && world.state.foes.length < 5; j += 1) {
        if (world.step(STEP, pilot(world.state)) & EVENT_OVER) break;
      }
      break;
    }
  }
  return world.state.screen === SCREEN_OVER ? SCREEN_OVER : SCREEN_PLAY;
}
