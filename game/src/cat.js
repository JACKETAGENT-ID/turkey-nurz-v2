// The pantry cat: prowls the room on its own, ears always up. It cannot see far,
// but it hears the turkey's footsteps — unless the turkey sneaks. A cat that
// reaches the turkey pounces, yowls, and calls the cook over to the spot.
import { CAT_HEAR_RADIUS, CAT_POUNCE_RADIUS, CAT_SPEED, CAT_STALK_SPEED, HUD_H, TILE } from './config.js';
import { isPantryWall, tileOf } from './pantry.js';
import { intRange } from './random.js';

const PROWL_PAUSE = 1.2;
const RETREAT_SECONDS = 3.0;

export function createCat(start, rng) {
  return {
    x: start.x,
    y: start.y,
    home: { x: start.x, y: start.y },
    state: 'prowl', // prowl | stalk | retreat
    target: null,
    pauseTimer: 0,
    retreatTimer: 0,
    yowlCooldown: 0,
    rng,
    dir: 0,
  };
}

function hitsWall(walls, x, y) {
  const r = 11;
  for (const [ox, oy] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
    const { c, rr } = tileOf(x + ox, y + oy);
    if (isPantryWall(walls, c, rr)) return true;
  }
  return false;
}

function moveCat(cat, tx, ty, speed, dt, walls) {
  const dx = tx - cat.x;
  const dy = ty - cat.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return 0;
  const step = Math.min(dist, speed * dt);
  const nx = cat.x + (dx / dist) * step;
  const ny = cat.y + (dy / dist) * step;
  if (!hitsWall(walls, nx, cat.y)) cat.x = nx;
  if (!hitsWall(walls, cat.x, ny)) cat.y = ny;
  cat.dir = Math.atan2(dy, dx);
  return Math.hypot(tx - cat.x, ty - cat.y);
}

function randomFloorPoint(cat, world) {
  // A nearby floor tile the cat can wander to (kept inside the room).
  for (let tries = 0; tries < 12; tries += 1) {
    const c = intRange(cat.rng, 1, 30);
    const r = intRange(cat.rng, 1, 14);
    if (!isPantryWall(world.parsed.walls, c, r)) {
      return { x: c * TILE + TILE / 2, y: HUD_H + r * TILE + TILE / 2 };
    }
  }
  return cat.home;
}

/**
 * Advance the cat one step. Returns { yowl, pounce } — yowl when the cat first
 * smells the turkey and calls the cook, pounce when it lands on the turkey.
 */
export function updateCat(cat, dt, world) {
  const turkey = world.player;
  const result = { yowl: false, pounce: false };
  if (cat.yowlCooldown > 0) cat.yowlCooldown -= dt;

  if (cat.state === 'retreat') {
    cat.retreatTimer -= dt;
    moveCat(cat, cat.home.x, cat.home.y, CAT_SPEED, dt, world.parsed.walls);
    if (cat.retreatTimer <= 0) cat.state = 'prowl';
    return result;
  }

  const dist = Math.hypot(turkey.x - cat.x, turkey.y - cat.y);
  const hears = !turkey.sneaking && !world.playerHidden && dist < CAT_HEAR_RADIUS;

  if (cat.state === 'stalk') {
    if (!hears && dist > CAT_HEAR_RADIUS * 1.4) {
      cat.state = 'prowl';
      cat.target = null;
    } else {
      // Stalking is a steady trot, slower than the turkey's full run: a
      // turkey that runs breaks away, one that sneaks or dawdles gets caught.
      moveCat(cat, turkey.x, turkey.y, CAT_STALK_SPEED, dt, world.parsed.walls);
      if (dist < CAT_POUNCE_RADIUS && world.playerInvuln <= 0) {
        result.pounce = true;
        cat.state = 'retreat';
        cat.retreatTimer = RETREAT_SECONDS;
      }
    }
    return result;
  }

  // prowl
  if (hears) {
    cat.state = 'stalk';
    if (cat.yowlCooldown <= 0) {
      result.yowl = true;
      cat.yowlCooldown = 4;
    }
    return result;
  }
  if (cat.target === null) {
    if (cat.pauseTimer > 0) {
      cat.pauseTimer -= dt;
    } else {
      cat.target = randomFloorPoint(cat, world);
    }
  } else {
    const left = moveCat(cat, cat.target.x, cat.target.y, CAT_SPEED * 0.45, dt, world.parsed.walls);
    if (left < 8) {
      cat.target = null;
      cat.pauseTimer = PROWL_PAUSE;
    }
  }
  return result;
}
