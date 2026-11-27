// All drawing for Midnight Pantry Raid: the pantry rooms, the turkey, the cook
// with his vision cone, the cat, the carving knife, the lantern darkness, the
// HUD, and the title / caught / escaped screens. Everything is drawn with the
// canvas 2D API — no image files, no fonts from the network.
import { HEIGHT, HUD_H, TILE, WIDTH } from './config.js';
import { ROOMS } from './pantry.js';
import { lanternRadius } from './lantern.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const FLOOR_A = '#2b1a0c';
const FLOOR_B = '#241608';
const WALL = '#5a3a1e';
const WALL_TOP = '#7a5230';
const OVEN_GLOW = '#ff7a1a';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The pantry floor, shelves, oven, barrels, rail, door and pickups. */
export function drawPantryRoom(ctx, world) {
  const parsed = world.parsed;
  const flicker = 0.75 + 0.25 * Math.sin(world.elapsed * 6);

  // Wooden floor planks.
  for (let r = 0; r < 16; r += 1) {
    for (let c = 0; c < 32; c += 1) {
      ctx.fillStyle = (c + r) % 2 === 0 ? FLOOR_A : FLOOR_B;
      ctx.fillRect(c * TILE, HUD_H + r * TILE, TILE, TILE);
    }
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  for (let r = 0; r <= 16; r += 1) {
    ctx.beginPath();
    ctx.moveTo(0, HUD_H + r * TILE);
    ctx.lineTo(WIDTH, HUD_H + r * TILE);
    ctx.stroke();
  }

  // Oven-hot floor: glowing orange tiles with a flame flicker.
  ctx.save();
  for (const key of parsed.oven) {
    const [c, r] = key.split(',').map(Number);
    const x = c * TILE;
    const y = HUD_H + r * TILE;
    ctx.fillStyle = `rgba(255, ${Math.floor(90 + 60 * flicker)}, 20, ${0.5 + 0.2 * flicker})`;
    ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(x + 20, y + 8);
    ctx.quadraticCurveTo(x + 30, y + 20, x + 20, y + 32);
    ctx.quadraticCurveTo(x + 10, y + 20, x + 20, y + 8);
    ctx.fill();
  }
  ctx.restore();

  // Hiding barrels.
  for (const key of parsed.hide) {
    const [c, r] = key.split(',').map(Number);
    const x = c * TILE + TILE / 2;
    const y = HUD_H + r * TILE + TILE / 2;
    ctx.fillStyle = '#6b4423';
    ctx.beginPath();
    ctx.ellipse(x, y, 17, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3d2712';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, 17, 15, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x, y - 4, 12, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#8b5e34';
    ctx.beginPath();
    ctx.ellipse(x, y - 6, 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // The carving-knife rail on the dining table.
  if (world.knife) {
    const knife = world.knife;
    ctx.fillStyle = '#4a2f1a';
    ctx.fillRect(knife.x0 - 16, knife.y - 14, knife.x1 - knife.x0 + 32, 28);
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(knife.x0 - 16, knife.y - 14, knife.x1 - knife.x0 + 32, 6);
  }

  // The exit door: green and glowing once unlocked, padlocked before.
  const exit = parsed.exit;
  const unlocked = world.keysGot >= 3 && world.pieGot;
  ctx.save();
  ctx.translate(exit.x, exit.y);
  ctx.fillStyle = unlocked ? '#2e7d32' : '#5d4037';
  roundRect(ctx, -16, -18, 32, 36, 6);
  ctx.fill();
  ctx.strokeStyle = unlocked ? '#a5d6a7' : '#3e2723';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffd54f';
  ctx.beginPath();
  ctx.arc(0, 2, 3, 0, Math.PI * 2);
  ctx.fill();
  if (!unlocked) {
    ctx.fillStyle = '#ffca28';
    ctx.fillRect(-5, -8, 10, 8);
    ctx.beginPath();
    ctx.arc(0, -8, 4, Math.PI, 0);
    ctx.stroke();
  }
  ctx.restore();

  // Brass keys, bobbing gently.
  for (const key of parsed.keys) {
    if (key.taken) continue;
    const bob = Math.sin(world.elapsed * 3 + key.x) * 3;
    ctx.save();
    ctx.translate(key.x, key.y + bob);
    ctx.strokeStyle = '#ffd54f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(-4, 0, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(3, 0);
    ctx.lineTo(13, 0);
    ctx.moveTo(10, 0);
    ctx.lineTo(10, 5);
    ctx.moveTo(13, 0);
    ctx.lineTo(13, 5);
    ctx.stroke();
    ctx.restore();
  }

  // The pumpkin pie, steaming on its plate.
  const pie = parsed.pie;
  if (!pie.taken) {
    const bob = Math.sin(world.elapsed * 2 + 1) * 2;
    ctx.save();
    ctx.translate(pie.x, pie.y + bob);
    ctx.fillStyle = '#eceff1';
    ctx.beginPath();
    ctx.ellipse(0, 4, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d84315';
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffcc80';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-12, i * 6);
      ctx.lineTo(12, i * 6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i * 6, -12);
      ctx.lineTo(i * 6, 12);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Shelves / walls with jars on top.
  for (const key of parsed.walls) {
    const [c, r] = key.split(',').map(Number);
    const x = c * TILE;
    const y = HUD_H + r * TILE;
    ctx.fillStyle = WALL;
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = WALL_TOP;
    ctx.fillRect(x, y, TILE, 8);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x, y + TILE - 5, TILE, 5);
    // A jar or two on some shelves.
    if ((c * 7 + r * 13) % 5 === 0) {
      ctx.fillStyle = (c + r) % 3 === 0 ? '#b3392e' : '#2e7d6b';
      ctx.beginPath();
      ctx.arc(x + 12, y + 22, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d7a13b';
      ctx.fillRect(x + 9, y + 14, 6, 3);
    }
  }
}

/** The turkey, drawn top-down, facing its direction of travel. */
export function drawTurkey(ctx, world) {
  const p = world.player;
  ctx.save();
  ctx.translate(p.x, p.y);
  if (world.playerInvuln > 0 && Math.floor(world.elapsed * 10) % 2 === 0) ctx.globalAlpha = 0.35;
  if (world.playerHidden) ctx.globalAlpha = 0.45;
  ctx.rotate(p.dir + Math.PI / 2);
  // Tail feather fan.
  const featherColors = ['#e64a19', '#f9a825', '#c62828', '#ef6c00', '#ffb300'];
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = featherColors[i];
    ctx.save();
    ctx.rotate((i - 2) * 0.35);
    ctx.beginPath();
    ctx.ellipse(0, -20, 6, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Body.
  ctx.fillStyle = '#8b5a2b';
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a9743f';
  ctx.beginPath();
  ctx.ellipse(0, 3, 9, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head, beak and wattle.
  ctx.fillStyle = '#a9743f';
  ctx.beginPath();
  ctx.arc(0, -16, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff8f00';
  ctx.beginPath();
  ctx.moveTo(-4, -20);
  ctx.lineTo(4, -20);
  ctx.lineTo(0, -13);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c62828';
  ctx.beginPath();
  ctx.arc(0, -11, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(-2.5, -17, 1.4, 0, Math.PI * 2);
  ctx.arc(2.5, -17, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // The lantern glow marker.
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = '#ffca28';
  ctx.beginPath();
  ctx.arc(p.x + 16, p.y - 12, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8d6e00';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

/** The cook's sweeping vision cone (drawn under the actors). */
export function drawCookVisionCone(ctx, cook) {
  ctx.save();
  ctx.fillStyle = 'rgba(255, 235, 120, 0.2)';
  ctx.strokeStyle = 'rgba(255, 235, 120, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cook.x, cook.y);
  ctx.arc(cook.x, cook.y, cook.sight, cook.dir - 0.62, cook.dir + 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** The cook (the farmer) in his white hat and apron. */
export function drawCook(ctx, cook) {
  ctx.save();
  ctx.translate(cook.x, cook.y);
  ctx.rotate(cook.dir + Math.PI / 2);
  // Apron body.
  ctx.fillStyle = '#eceff1';
  roundRect(ctx, -13, -8, 26, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#1565c0';
  ctx.fillRect(-13, -8, 26, 8);
  // Head and chef hat.
  ctx.fillStyle = '#f1c27d';
  ctx.beginPath();
  ctx.arc(0, -14, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-6, -22, 6, 0, Math.PI * 2);
  ctx.arc(0, -25, 7, 0, Math.PI * 2);
  ctx.arc(6, -22, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-9, -24, 18, 5);
  // Moustache.
  ctx.fillStyle = '#4e342e';
  ctx.beginPath();
  ctx.ellipse(-3, -11, 4, 1.8, 0.3, 0, Math.PI * 2);
  ctx.ellipse(3, -11, 4, 1.8, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // "!" when he has spotted the turkey.
  if (cook.spottedFlash > 0) {
    ctx.save();
    ctx.fillStyle = '#ff5252';
    ctx.font = 'bold 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', cook.x, cook.y - 34);
    ctx.restore();
  }
}

/** The pantry cat: black, green-eyed, tail up. */
export function drawCat(ctx, cat) {
  ctx.save();
  ctx.translate(cat.x, cat.y);
  ctx.rotate(cat.dir);
  // Tail, up and curved.
  ctx.strokeStyle = '#33291f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.quadraticCurveTo(-20, -8, -16, -16);
  ctx.stroke();
  ctx.strokeStyle = '#6b6259';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 9, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#33291f';
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(11, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(6, -5);
  ctx.lineTo(8, -12);
  ctx.lineTo(11, -6);
  ctx.closePath();
  ctx.moveTo(12, -6);
  ctx.lineTo(15, -12);
  ctx.lineTo(17, -5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7cfc9a';
  ctx.beginPath();
  ctx.arc(13, -2, 2.2, 0, Math.PI * 2);
  ctx.arc(13, 2, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The carving knife sliding on its rail. */
export function drawKnife(ctx, knife) {
  if (!knife) return;
  ctx.save();
  ctx.translate(knife.x, knife.y);
  ctx.rotate(knife.dir > 0 ? 0 : Math.PI);
  ctx.fillStyle = '#4e342e';
  roundRect(ctx, -22, -4, 14, 8, 3);
  ctx.fill();
  ctx.fillStyle = '#cfd8dc';
  ctx.beginPath();
  ctx.moveTo(-8, -5);
  ctx.lineTo(24, 0);
  ctx.lineTo(-8, 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-4, -3);
  ctx.lineTo(18, 0);
  ctx.stroke();
  ctx.restore();
}

/** Darkness everywhere except the turkey's lantern light. Kept light enough
 * that the whole room still reads at a glance: the lantern marks the turkey,
 * it never hides the game. */
export function drawLanternDarkness(ctx, world) {
  const p = world.player;
  const radius = lanternRadius(p.sneaking);
  const gradient = ctx.createRadialGradient(p.x, p.y, radius * 0.25, p.x, p.y, radius);
  gradient.addColorStop(0, 'rgba(6, 4, 12, 0)');
  gradient.addColorStop(0.75, 'rgba(6, 4, 12, 0.28)');
  gradient.addColorStop(1, 'rgba(6, 4, 12, 0.6)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, HUD_H, WIDTH, HEIGHT - HUD_H);
}

/** The HUD bar: room, goal, score, timer, lives, sneak state. */
export function drawHud(ctx, world, best) {
  ctx.fillStyle = '#160d05';
  ctx.fillRect(0, 0, WIDTH, HUD_H);
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, HUD_H - 1);
  ctx.lineTo(WIDTH, HUD_H - 1);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffcc80';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText(world.roomDef.name, 16, 24);
  ctx.fillStyle = '#d7ccc8';
  ctx.font = '16px Georgia, serif';
  const pieText = world.pieGot ? 'Pie ✓' : 'Pie …';
  ctx.fillText(`Keys ${world.keysGot}/3   ${pieText}   → reach the door`, 16, 52);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText(`SCORE ${world.score}`, WIDTH / 2, 26);
  ctx.fillStyle = '#bcaaa4';
  ctx.font = '14px Georgia, serif';
  ctx.fillText(`Best ${Math.max(best, world.score)}`, WIDTH / 2, 52);

  ctx.textAlign = 'right';
  const lowTime = world.timeLeft < 20;
  ctx.fillStyle = lowTime ? '#ff5252' : '#ffffff';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText(formatTime(world.timeLeft), WIDTH - 16, 26);
  // Lives as hearts.
  for (let i = 0; i < 3; i += 1) {
    const x = WIDTH - 120 + i * 26;
    const y = 52;
    ctx.fillStyle = i < world.lives ? '#e53935' : '#4e342e';
    ctx.beginPath();
    ctx.moveTo(x, y + 5);
    ctx.bezierCurveTo(x - 8, y - 3, x - 4, y - 9, x, y - 4);
    ctx.bezierCurveTo(x + 4, y - 9, x + 8, y - 3, x, y + 5);
    ctx.fill();
  }
  if (world.player.sneaking) {
    ctx.fillStyle = '#80cbc4';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText('SNEAKING', WIDTH - 200, 52);
  }
  if (world.playerHidden) {
    ctx.fillStyle = '#aed581';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText('HIDDEN', WIDTH - 200, 30);
  }

  // Transient message bar.
  if (world.messageTimer > 0 && world.message) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const w = ctx.measureText(world.message).width + 32;
    roundRect(ctx, WIDTH / 2 - w / 2, HUD_H + 8, w, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe082';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText(world.message, WIDTH / 2, HUD_H + 24);
  }
  // SPOTTED banner.
  if (world.cook.spottedFlash > 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5252';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText('SPOTTED!', WIDTH / 2, 180);
  }
}

function overlay(ctx, color) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

function bigButton(ctx, label, y) {
  ctx.fillStyle = '#ff8f00';
  roundRect(ctx, WIDTH / 2 - 180, y, 360, 54, 10);
  ctx.fill();
  ctx.fillStyle = '#1a1206';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, WIDTH / 2, y + 28);
}

export function drawTitleScreen(ctx, world, best) {
  overlay(ctx, 'rgba(10, 6, 2, 0.72)');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffb300';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('MIDNIGHT PANTRY RAID', WIDTH / 2, 170);
  ctx.fillStyle = '#ffe082';
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('A turkey’s midnight escape — don’t become Thanksgiving dinner!', WIDTH / 2, 225);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px Georgia, serif';
  ctx.fillText('Sneak through 3 rooms. Grab 3 brass keys + the pumpkin pie, then reach the door.', WIDTH / 2, 300);
  ctx.fillText('Dodge the cook’s lantern-lit gaze, the cat’s ears, the oven floor and the carving knife.', WIDTH / 2, 332);
  ctx.fillStyle = '#bcaaa4';
  ctx.font = '18px Georgia, serif';
  ctx.fillText('Move: WASD / Arrows    Sneak (slow + quiet): hold SHIFT    Hide: stand in a barrel', WIDTH / 2, 392);
  ctx.fillText('Pause: P    Mute: M    Start: ENTER or click    Restart: R', WIDTH / 2, 420);
  bigButton(ctx, 'START THE RAID', 470);
  if (best > 0) {
    ctx.fillStyle = '#ffe082';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText(`Best score: ${best}`, WIDTH / 2, 560);
  }
  ctx.fillStyle = '#8d6e63';
  ctx.font = '14px Georgia, serif';
  ctx.fillText('Midnight Pantry Raid — a turkey-run-game-01 entry', WIDTH / 2, 690);
}

export function drawCaughtScreen(ctx, world) {
  overlay(ctx, 'rgba(40, 4, 2, 0.78)');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff5252';
  ctx.font = 'bold 72px Georgia, serif';
  ctx.fillText('CAUGHT!', WIDTH / 2, 210);
  ctx.fillStyle = '#ffffff';
  ctx.font = '24px Georgia, serif';
  const reason = world.overReason === 'time'
    ? 'Thanksgiving morning arrived — the family found you first.'
    : world.overReason === 'oven'
      ? 'The oven floor got you. Dinner is served…'
      : world.overReason === 'knife'
        ? 'The carving knife found you.'
        : world.overReason === 'cat'
          ? 'The cat pounced — and yowled for the cook.'
          : 'The cook grabbed you by the drumstick.';
  ctx.fillText(reason, WIDTH / 2, 290);
  ctx.fillStyle = '#ffe082';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText(`Score ${world.score}   ·   Room ${world.roomIndex + 1} of ${ROOMS.length}`, WIDTH / 2, 360);
  bigButton(ctx, 'TRY AGAIN  (R)', 440);
}

export function drawEscapedScreen(ctx, world) {
  overlay(ctx, 'rgba(6, 30, 8, 0.72)');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#aed581';
  ctx.font = 'bold 72px Georgia, serif';
  ctx.fillText('ESCAPED!', WIDTH / 2, 200);
  ctx.fillStyle = '#ffffff';
  ctx.font = '24px Georgia, serif';
  ctx.fillText('Three rooms, three keys, one pie — and the turkey lives', WIDTH / 2, 280);
  ctx.fillText('to gobble another day. Thanksgiving is cancelled!', WIDTH / 2, 312);
  ctx.fillStyle = '#ffe082';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText(`Final score ${world.score}`, WIDTH / 2, 380);
  bigButton(ctx, 'PLAY AGAIN  (R)', 450);
}

/** Draw one frame: room + actors + lantern dark + HUD + the screen overlay. */
export function drawScene(ctx, world, screen, best, paused) {
  drawPantryRoom(ctx, world);
  drawCookVisionCone(ctx, world.cook);
  for (const cat of world.cats) drawCat(ctx, cat);
  drawKnife(ctx, world.knife);
  drawTurkey(ctx, world);
  drawCook(ctx, world.cook);
  drawLanternDarkness(ctx, world);
  drawHud(ctx, world, best);
  if (screen === SCREEN_TITLE) drawTitleScreen(ctx, world, best);
  else if (screen === SCREEN_OVER) drawCaughtScreen(ctx, world);
  else if (screen === SCREEN_WIN) drawEscapedScreen(ctx, world);
  else if (paused) {
    overlay(ctx, 'rgba(10, 6, 2, 0.6)');
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED — press P to continue', WIDTH / 2, HEIGHT / 2);
  }
}
