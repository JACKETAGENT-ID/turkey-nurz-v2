// The screenshot scenes behind ?shot=start|play|end|escaped. Each one plays the
// real rules forward from a fresh world for a fixed time, steered by a simple
// autopilot (greedy step choice: chase the next objective, keep clear of the
// cook's cone, the cats, the oven and the knife), so every frame is what a real
// game looks like and the same seed always gives the same frame.
import { HUD_H, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, STEP, TILE } from './config.js';
import { isHidingBarrel, isOvenFloor, isPantryWall, tileOf } from './pantry.js';
import { cookSeesTurkey, hasLineOfSight } from './cook.js';

const SAMPLE = STEP;
const DIRECTIONS = [
  [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, 0],
];

/** The turkey's next objective: nearest key, then the pie, then the exit door. */
function nextObjective(world) {
  const p = world.player;
  let best = null;
  let bestDist = Infinity;
  for (const key of world.parsed.keys) {
    if (key.taken) continue;
    const d = Math.hypot(key.x - p.x, key.y - p.y);
    if (d < bestDist) {
      bestDist = d;
      best = key;
    }
  }
  if (best) return best;
  if (!world.parsed.pie.taken) return world.parsed.pie;
  return world.parsed.exit;
}

/** Danger of standing at (x, y): the cook's cone, cats, oven and knife. */
function dangerAt(world, x, y) {
  let danger = 0;
  const cook = world.cook;
  const dCook = Math.hypot(x - cook.x, y - cook.y);
  if (dCook < 110) danger += 700 * (1 - dCook / 110);
  for (const cat of world.cats) {
    const dCat = Math.hypot(x - cat.x, y - cat.y);
    if (dCat < 120) danger += 800 * (1 - dCat / 120);
  }
  if (isOvenFloor(world.parsed.oven, x, y)) danger += 1200;
  if (world.knife) {
    const dKnife = Math.hypot(x - world.knife.x, y - world.knife.y);
    if (dKnife < 70) danger += 900 * (1 - dKnife / 70);
  }
  return danger;
}

/** Cost of stepping on tile (c, r): walls and oven are impassable; the knife rail, the cook's vision cone and the cats cost extra, so the path detours around danger instead of through it. */
function pantryTileCost(world, c, r) {
  if (isPantryWall(world.parsed.walls, c, r)) return Infinity;
  if (world.parsed.oven.has(`${c},${r}`)) return Infinity;
  const x = c * TILE + TILE / 2;
  const y = HUD_H + r * TILE + TILE / 2;
  let cost = 1;
  if (world.knife && r === tileOf(world.knife.x, world.knife.y).r && x >= world.knife.x0 - 40 && x <= world.knife.x1 + 40) cost += 6;
  const cook = world.cook;
  const dCook = Math.hypot(x - cook.x, y - cook.y);
  if (dCook < cook.sight) {
    const angle = Math.atan2(y - cook.y, x - cook.x);
    let diff = angle - cook.dir;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) < 0.62 && hasLineOfSight(world.parsed.walls, cook.x, cook.y, x, y)) cost += 8;
    if (dCook < 120) cost += 4;
  }
  for (const cat of world.cats) {
    if (Math.hypot(x - cat.x, y - cat.y) < 110) cost += 4;
  }
  if (world.parsed.hide.has(`${c},${r}`)) cost = Math.max(0.5, cost - 0.3);
  return cost;
}

/**
 * Dijkstra path over the room's floor tiles from the turkey to the target.
 * The pantry is a maze of shelves — the sections only join at a few
 * corridors — so a greedy pilot that walks straight at the key gets stuck
 * against a shelf. Returns tile centres to follow, or null when unreachable.
 */
