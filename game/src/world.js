// The game world: one run through the three pantry rooms. Owns the turkey, the
// hunters, the pickups, the timer, the lives and the score, and steps all of it
// forward in fixed steps. Everything the screens show comes from here.
import {
  EVT_GAME_OVER,
  EVT_KEY,
  EVT_LIFE_LOST,
  EVT_NONE,
  EVT_PIE,
  EVT_POUNCE,
  EVT_ROOM_CLEAR,
  EVT_SPOTTED,
  EVT_TIMEOUT,
  EVT_WIN,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  SCORE,
  SNEAK_SPEED,
} from './config.js';
import { ROOMS, isHidingBarrel, isOvenFloor, isPantryWall, parsePantryRoom, tileOf } from './pantry.js';
import { createCook, updateCook } from './cook.js';
import { createCat, updateCat } from './cat.js';
import { createKnife, knifeHitsTurkey, updateKnife } from './knife.js';
import { mulberry32 } from './random.js';

const PICKUP_RADIUS = 26;
const EXIT_RADIUS = 30;
const BURN_SECONDS = 0.5;
const RESPAWN_INVULN = 1.5;

export class World {
  constructor() {
    this.resetRun();
  }

  resetRun() {
    this.score = 0;
    this.lives = 3;
    this.roomIndex = 0;
    this.over = false;
    this.won = false;
    this.overReason = '';
    this.message = '';
    this.messageTimer = 0;
    this.loadRoom(0);
  }

  loadRoom(index) {
    this.roomIndex = index;
    this.roomDef = ROOMS[index];
    this.parsed = parsePantryRoom(this.roomDef);
    const rng = mulberry32(this.roomDef.seed);
    this.rng = rng;
    this.player = {
      x: this.parsed.turkey.x,
      y: this.parsed.turkey.y,
      dir: 0,
      sneaking: false,
    };
    this.spawn = { x: this.parsed.turkey.x, y: this.parsed.turkey.y };
    this.cook = createCook(this.roomDef, this.roomDef, this.parsed.cookStart);
    this.cats = this.parsed.catStarts.map((start) => createCat(start, rng));
    this.knife = createKnife(this.parsed.knifeRail, this.roomDef.knifeSpeed);
    this.keysGot = 0;
    this.pieGot = false;
    this.spottedThisRoom = false;
    this.timeLeft = this.roomDef.time;
    this.playerInvuln = 0;
    this.playerHidden = false;
    this.burnTimer = 0;
    this.elapsed = 0;
  }

  /** Lose one life to `reason`; respawn or end the run. Returns the events. */
  loseLife(reason) {
    this.lives -= 1;
    this.playerInvuln = RESPAWN_INVULN;
    this.burnTimer = 0;
    if (this.lives <= 0) {
      this.over = true;
      this.overReason = reason;
      return EVT_LIFE_LOST | EVT_GAME_OVER;
    }
    // Back to the room entrance; the hunters return to their posts.
    this.player.x = this.spawn.x;
    this.player.y = this.spawn.y;
    this.cook = createCook(this.roomDef, this.roomDef, this.parsed.cookStart);
    this.cats = this.parsed.catStarts.map((start) => createCat(start, this.rng));
    this.knife = createKnife(this.parsed.knifeRail, this.roomDef.knifeSpeed);
    this.showMessage(reason === 'oven' ? 'BURNED! Back to the door…' : reason === 'knife' ? 'SLICED! Back to the door…' : reason === 'cat' ? 'POUNCED! Back to the door…' : 'CAUGHT! Back to the door…');
    return EVT_LIFE_LOST;
  }

  showMessage(text) {
    this.message = text;
    this.messageTimer = 2.2;
  }

  /** Move the turkey with circle-vs-tile collision, sliding along shelves. */
  movePlayer(dx, dy, dt) {
    const speed = this.player.sneaking ? SNEAK_SPEED : PLAYER_SPEED;
    const len = Math.hypot(dx, dy);
    if (len < 0.001) return;
    const vx = (dx / len) * speed * dt;
    const vy = (dy / len) * speed * dt;
    if (!this.hitsWall(this.player.x + vx, this.player.y)) this.player.x += vx;
    if (!this.hitsWall(this.player.x, this.player.y + vy)) this.player.y += vy;
    this.player.dir = Math.atan2(dy, dx);
  }

  hitsWall(x, y) {
    const r = PLAYER_RADIUS;
    for (const [ox, oy] of [[-r, -r], [r, -r], [-r, r], [r, r], [0, -r], [0, r], [-r, 0], [r, 0]]) {
      const { c, r: row } = tileOf(x + ox, y + oy);
      if (isPantryWall(this.parsed.walls, c, row)) return true;
    }
    return false;
  }

