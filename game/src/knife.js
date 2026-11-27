// The carving knife: it slides back and forth along its rail on the dining table,
// gleaming. One touch and the turkey loses a life — time the crossing.
import { HUD_H, KNIFE_HIT_RADIUS, TILE } from './config.js';

export function createKnife(rail, speed) {
  if (!rail || speed <= 0) return null;
  const x0 = rail.c0 * TILE + TILE / 2;
  const x1 = rail.c1 * TILE + TILE / 2;
  return {
    x: (x0 + x1) / 2,
    y: HUD_H + rail.row * TILE + TILE / 2,
    x0,
    x1,
    dir: 1,
    speed,
  };
}

/** Advance the knife one step along its rail, bouncing at the ends. */
export function updateKnife(knife, dt) {
  if (!knife) return;
  knife.x += knife.dir * knife.speed * dt;
  if (knife.x >= knife.x1) {
    knife.x = knife.x1;
    knife.dir = -1;
  } else if (knife.x <= knife.x0) {
    knife.x = knife.x0;
    knife.dir = 1;
  }
}

/** True when the knife's blade is on the turkey. */
export function knifeHitsTurkey(knife, turkey) {
  if (!knife) return false;
  return Math.hypot(turkey.x - knife.x, turkey.y - knife.y) < KNIFE_HIT_RADIUS;
}