function dijkstraPath(world, target) {
  const start = tileOf(world.player.x, world.player.y);
  const goal = tileOf(target.x, target.y);
  const key = (c, r) => `${c},${r}`;
  const dist = new Map([[key(start.c, start.r), 0]]);
  const prev = new Map([[key(start.c, start.r), null]]);
  const open = [[0, start.c, start.r]];
  while (open.length > 0) {
    let bestIndex = 0;
    for (let i = 1; i < open.length; i += 1) if (open[i][0] < open[bestIndex][0]) bestIndex = i;
    const [d, c, r] = open.splice(bestIndex, 1)[0];
    if (d > (dist.get(key(c, r)) ?? Infinity)) continue;
    if (c === goal.c && r === goal.r) break;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nc >= 32 || nr < 0 || nr >= 16) continue;
      const stepCost = pantryTileCost(world, nc, nr);
      if (stepCost === Infinity) continue;
      const nd = d + stepCost;
      if (nd < (dist.get(key(nc, nr)) ?? Infinity)) {
        dist.set(key(nc, nr), nd);
        prev.set(key(nc, nr), [c, r]);
        open.push([nd, nc, nr]);
      }
    }
  }
  if (!prev.has(key(goal.c, goal.r))) return null;
  const tiles = [];
  let cur = [goal.c, goal.r];
  while (cur !== null) {
    tiles.push(cur);
    cur = prev.get(key(cur[0], cur[1]));
  }
  tiles.reverse();
  tiles.shift(); // the tile the turkey stands on
  return tiles.map(([c, r]) => ({ x: c * TILE + TILE / 2, y: HUD_H + r * TILE + TILE / 2 }));
}

/** The nearest hiding barrel within `maxDist` px, if any. */
function nearestBarrel(world, maxDist) {
  let best = null;
  let bestDist = maxDist;
  for (const tileKey of world.parsed.hide) {
    const [c, r] = tileKey.split(',').map(Number);
    const x = c * TILE + TILE / 2;
    const y = HUD_H + r * TILE + TILE / 2;
    const d = Math.hypot(x - world.player.x, y - world.player.y);
    if (d < bestDist) {
      bestDist = d;
      best = { x, y };
    }
  }
  return best;
}

/** Planned path, cached on the world and replanned as the hunters move. */
function plannedPath(world, target) {
  const cacheKey = `${world.roomIndex}:${target.x},${target.y}`;
  const cache = world.pilotCache;
  if (cache && cache.key === cacheKey && cache.stepsLeft > 0 && cache.path.length > 0) {
    cache.stepsLeft -= 1;
  } else {
    const path = dijkstraPath(world, target);
    world.pilotCache = { key: cacheKey, stepsLeft: 20, path: path ?? [] };
    return world.pilotCache.path;
  }
  // Consume waypoints the turkey has reached.
  while (cache.path.length > 0 && Math.hypot(cache.path[0].x - world.player.x, cache.path[0].y - world.player.y) < 16) {
    cache.path.shift();
  }
  return cache.path;
}

/**
 * One greedy autopilot step. Follows a danger-weighted path to the next
 * objective (or to a hiding barrel while hunted) and, at each step, picks the
 * direction that makes progress while keeping clear of the cook's cone, the
 * cats, the oven and the knife — or waits in place when every move would be
 * seen. `careful` false means a reckless pilot that walks straight at the
 * objective.
 */
export function autopilot(world, careful = true) {
  const p = world.player;
  const chased = world.cook.state === 'chase';
  const stalkingCat = world.cats.find((cat) => cat.state === 'stalk');
  const hunter = chased ? world.cook : stalkingCat ?? null;
  let target = nextObjective(world);
  if (hunter) {
    // Hunted: dive for the nearest barrel instead of the objective.
    const barrel = nearestBarrel(world, 400);
    if (barrel) target = barrel;
  }
  const path = plannedPath(world, target);
  const waypoint = path && path.length > 0 ? path[0] : target;
  const speed = 205 * SAMPLE;
  let bestScore = -Infinity;
  let best = { dx: 0, dy: 0, sneak: false };

  const cookNear = Math.hypot(p.x - world.cook.x, p.y - world.cook.y) < 260;
  const catNear = world.cats.some((cat) => Math.hypot(p.x - cat.x, p.y - cat.y) < 170);
  // A chasing cook outruns a sneaking turkey, so never sneak while hunted:
  // run at full speed and put distance between the turkey and its hunter.
  const sneak = careful && !chased && !stalkingCat && (cookNear || catNear);

  for (const [dx, dy] of DIRECTIONS) {
    const len = Math.hypot(dx, dy) || 1;
    const nx = p.x + (dx / len) * speed;
    const ny = p.y + (dy / len) * speed;
    if ((dx !== 0 || dy !== 0) && world.hitsWall(nx, ny)) continue;
    let score = -Math.hypot(waypoint.x - nx, waypoint.y - ny) * 2;
    if (careful) {
      score -= dangerAt(world, nx, ny);
      if (hunter) score += Math.hypot(hunter.x - nx, hunter.y - ny) * 4;
      // Would the cook see the turkey from this tile?
      const saved = { x: p.x, y: p.y, hidden: world.playerHidden, sneaking: p.sneaking };
      p.x = nx;
      p.y = ny;
      p.sneaking = sneak;
      world.playerHidden = isHidingBarrel(world.parsed.hide, nx, ny);
      if (cookSeesTurkey(world.cook, world)) score -= 1500;
      if (world.playerHidden && cookNear) score += 200;
      p.x = saved.x;
      p.y = saved.y;
      p.sneaking = saved.sneaking;
      world.playerHidden = saved.hidden;
    }
    if (score > bestScore) {
      bestScore = score;
      best = { dx, dy, sneak };
    }
  }
  return best;
}