  /** One fixed step. `input` is { dx, dy, sneak }. Returns an events bitmask. */
  step(dt, input) {
    if (this.over || this.won) return EVT_NONE;
    let events = EVT_NONE;
    this.elapsed += dt;
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.over = true;
      this.overReason = 'time';
      return EVT_GAME_OVER | EVT_TIMEOUT;
    }
    if (this.playerInvuln > 0) this.playerInvuln -= dt;
    if (this.messageTimer > 0) this.messageTimer -= dt;

    // --- the turkey moves ---
    this.player.sneaking = !!input.sneak;
    this.movePlayer(input.dx, input.dy, dt);
    this.playerHidden = isHidingBarrel(this.parsed.hide, this.player.x, this.player.y);

    // --- pickups ---
    for (const key of this.parsed.keys) {
      if (!key.taken && Math.hypot(this.player.x - key.x, this.player.y - key.y) < PICKUP_RADIUS) {
        key.taken = true;
        this.keysGot += 1;
        this.score += SCORE.KEY;
        events |= EVT_KEY;
        this.showMessage(`Key ${this.keysGot}/3 — ${3 - this.keysGot} to go!`);
      }
    }
    const pie = this.parsed.pie;
    if (!pie.taken && Math.hypot(this.player.x - pie.x, this.player.y - pie.y) < PICKUP_RADIUS) {
      pie.taken = true;
      this.pieGot = true;
      this.score += SCORE.PIE;
      events |= EVT_PIE;
      this.showMessage('Pumpkin pie! Now run for the door!');
    }

    // --- the exit door ---
    const exit = this.parsed.exit;
    if (Math.hypot(this.player.x - exit.x, this.player.y - exit.y) < EXIT_RADIUS) {
      if (this.keysGot >= 3 && this.pieGot) {
        this.score += SCORE.ROOM_CLEAR + Math.round(this.timeLeft) * SCORE.TIME_BONUS_PER_SECOND;
        if (!this.spottedThisRoom) this.score += SCORE.STEALTH_BONUS;
        if (this.roomIndex >= ROOMS.length - 1) {
          this.won = true;
          return events | EVT_ROOM_CLEAR | EVT_WIN;
        }
        this.loadRoom(this.roomIndex + 1);
        this.showMessage(`${this.roomDef.name} — keep going!`);
        return events | EVT_ROOM_CLEAR;
      }
      if (this.messageTimer <= 0) this.showMessage(`LOCKED — find ${3 - this.keysGot} more key${3 - this.keysGot === 1 ? '' : 's'}${this.pieGot ? '' : ' and the pie'}!`);
    }

    // --- the oven floor burns ---
    if (this.playerInvuln <= 0 && isOvenFloor(this.parsed.oven, this.player.x, this.player.y)) {
      this.burnTimer += dt;
      if (this.burnTimer >= BURN_SECONDS) {
        events |= this.loseLife('oven');
        if (this.over) return events;
      }
    } else {
      this.burnTimer = 0;
    }

    // --- the carving knife ---
    updateKnife(this.knife, dt);
    if (this.playerInvuln <= 0 && knifeHitsTurkey(this.knife, this.player)) {
      events |= this.loseLife('knife');
      if (this.over) return events;
    }

    // --- the cook ---
    const cookResult = updateCook(this.cook, dt, this);
    if (cookResult.spotted) {
      if (!this.spottedThisRoom) {
        this.spottedThisRoom = true;
        events |= EVT_SPOTTED;
        this.showMessage('SPOTTED! Run — break his line of sight!');
      }
    }
    if (cookResult.caught) {
      events |= this.loseLife('cook');
      if (this.over) return events;
    }

    // --- the cats ---
    for (const cat of this.cats) {
      const catResult = updateCat(cat, dt, this);
      if (catResult.yowl) {
        // The yowl gives the cook the turkey's position.
        this.cook.lastSeen = { x: this.player.x, y: this.player.y };
        this.cook.state = 'chase';
        this.cook.loseTimer = 0;
        this.cook.spottedFlash = 0.6;
        if (!this.spottedThisRoom) {
          this.spottedThisRoom = true;
          events |= EVT_SPOTTED;
        }
        this.showMessage('The cat yowls — the cook is coming!');
      }
      if (catResult.pounce) {
        events |= EVT_POUNCE;
        events |= this.loseLife('cat');
        if (this.over) return events;
      }
    }

    return events;
  }
}
