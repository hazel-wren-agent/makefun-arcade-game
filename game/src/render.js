// Everything Petalstorm draws: the garden backdrop, the wisp and its bolts, the four mite
// kinds (each its own bold shape and colour), thorn orbs, pickups, particles, floating score
// text, the HUD (score across the top, lives in the top-left corner, the wave at top-right,
// the chain meter under the score) and the title and game-over screens. The renderer reads
// the world; it never changes it.

import { CHAIN, COLORS, FIELD, PLAYER } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

export { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE };

const TAU = Math.PI * 2;

/** Slow-drifting petals behind the action, placed once from a fixed pattern (never random per frame). */
const DRIFT = [];
for (let i = 0; i < 42; i += 1) {
  DRIFT.push({
    x: ((i * 173) % 940) + 10,
    y: ((i * 251) % 700) + 10,
    r: 3 + (i % 4),
    speed: 6 + (i % 5) * 3,
    sway: (i % 7) * 0.9,
  });
}

function drawGarden(ctx, time) {
  const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  gradient.addColorStop(0, COLORS.skyTop);
  gradient.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.strokeStyle = 'rgba(169, 227, 75, 0.10)';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, FIELD.width - 20, FIELD.height - 20);
  ctx.fillStyle = COLORS.petalDrift;
  for (const petal of DRIFT) {
    const y = (petal.y + time * petal.speed) % FIELD.height;
    const x = petal.x + Math.sin(time * 0.7 + petal.sway) * 9;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.ellipse(x, y, petal.r, petal.r * 0.55, petal.sway, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawWisp(ctx, player, time) {
  if (!player.alive) return;
  const blink = player.invulnerableTimer > 0 && Math.floor(time * 14) % 2 === 0;
  ctx.save();
  ctx.translate(player.x, player.y);
  if (!blink) {
    // A soft halo, then the petal body pointing the way it aims, then the bright core.
    const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
    halo.addColorStop(0, 'rgba(255, 224, 102, 0.5)');
    halo.addColorStop(1, 'rgba(255, 224, 102, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, TAU);
    ctx.fill();
    ctx.rotate(player.angle);
    ctx.fillStyle = COLORS.wisp;
    ctx.beginPath();
    ctx.moveTo(17, 0);
    ctx.quadraticCurveTo(2, -11, -12, -8);
    ctx.quadraticCurveTo(-7, 0, -12, 8);
    ctx.quadraticCurveTo(2, 11, 17, 0);
    ctx.fill();
    ctx.fillStyle = COLORS.wispCore;
    ctx.beginPath();
    ctx.arc(1, 0, 6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawFoe(ctx, foe, time) {
  ctx.save();
  ctx.translate(foe.x, foe.y);
  const flash = foe.flash > 0.4;
  if (foe.kind === 'mite') {
    ctx.fillStyle = flash ? '#ffffff' : COLORS.mite;
    for (let leg = 0; leg < 6; leg += 1) {
      const a = (leg / 6) * TAU + Math.sin(time * 10 + foe.wobble) * 0.2;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * (foe.radius + 3), Math.sin(a) * (foe.radius + 3), 4.5, 2.4, a, 0, TAU);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, foe.radius, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#5f1020';
    ctx.beginPath();
    ctx.arc(-4, -3, 3, 0, TAU);
    ctx.arc(4, -3, 3, 0, TAU);
    ctx.fill();
  } else if (foe.kind === 'dart') {
    const aiming = foe.mode === 'aim';
    const angle = Math.atan2(foe.vy, foe.vx);
    ctx.rotate(foe.mode === 'chase' || foe.mode === 'rest' ? angle : Math.atan2(foe.dashY, foe.dashX));
    ctx.fillStyle = flash ? '#ffffff' : aiming && Math.floor(time * 12) % 2 === 0 ? '#ffffff' : COLORS.dart;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(-10, -9);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 9);
    ctx.closePath();
    ctx.fill();
  } else if (foe.kind === 'spitter') {
    ctx.fillStyle = flash ? '#ffffff' : COLORS.spitter;
    ctx.beginPath();
    ctx.arc(0, 0, foe.radius, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#4a1060';
    for (let spike = 0; spike < 5; spike += 1) {
      const a = (spike / 5) * TAU + time * 1.5;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 8, Math.sin(a) * 8, 3.4, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#f3d5ff';
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, TAU);
    ctx.fill();
  } else {
    // The bulb: a big thorn pod with a health ring that empties as it is worn down.
    ctx.fillStyle = flash ? '#ffffff' : COLORS.bulb;
    for (let spike = 0; spike < 9; spike += 1) {
      const a = (spike / 9) * TAU + Math.sin(foe.wobble) * 0.1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (foe.radius + 9), Math.sin(a) * (foe.radius + 9));
      ctx.lineTo(Math.cos(a + 0.24) * foe.radius * 0.8, Math.sin(a + 0.24) * foe.radius * 0.8);
      ctx.lineTo(Math.cos(a - 0.24) * foe.radius * 0.8, Math.sin(a - 0.24) * foe.radius * 0.8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, foe.radius, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#7a3c06';
    ctx.beginPath();
    ctx.arc(0, 0, foe.radius * 0.55, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#ffe8cc';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, foe.radius + 5, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, foe.hp / 9));
    ctx.stroke();
  }
  ctx.restore();
}

function drawPickup(ctx, pickup, time) {
  const bob = Math.sin(time * 4 + pickup.x) * 3;
  const fade = pickup.age > 11 ? (Math.floor(time * 8) % 2 === 0 ? 0.35 : 1) : 1;
  ctx.save();
  ctx.translate(pickup.x, pickup.y + bob);
  ctx.globalAlpha = fade;
  if (pickup.kind === 'fruit') {
    ctx.fillStyle = COLORS.fruit;
    ctx.beginPath();
    ctx.arc(0, 2, 10, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#69b34c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.quadraticCurveTo(2, -13, 8, -14);
    ctx.stroke();
  } else if (pickup.kind === 'heart') {
    ctx.fillStyle = COLORS.heart;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.bezierCurveTo(-15, -2, -9, -12, 0, -5);
    ctx.bezierCurveTo(9, -12, 15, -2, 0, 10);
    ctx.fill();
  } else {
    ctx.fillStyle = COLORS.rapid;
    ctx.beginPath();
    for (let petal = 0; petal < 5; petal += 1) {
      const a = (petal / 5) * TAU + time * 2.5;
      ctx.ellipse(Math.cos(a) * 7, Math.sin(a) * 7, 6, 3.4, a, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#e3fafc';
    ctx.beginPath();
    ctx.arc(0, 0, 3.6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawHud(ctx, world) {
  const { state } = world;
  ctx.save();
  ctx.textBaseline = 'top';
  // Lives, top-left corner: one petal-heart per life.
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = COLORS.inkDim;
  ctx.textAlign = 'left';
  ctx.fillText('LIVES', 24, 18);
  for (let i = 0; i < state.lives; i += 1) {
    ctx.save();
    ctx.translate(34 + i * 26, 52);
    ctx.fillStyle = COLORS.heart;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.bezierCurveTo(-12, -2, -7, -10, 0, -4);
    ctx.bezierCurveTo(7, -10, 12, -2, 0, 8);
    ctx.fill();
    ctx.restore();
  }
  // Score, across the top centre, with the chain multiplier and its draining meter.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.ink;
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 12);
  const mult = world.multiplier();
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = mult > 1 ? COLORS.wisp : COLORS.inkDim;
  ctx.fillText(mult > 1 ? `CHAIN x${mult}` : 'CHAIN x1', FIELD.width / 2, 50);
  ctx.fillStyle = 'rgba(241, 248, 233, 0.18)';
  ctx.fillRect(FIELD.width / 2 - 55, 70, 110, 5);
  ctx.fillStyle = COLORS.wisp;
  ctx.fillRect(FIELD.width / 2 - 55, 70, 110 * Math.max(0, state.chainTimer / CHAIN.windowSeconds), 5);
  // Wave, top-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.inkDim;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('WAVE', FIELD.width - 24, 18);
  ctx.fillStyle = COLORS.ink;
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(String(Math.max(1, state.wave)), FIELD.width - 24, 34);
  if (state.player.rapidTimer > 0) {
    ctx.fillStyle = COLORS.rapid;
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText('RAPID BLOOM', FIELD.width - 24, 72);
  }
  // The wave banner, centre screen, while it lasts.
  if (state.bannerTimer > 0 && state.screen === SCREEN_PLAY) {
    const alpha = Math.min(1, state.bannerTimer / 0.5);
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.ink;
    ctx.font = '800 54px system-ui, sans-serif';
    ctx.fillText(state.banner, FIELD.width / 2, FIELD.height / 2 - 130);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawTitle(ctx, world) {
  const { state } = world;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.wisp;
  ctx.font = '800 84px system-ui, sans-serif';
  ctx.fillText('PETALSTORM', FIELD.width / 2, 168);
  ctx.fillStyle = COLORS.ink;
  ctx.font = '600 24px system-ui, sans-serif';
  ctx.fillText('The thorn mites are swarming the sky garden.', FIELD.width / 2, 268);
  ctx.fillText('You are its last guardian wisp.', FIELD.width / 2, 300);
  ctx.fillStyle = COLORS.inkDim;
  ctx.font = '500 20px system-ui, sans-serif';
  ctx.fillText('WASD or arrow keys to fly · mouse to aim · hold click or Space to fire', FIELD.width / 2, 386);
  ctx.fillText('Chain kills back to back to raise the multiplier, up to x8 —', FIELD.width / 2, 418);
  ctx.fillText('but one hit breaks the chain and costs a life.', FIELD.width / 2, 446);
  ctx.fillStyle = COLORS.fruit;
  ctx.fillText('Sunfruit scores · hearts mend · the blue bloom fires twice as fast', FIELD.width / 2, 486);
  if (Math.floor(state.time * 1.6) % 2 === 0) {
    ctx.fillStyle = COLORS.ink;
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.fillText('CLICK OR PRESS ENTER TO START', FIELD.width / 2, 556);
  }
  ctx.restore();
}

function drawGameOver(ctx, world) {
  const { state } = world;
  ctx.save();
  ctx.fillStyle = 'rgba(4, 12, 7, 0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.danger;
  ctx.font = '800 72px system-ui, sans-serif';
  ctx.fillText('GAME OVER', FIELD.width / 2, 190);
  ctx.fillStyle = COLORS.ink;
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText(`FINAL SCORE  ${state.score}`, FIELD.width / 2, 306);
  ctx.font = '600 24px system-ui, sans-serif';
  ctx.fillStyle = COLORS.inkDim;
  ctx.fillText(`You held the garden to WAVE ${state.wave}`, FIELD.width / 2, 352);
  ctx.fillText(`BEST  ${Math.max(state.best, state.score)}`, FIELD.width / 2, 388);
  if (Math.floor(state.time * 1.6) % 2 === 0) {
    ctx.fillStyle = COLORS.ink;
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', FIELD.width / 2, 470);
  }
  ctx.restore();
}

/** Draw the whole frame for the world's current screen. */
export function draw(ctx, world) {
  const { state } = world;
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.sin(state.time * 91) * state.shake) / 2, (Math.cos(state.time * 83) * state.shake) / 2);
  }
  drawGarden(ctx, state.time);
  for (const pickup of state.pickups) drawPickup(ctx, pickup, state.time);
  for (const orb of state.orbs) {
    ctx.fillStyle = COLORS.orb;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, 6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fae8ff';
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, 2.4, 0, TAU);
    ctx.fill();
  }
  for (const foe of state.foes) drawFoe(ctx, foe, state.time);
  for (const bolt of state.bolts) {
    ctx.fillStyle = COLORS.bolt;
    ctx.beginPath();
    ctx.arc(bolt.x, bolt.y, PLAYER.boltRadius, 0, TAU);
    ctx.fill();
  }
  for (const particle of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - particle.age / particle.life);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (state.screen !== SCREEN_TITLE) drawWisp(ctx, state.player, state.time);
  ctx.textAlign = 'center';
  for (const floater of state.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - floater.age / floater.life);
    ctx.fillStyle = floater.color;
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(floater.text, floater.x, floater.y);
  }
  ctx.globalAlpha = 1;
  if (state.hurtTimer > 0) {
    ctx.fillStyle = `rgba(255, 40, 40, ${state.hurtTimer * 0.55})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }
  ctx.restore();
  if (state.screen === SCREEN_TITLE) {
    drawHud(ctx, world);
    drawTitle(ctx, world);
  } else {
    drawHud(ctx, world);
    if (state.screen === SCREEN_OVER) drawGameOver(ctx, world);
  }
}
