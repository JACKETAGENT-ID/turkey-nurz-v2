// Shared constants for Midnight Pantry Raid: a stealth top-down turkey escape game.
// One tile is 40 px; the playfield is 32 x 16 tiles under an 80 px HUD bar.
export const TILE = 40;
export const COLS = 32;
export const ROWS = 16;
export const HUD_H = 80;
export const WIDTH = COLS * TILE; // 1280
export const HEIGHT = HUD_H + ROWS * TILE; // 720
export const STEP = 1 / 60;

export const PLAYER_SPEED = 205;
export const SNEAK_SPEED = 115;
export const PLAYER_RADIUS = 14;

export const LANTERN_RADIUS = 185;
export const LANTERN_SNEAK_RADIUS = 125;

export const CAT_SPEED = 262;
export const CAT_STALK_SPEED = 195; // slower than a running turkey: run, don't sneak, when stalked
export const CAT_HEAR_RADIUS = 135;
export const CAT_POUNCE_RADIUS = 21;

export const COOK_CATCH_RADIUS = 23;
export const KNIFE_HIT_RADIUS = 24;

export const SCORE = {
  KEY: 100,
  PIE: 250,
  ROOM_CLEAR: 500,
  STEALTH_BONUS: 300,
  TIME_BONUS_PER_SECOND: 5,
};

// Events returned by World.step (bitmask).
export const EVT_NONE = 0;
export const EVT_KEY = 1;
export const EVT_PIE = 2;
export const EVT_SPOTTED = 4;
export const EVT_LIFE_LOST = 8;
export const EVT_ROOM_CLEAR = 16;
export const EVT_WIN = 32;
export const EVT_GAME_OVER = 64;
export const EVT_TIMEOUT = 128;
export const EVT_POUNCE = 256;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';
