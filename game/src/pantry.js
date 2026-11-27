import { COLS, HUD_H, ROWS, TILE } from './config.js';

// The three pantry rooms of Midnight Pantry Raid. Each map is 16 rows of 32 tiles:
//   '#' shelf / wall (solid)   '.' wooden floor   'H' hiding barrel (conceals the turkey)
//   'K' brass key              'P' pumpkin pie    'E' exit door    'T' turkey start
//   'C' cook start             'A' cat start      'O' oven-hot floor (burns on touch)
//   'N' carving-knife rail (the knife slides along the contiguous N tiles of its row)
// Difficulty rises room by room: more hunters, a faster cook, a hotter oven, a knife.
export const ROOMS = [
  {
    name: 'ROOM 1 — THE PANTRY',
    subtitle: 'Shelves, shadows and one sleepy cook. Learn to sneak.',
    time: 120,
    cookSpeed: 82,
    cookSight: 235,
    knifeSpeed: 0,
    seed: 11,
    cookWaypoints: [[3, 14], [28, 14], [28, 2], [3, 2]],
    map: [
      '################################',
      '#T....#.......#......#.........#',
      '#.....#..K....#..H...#....K....#',
      '#.....#.......#......#.........#',
      '#..####...#####...####...###...#',
      '#.....#.......#......#.........#',
      '#.K...#...H...#......#....P....#',
      '#.....#.......#......#.........#',
      '#..####...#####...####....##...#',
      '#.....#.......#......#.........#',
      '#..H..#.......#......#....H....#',
      '#.....#.......#......#.........#',
      '#..####...#####...####...###...#',
      '#.....#.......#......#.........#',
      '#..C..........................E#',
      '################################',
    ],
  },
  {
    name: 'ROOM 2 — THE KITCHEN',
    subtitle: 'The oven floor burns. The cat hears everything.',
    time: 105,
    cookSpeed: 104,
    cookSight: 255,
    knifeSpeed: 0,
    seed: 23,
    cookWaypoints: [[3, 11], [28, 11], [28, 4], [3, 4]],
    map: [
      '################################',
      '#......OOOOOO......OOOOOO......#',
      '#......OOOOOO......OOOOOO......#',
      '#..K...######..H...######...K..#',
      '#..............................#',
      '#.####..#####..####..#####..##.#',
      '#..............................#',
      '#..H....K......#......P....H...#',
      '#.............#................#',
      '#.####..#####..####..#####..##.#',
      '#..............................#',
      '#..C.......A......#...........E#',
      '#.............#................#',
      '#..####..#####..####..#####....#',
      '#T.............................#',
      '################################',
    ],
  },
  {
    name: 'ROOM 3 — THE DINING HALL',
    subtitle: 'The carving knife is out. Two cats. No mercy.',
    time: 90,
    cookSpeed: 128,
    cookSight: 275,
    knifeSpeed: 150,
    seed: 37,
    cookWaypoints: [[3, 7], [10, 7], [10, 13], [28, 13], [28, 7]],
    map: [
      '################################',
      '#..K....######....######...K...#',
      '#.......#....#....#....#.......#',
      '#..H....#..P.#....#....#...H...#',
      '#.......#....#....#....#.......#',
      '#.#######....######....#######.#',
      '#..............................#',
      '#..C..........NNNNNN..........E#',
      '#..............................#',
      '#.####...#####...#####...####..#',
      '#..............................#',
      '#..H....A..K........A.....H....#',
      '#..............................#',
      '#.####...#####...#####...####..#',
      '#..OOOOOO......T.......OOOOOO..#',
      '################################',
    ],
  },
];

/** Parse a room map into positioned objects. Coordinates are pixel centres. */
export function parsePantryRoom(room) {
  const walls = new Set();
  const oven = new Set();
  const hide = new Set();
  const keys = [];
  let pie = null;
  let exit = null;
  let turkey = null;
  let cookStart = null;
  const catStarts = [];
  let knifeRail = null;

  const tileKey = (c, r) => `${c},${r}`;
  const centre = (c, r) => ({ x: c * TILE + TILE / 2, y: HUD_H + r * TILE + TILE / 2 });

  for (let r = 0; r < ROWS; r += 1) {
    const row = room.map[r];
    for (let c = 0; c < COLS; c += 1) {
      const ch = row[c];
      const p = centre(c, r);
      if (ch === '#') walls.add(tileKey(c, r));
      else if (ch === 'O') oven.add(tileKey(c, r));
      else if (ch === 'H') hide.add(tileKey(c, r));
      else if (ch === 'K') keys.push({ x: p.x, y: p.y, taken: false });
      else if (ch === 'P') pie = { x: p.x, y: p.y, taken: false };
      else if (ch === 'E') exit = { x: p.x, y: p.y };
      else if (ch === 'T') turkey = { x: p.x, y: p.y };
      else if (ch === 'C') cookStart = { x: p.x, y: p.y };
      else if (ch === 'A') catStarts.push({ x: p.x, y: p.y });
      else if (ch === 'N') {
        if (knifeRail === null) knifeRail = { row: r, c0: c, c1: c };
        else {
          knifeRail.c0 = Math.min(knifeRail.c0, c);
          knifeRail.c1 = Math.max(knifeRail.c1, c);
        }
      }
    }
  }
  return { walls, oven, hide, keys, pie, exit, turkey, cookStart, catStarts, knifeRail };
}

/** Tile column/row of a pixel position. */
export function tileOf(x, y) {
  return { c: Math.floor(x / TILE), r: Math.floor((y - HUD_H) / TILE) };
}

/** True when the tile at (c, r) is a solid shelf/wall (or outside the room). */
export function isPantryWall(walls, c, r) {
  if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return true;
  return walls.has(`${c},${r}`);
}

/** True when the pixel position stands on oven-hot floor. */
export function isOvenFloor(oven, x, y) {
  const { c, r } = tileOf(x, y);
  return oven.has(`${c},${r}`);
}

/** True when the pixel position is inside a hiding barrel. */
export function isHidingBarrel(hide, x, y) {
  const { c, r } = tileOf(x, y);
  return hide.has(`${c},${r}`);
}
