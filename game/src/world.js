// The Petalstorm simulation: the wisp, its petal bolts, the four thorn-mite kinds, thorn orbs,
// pickups, particles and the wave director. Pure state and rules — no drawing, no DOM — stepped
// at a fixed rate with a control ({moveX, moveY, aimX, aimY, fire}) that live play builds from
// the keyboard and mouse and the staged shots build from an autopilot. step() returns the
// events that happened (bit flags) so main.js can play the matching sounds.

import { CHAIN, DROPS, FIELD, FOES, FRUIT_SCORE, ORB, PLAYER, WAVES } from './config.js';
import { createRandom } from './random.js';

export const EVENT_SHOT = 1;
export const EVENT_BURST = 2;
export const EVENT_HURT = 4;
export const EVENT_PICKUP = 8;
export const EVENT_WAVE = 16;
export const EVENT_OVER = 32;
export const EVENT_SPLIT = 64;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

function distance(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.hypot(dx, dy);
}

/** The spawn list for a wave: a readable mix that unlocks a new kind every wave or two. */
function wavePlan(random, wave) {
  const plan = [];
  const count = WAVES.baseCount + wave * WAVES.perWave;
  for (let i = 0; i < count; i += 1) {
    const roll = random.next();
    let kind = 'mite';
    if (wave >= FOES.bulb.firstWave && roll < 0.1) kind = 'bulb';
    else if (wave >= FOES.spitter.firstWave && roll < 0.3) kind = 'spitter';
    else if (wave >= FOES.dart.firstWave && roll < 0.55) kind = 'dart';
    plan.push(kind);
  }
  return plan;
}

/** A point on the garden's edge, never within 150 px of the wisp, so nothing spawns on top of it. */
function spawnPoint(random, player) {
  for (let tries = 0; tries < 12; tries += 1) {
    const side = random.int(0, 3);
    const x = side === 0 || side === 1 ? random.range(30, FIELD.width - 30) : side === 2 ? 26 : FIELD.width - 26;
    const y = side === 0 ? 26 : side === 1 ? FIELD.height - 26 : random.range(30, FIELD.height - 30);
    if (distance(x, y, player.x, player.y) > 150) return { x, y };
  }
  return { x: FIELD.width / 2, y: 30 };
}

