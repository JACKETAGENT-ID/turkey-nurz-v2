// The cook (the farmer): patrols the pantry on fixed waypoints, sweeps a vision
// cone ahead of him, and chases the turkey when he spots it. Losing sight makes
// him search the last place he saw the turkey before going back to his patrol.
import { COOK_CATCH_RADIUS, HUD_H, TILE } from './config.js';
import { isPantryWall, tileOf } from './pantry.js';
import { sightRangeInDark } from './lantern.js';

const CONE_HALF_ANGLE = 0.62; // radians either side of the cook's facing
const CHASE_SPEED_MULT = 1.18; // the cook runs a little faster than the turkey
const LOSE_SIGHT_SECONDS = 2.5;
const SEARCH_SECONDS = 3.0;

export function createCook(room, def, start) {
  return {
    x: start.x,
    y: start.y,
    dir: 0,
    state: 'patrol', // patrol | chase | search
    waypointIndex: 0,
    speed: def.cookSpeed,
    sight: def.cookSight,
    lastSeen: null,
    loseTimer: 0,
    searchTimer: 0,
    spottedFlash: 0,
  };
}

/** Line of sight between two points: sampled every 8 px, blocked by any shelf. */
export function hasLineOfSight(walls, x0, y0, x1, y1) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(dist / 8));
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const { c, r } = tileOf(x0 + dx * t, y0 + dy * t);
    if (isPantryWall(walls, c, r)) return false;
  }
  return true;
}

/** True when the cook can see the turkey right now. */
export function cookSeesTurkey(cook, world) {
  const turkey = world.player;
  if (world.playerHidden) return false;
  const dx = turkey.x - cook.x;
  const dy = turkey.y - cook.y;
  const dist = Math.hypot(dx, dy);
  const range = sightRangeInDark(cook.sight, dist, turkey.sneaking);
  if (dist > range) return false;
  const angle = Math.atan2(dy, dx);
  let diff = angle - cook.dir;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) > CONE_HALF_ANGLE) return false;
  return hasLineOfSight(world.parsed.walls, cook.x, cook.y, turkey.x, turkey.y);
}

/** Move toward (tx, ty) with wall sliding; returns the distance left to the target. */
function moveToward(actor, tx, ty, speed, dt, walls) {
  const dx = tx - actor.x;
  const dy = ty - actor.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return 0;
  const step = Math.min(dist, speed * dt);
  const nx = actor.x + (dx / dist) * step;
  const ny = actor.y + (dy / dist) * step;
  // Slide along walls: try the full move, then each axis alone.
  if (!hitsWall(walls, nx, actor.y)) actor.x = nx;
  if (!hitsWall(walls, actor.x, ny)) actor.y = ny;
  actor.dir = Math.atan2(dy, dx);
  return Math.hypot(tx - actor.x, ty - actor.y);
}

function hitsWall(walls, x, y) {
  const r = 13;
  for (const [ox, oy] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
    const { c, rr } = tileOf(x + ox, y + oy);
    if (isPantryWall(walls, c, rr)) return true;
  }
  return false;
}

/** Advance the cook one step. Returns true when he spots the turkey this step. */
export function updateCook(cook, dt, world) {
  const def = world.roomDef;
  const turkey = world.player;
  let spotted = false;
  if (cook.spottedFlash > 0) cook.spottedFlash -= dt;

  if (cook.state === 'chase') {
    if (cookSeesTurkey(cook, world)) {
      cook.lastSeen = { x: turkey.x, y: turkey.y };
      cook.loseTimer = 0;
      spotted = true;
    } else {
      cook.loseTimer += dt;
      if (cook.loseTimer >= LOSE_SIGHT_SECONDS) {
        cook.state = 'search';
        cook.searchTimer = 0;
      }
    }
    const target = cook.lastSeen ?? { x: turkey.x, y: turkey.y };
    moveToward(cook, target.x, target.y, cook.speed * CHASE_SPEED_MULT, dt, world.parsed.walls);
  } else if (cook.state === 'search') {
    if (cookSeesTurkey(cook, world)) {
      cook.state = 'chase';
      cook.lastSeen = { x: turkey.x, y: turkey.y };
      cook.loseTimer = 0;
      cook.spottedFlash = 0.6;
      spotted = true;
    } else {
      cook.searchTimer += dt;
      if (cook.lastSeen) moveToward(cook, cook.lastSeen.x, cook.lastSeen.y, cook.speed, dt, world.parsed.walls);
      if (cook.searchTimer >= SEARCH_SECONDS) cook.state = 'patrol';
    }
  } else {
    if (cookSeesTurkey(cook, world)) {
      cook.state = 'chase';
      cook.lastSeen = { x: turkey.x, y: turkey.y };
      cook.loseTimer = 0;
      cook.spottedFlash = 0.6;
      spotted = true;
    } else {
      const wp = def.cookWaypoints[cook.waypointIndex % def.cookWaypoints.length];
      const left = moveToward(cook, wp[0] * TILE + TILE / 2, HUD_H + wp[1] * TILE + TILE / 2, cook.speed, dt, world.parsed.walls);
      if (left < 6) cook.waypointIndex += 1;
    }
  }
  // Caught: the cook lays a hand on the turkey.
  const d = Math.hypot(turkey.x - cook.x, turkey.y - cook.y);
  if (d < COOK_CATCH_RADIUS && world.playerInvuln <= 0) return { spotted, caught: true };
  return { spotted, caught: false };
}