/** A reckless pilot that walks into the cook and then stands still: gets caught. */
function doomedPilot(world) {
  const cook = world.cook;
  const d = Math.hypot(cook.x - world.player.x, cook.y - world.player.y);
  if (d < 30) return { dx: 0, dy: 0, sneak: false };
  return {
    dx: (cook.x - world.player.x) / d,
    dy: (cook.y - world.player.y) / d,
    sneak: false,
  };
}

/** Run the world forward for `seconds` with the given pilot. Returns the events seen. */
function runFor(world, seconds, pilot) {
  let events = 0;
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (world.over || world.won) break;
    events |= world.step(SAMPLE, pilot(world));
  }
  return events;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show. Scenes: start (title), play (mid-raid, room 3 — the
 * room that holds every danger at once), end (caught), escaped (won).
 */
export function stageShot(name, world) {
  if (name === 'play') {
    // The cover: room 3 has the cook, two cats, the oven and the carving
    // knife in one frame. Try several raid lengths and keep the richest
    // frame: alive, full lives, most keys collected — then re-run the
    // winning length so the world matches the choice.
    let bestSeconds = 4;
    let bestRank = -1;
    for (const seconds of [14, 12, 10, 8, 6, 4]) {
      world.resetRun();
      world.loadRoom(2);
      runFor(world, seconds, (w) => autopilot(w, true));
      if (world.over || world.won) continue;
      const rank = world.keysGot * 1000 + (world.pieGot ? 500 : 0) + world.score + world.lives * 100;
      if (rank > bestRank) {
        bestRank = rank;
        bestSeconds = seconds;
      }
      if (world.lives === 3 && world.keysGot >= 2) break;
    }
    world.resetRun();
    world.loadRoom(2);
    runFor(world, bestSeconds, (w) => autopilot(w, true));
    return { screen: SCREEN_PLAY, best: world.score };
  }
  if (name === 'end') {
    world.resetRun();
    world.loadRoom(0);
    runFor(world, 300, doomedPilot);
    return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY, best: world.score };
  }
  if (name === 'escaped') {
    // Play the whole raid for real; fall back to staging the final step
    // (all objectives collected, one step into the open door) if the pilot
    // cannot finish it — the win still triggers through the real step logic.
    world.resetRun();
    runFor(world, 600, (w) => autopilot(w, true));
    if (world.won) return { screen: SCREEN_WIN, best: world.score };
    world.resetRun();
    world.loadRoom(2);
    for (const key of world.parsed.keys) {
      key.taken = true;
      world.keysGot += 1;
    }
    world.parsed.pie.taken = true;
    world.pieGot = true;
    world.player.x = world.parsed.exit.x - 60;
    world.player.y = world.parsed.exit.y;
    runFor(world, 2, () => ({ dx: 1, dy: 0, sneak: false }));
    return { screen: world.won ? SCREEN_WIN : SCREEN_PLAY, best: world.score };
  }
  // start: the title screen over a pantry where the cook is already patrolling.
  world.resetRun();
  world.loadRoom(0);
  runFor(world, 5, () => ({ dx: 0, dy: 0, sneak: false }));
  return { screen: SCREEN_TITLE, best: 0 };
}