export function createWorld(seed) {
  const random = createRandom(seed);
  const state = {
    screen: SCREEN_TITLE,
    time: 0,
    score: 0,
    best: 0,
    lives: PLAYER.startLives,
    wave: 0,
    chain: 0,
    chainTimer: 0,
    player: null,
    bolts: [],
    foes: [],
    orbs: [],
    pickups: [],
    particles: [],
    floaters: [],
    queue: [],
    spawnTimer: 0,
    banner: '',
    bannerTimer: 0,
    hurtTimer: 0,
    shake: 0,
    overAt: 0,
  };

  function freshPlayer() {
    return {
      x: FIELD.width / 2,
      y: FIELD.height / 2,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      fireTimer: 0,
      invulnerableTimer: 0,
      rapidTimer: 0,
      alive: true,
    };
  }

  function reset() {
    state.screen = SCREEN_PLAY;
    state.time = 0;
    state.score = 0;
    state.lives = PLAYER.startLives;
    state.wave = 0;
    state.chain = 0;
    state.chainTimer = 0;
    state.player = freshPlayer();
    state.bolts = [];
    state.foes = [];
    state.orbs = [];
    state.pickups = [];
    state.particles = [];
    state.floaters = [];
    state.queue = [];
    state.spawnTimer = 0;
    state.banner = '';
    state.bannerTimer = 0;
    state.hurtTimer = 0;
    state.shake = 0;
    startWave(1);
  }

  function startWave(wave) {
    state.wave = wave;
    state.queue = wavePlan(random, wave);
    state.spawnTimer = 0.6;
    state.banner = `WAVE ${wave}`;
    state.bannerTimer = WAVES.bannerSeconds;
  }

  function multiplier() {
    return Math.min(CHAIN.maxMultiplier, 1 + Math.floor(state.chain / CHAIN.linksPerStep));
  }

  function burstParticles(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.range(0, TAU);
      const v = random.range(speed * 0.3, speed);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        life: random.range(0.25, 0.6),
        age: 0,
        size: random.range(2, 5),
        color,
      });
    }
  }

  function addFloater(x, y, text, color) {
    state.floaters.push({ x, y, text, color, age: 0, life: 0.9 });
  }

  function spawnFoe(kind, at = null) {
    const spec = FOES[kind];
    const point = at ?? spawnPoint(random, state.player);
    state.foes.push({
      kind,
      x: point.x,
      y: point.y,
      vx: 0,
      vy: 0,
      hp: spec.hp + (kind === 'bulb' ? Math.floor(state.wave / 3) : 0),
      radius: spec.radius,
      wobble: random.range(0, TAU),
      mode: 'chase',
      modeTimer: 0,
      dashX: 0,
      dashY: 0,
      fireTimer: random.range(1, ORB.reloadSeconds),
      flash: 0,
    });
  }

  function killFoe(foe, events) {
    const gained = FOES[foe.kind].score * multiplier();
    state.score += gained;
    state.chain += 1;
    state.chainTimer = CHAIN.windowSeconds;
    addFloater(foe.x, foe.y - foe.radius - 4, `+${gained}`, '#ffe066');
    burstParticles(foe.x, foe.y, foe.kind === 'mite' ? '#ff6b6b' : foe.kind === 'dart' ? '#f783ac' : foe.kind === 'spitter' ? '#da77f2' : '#ffa94d', foe.kind === 'bulb' ? 26 : 12, 240);
    if (foe.kind === 'bulb') {
      spawnFoe('mite', { x: foe.x - 16, y: foe.y });
      spawnFoe('mite', { x: foe.x + 16, y: foe.y });
      events |= EVENT_SPLIT;
    }
    const roll = random.next();
    if (roll < DROPS.fruitChance) state.pickups.push({ kind: 'fruit', x: foe.x, y: foe.y, age: 0 });
    else if (roll < DROPS.fruitChance + DROPS.rapidChance) state.pickups.push({ kind: 'rapid', x: foe.x, y: foe.y, age: 0 });
    else if (roll < DROPS.fruitChance + DROPS.rapidChance + DROPS.heartChance && state.lives < PLAYER.maxLives) {
      state.pickups.push({ kind: 'heart', x: foe.x, y: foe.y, age: 0 });
    }
    return events | EVENT_BURST;
  }

  function hurtPlayer(events) {
    const player = state.player;
    state.lives -= 1;
    state.chain = 0;
    state.chainTimer = 0;
    state.hurtTimer = 0.35;
    state.shake = 9;
    burstParticles(player.x, player.y, '#ff5252', 22, 280);
    if (state.lives <= 0) {
      player.alive = false;
      state.screen = SCREEN_OVER;
      state.overAt = state.time;
      state.best = Math.max(state.best, state.score);
      return events | EVENT_HURT | EVENT_OVER;
    }
    player.invulnerableTimer = PLAYER.invulnerableSeconds;
    return events | EVENT_HURT;
  }

  function stepPlayer(dt, control, events) {
    const player = state.player;
    if (!player.alive) return events;
    const length = Math.hypot(control.moveX, control.moveY);
    const nx = length > 0 ? control.moveX / length : 0;
    const ny = length > 0 ? control.moveY / length : 0;
    player.vx += (nx * PLAYER.speed - player.vx) * Math.min(1, dt * 14);
    player.vy += (ny * PLAYER.speed - player.vy) * Math.min(1, dt * 14);
    player.x = Math.min(FIELD.width - PLAYER.radius, Math.max(PLAYER.radius, player.x + player.vx * dt));
    player.y = Math.min(FIELD.height - PLAYER.radius, Math.max(PLAYER.radius, player.y + player.vy * dt));
    player.angle = Math.atan2(control.aimY - player.y, control.aimX - player.x);
    player.fireTimer -= dt;
    player.invulnerableTimer = Math.max(0, player.invulnerableTimer - dt);
    player.rapidTimer = Math.max(0, player.rapidTimer - dt);
    if (control.fire && player.fireTimer <= 0) {
      player.fireTimer = player.rapidTimer > 0 ? PLAYER.rapidInterval : PLAYER.fireInterval;
      state.bolts.push({
        x: player.x + Math.cos(player.angle) * (PLAYER.radius + 6),
        y: player.y + Math.sin(player.angle) * (PLAYER.radius + 6),
        vx: Math.cos(player.angle) * PLAYER.boltSpeed,
        vy: Math.sin(player.angle) * PLAYER.boltSpeed,
        life: PLAYER.boltLife,
      });
      events |= EVENT_SHOT;
    }
    return events;
  }

  function stepFoes(dt, events) {
    const player = state.player;
    for (const foe of state.foes) {
      foe.wobble += dt * 5;
      foe.flash = Math.max(0, foe.flash - dt * 8);
      const dx = player.x - foe.x;
      const dy = player.y - foe.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const ux = dx / dist;
      const uy = dy / dist;
      const spec = FOES[foe.kind];
      if (foe.kind === 'dart') {
        foe.modeTimer -= dt;
        if (foe.mode === 'chase' && dist < 330) {
          foe.mode = 'aim';
          foe.modeTimer = 0.45;
          foe.dashX = ux;
          foe.dashY = uy;
        } else if (foe.mode === 'aim' && foe.modeTimer <= 0) {
          foe.mode = 'dash';
          foe.modeTimer = 0.34;
        } else if (foe.mode === 'dash' && foe.modeTimer <= 0) {
          foe.mode = 'rest';
          foe.modeTimer = 0.7;
        } else if (foe.mode === 'rest' && foe.modeTimer <= 0) {
          foe.mode = 'chase';
        }
        const speed = foe.mode === 'dash' ? 540 : foe.mode === 'aim' ? 12 : spec.speed + state.wave * 2;
        const dirX = foe.mode === 'dash' || foe.mode === 'aim' ? foe.dashX : ux;
        const dirY = foe.mode === 'dash' || foe.mode === 'aim' ? foe.dashY : uy;
        foe.vx = dirX * speed;
        foe.vy = dirY * speed;
      } else if (foe.kind === 'spitter') {
        const want = dist > ORB.keepDistance + 24 ? 1 : dist < ORB.keepDistance - 24 ? -1 : 0;
        const strafe = foe.wobble > 0 ? 1 : -1;
        foe.vx = (ux * want + -uy * strafe * 0.6) * spec.speed;
        foe.vy = (uy * want + ux * strafe * 0.6) * spec.speed;
        foe.fireTimer -= dt;
        if (foe.fireTimer <= 0 && player.alive && dist < 430) {
          foe.fireTimer = ORB.reloadSeconds;
          state.orbs.push({ x: foe.x, y: foe.y, vx: ux * ORB.speed, vy: uy * ORB.speed, life: ORB.life });
        }
      } else {
        const wob = foe.kind === 'mite' ? Math.sin(foe.wobble) * 0.45 : 0;
        foe.vx = (ux + -uy * wob) * (spec.speed + state.wave * 2.5);
        foe.vy = (uy + ux * wob) * (spec.speed + state.wave * 2.5);
      }
      foe.x += foe.vx * dt;
      foe.y += foe.vy * dt;
      foe.x = Math.min(FIELD.width - foe.radius, Math.max(foe.radius, foe.x));
      foe.y = Math.min(FIELD.height - foe.radius, Math.max(foe.radius, foe.y));
    }
    return events;
  }

  function stepBoltsAndOrbs(dt, events) {
    const player = state.player;
    for (const bolt of state.bolts) {
      bolt.x += bolt.vx * dt;
      bolt.y += bolt.vy * dt;
      bolt.life -= dt;
    }
    for (const orb of state.orbs) {
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
      orb.life -= dt;
    }
    // Bolts against mites.
    for (const bolt of state.bolts) {
      if (bolt.life <= 0) continue;
      for (const foe of state.foes) {
        if (foe.hp <= 0) continue;
        if (distance(bolt.x, bolt.y, foe.x, foe.y) < foe.radius + PLAYER.boltRadius) {
          bolt.life = 0;
          foe.hp -= 1;
          foe.flash = 1;
          if (foe.hp <= 0) events = killFoe(foe, events);
          break;
        }
      }
    }
    state.bolts = state.bolts.filter((bolt) => bolt.life > 0 && bolt.x > -20 && bolt.x < FIELD.width + 20 && bolt.y > -20 && bolt.y < FIELD.height + 20);
    state.foes = state.foes.filter((foe) => foe.hp > 0);
    // Orbs and bodies against the wisp.
    if (player.alive && player.invulnerableTimer <= 0) {
      for (const orb of state.orbs) {
        if (orb.life > 0 && distance(orb.x, orb.y, player.x, player.y) < ORB.radius + PLAYER.radius) {
          orb.life = 0;
          events = hurtPlayer(events);
          break;
        }
      }
    }
    if (player.alive && player.invulnerableTimer <= 0 && state.screen === SCREEN_PLAY) {
      for (const foe of state.foes) {
        if (distance(foe.x, foe.y, player.x, player.y) < foe.radius + PLAYER.radius - 3) {
          foe.hp = 0;
          events = hurtPlayer(events);
          break;
        }
      }
      state.foes = state.foes.filter((foe) => foe.hp > 0);
    }
    state.orbs = state.orbs.filter((orb) => orb.life > 0);
    return events;
  }

  function stepPickups(dt, events) {
    const player = state.player;
    for (const pickup of state.pickups) pickup.age += dt;
    if (player.alive) {
      for (const pickup of state.pickups) {
        if (pickup.age < DROPS.life && distance(pickup.x, pickup.y, player.x, player.y) < PLAYER.radius + 15) {
          pickup.age = DROPS.life;
          if (pickup.kind === 'fruit') {
            const gained = FRUIT_SCORE * multiplier();
            state.score += gained;
            addFloater(pickup.x, pickup.y - 14, `+${gained}`, '#ffa94d');
          } else if (pickup.kind === 'heart') {
            state.lives = Math.min(PLAYER.maxLives, state.lives + 1);
            addFloater(pickup.x, pickup.y - 14, '+1 LIFE', '#ff8787');
          } else {
            player.rapidTimer = PLAYER.rapidSeconds;
            addFloater(pickup.x, pickup.y - 14, 'RAPID BLOOM', '#66d9e8');
          }
          burstParticles(pickup.x, pickup.y, '#ffffff', 8, 140);
          events |= EVENT_PICKUP;
        }
      }
    }
    state.pickups = state.pickups.filter((pickup) => pickup.age < DROPS.life);
    return events;
  }

  function stepFx(dt) {
    for (const particle of state.particles) {
      particle.age += dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= 1 - dt * 2.4;
      particle.vy *= 1 - dt * 2.4;
    }
    state.particles = state.particles.filter((particle) => particle.age < particle.life);
    for (const floater of state.floaters) {
      floater.age += dt;
      floater.y -= dt * 42;
    }
    state.floaters = state.floaters.filter((floater) => floater.age < floater.life);
  }

  function step(dt, control) {
    let events = 0;
    state.time += dt;
    state.bannerTimer = Math.max(0, state.bannerTimer - dt);
    state.hurtTimer = Math.max(0, state.hurtTimer - dt);
    state.shake = Math.max(0, state.shake - dt * 26);
    if (state.chainTimer > 0) {
      state.chainTimer -= dt;
      if (state.chainTimer <= 0) state.chain = 0;
    }
    if (state.screen !== SCREEN_PLAY) {
      stepFx(dt);
      return events;
    }
    // The wave director: feed the queue in, notice when the garden is clear.
    if (state.queue.length > 0) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        spawnFoe(state.queue.shift());
        state.spawnTimer = Math.max(WAVES.spawnMin, WAVES.spawnStart - state.wave * WAVES.spawnPerWave);
      }
    } else if (state.foes.length === 0 && state.player.alive) {
      const bonus = WAVES.clearBonusPerWave * state.wave;
      state.score += bonus;
      addFloater(FIELD.width / 2, FIELD.height / 2 - 60, `WAVE CLEAR +${bonus}`, '#a9e34d');
      startWave(state.wave + 1);
      events |= EVENT_WAVE;
    }
    events = stepPlayer(dt, control, events);
    events = stepFoes(dt, events);
    events = stepBoltsAndOrbs(dt, events);
    events = stepPickups(dt, events);
    stepFx(dt);
    return events;
  }

  state.player = freshPlayer();

  return { state, reset, step, multiplier: () => multiplier() };
}
