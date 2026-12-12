// Tideglass Maze — shared constants for the drowned observatory.
// Three depths, each wider, wetter and better guarded than the last.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const BOARD_X = 36;
export const BOARD_Y = 108;
export const BOARD_W = 856;
export const BOARD_H = 616;
export const PANEL_X = 916;
export const PANEL_W = 328;

export const LEVELS = [
  { name: 'Depth I — The Chart Room', cols: 25, rows: 17, wardens: 2, pools: 14, braid: 0.10 },
  { name: 'Depth II — The Tide Engine', cols: 29, rows: 19, wardens: 3, pools: 22, braid: 0.13 },
  { name: 'Depth III — The Brass Dome', cols: 33, rows: 21, wardens: 4, pools: 30, braid: 0.16 },
];

export const SHARDS_PER_LEVEL = 3;
export const PLAYER_SPEED = 5.4;      // tiles per second
export const DASH_MULTIPLIER = 1.75;
export const POOL_MULTIPLIER = 0.52;
export const REVEAL_RADIUS = 3.4;     // tiles charted around the diver
export const WARDEN_PENALTY_SEC = 5;
export const STAMINA_MAX = 100;

export const COLORS = {
  ink: '#07141d',
  deep: '#0a2231',
  sea: '#0e3448',
  stone: '#17465c',
  stoneLight: '#1f5a72',
  wall: '#123c50',
  wallTop: '#2a728c',
  brass: '#d9a441',
  brassLight: '#f4c95d',
  coral: '#ff7a59',
  foam: '#cfeef2',
  shard: '#54f0d2',
  danger: '#ff5d5d',
};
