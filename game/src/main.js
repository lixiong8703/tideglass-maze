// Tideglass Maze — game state, movement, wardens and the run clock.
// Keyboard swims tile to tile; a mouse click charts a BFS course and the
// diver follows it until a key takes over. Shards open the Brass Gate.
import { LEVELS, SHARDS_PER_LEVEL, PLAYER_SPEED, DASH_MULTIPLIER, POOL_MULTIPLIER, REVEAL_RADIUS, WARDEN_PENALTY_SEC, STAMINA_MAX, VIEW_W, VIEW_H } from './config.js';
import { generateMaze, isWall, key, findPath, placeLandmarks, openTiles, distances } from './maze.js';
import { mulberry32, shuffle } from './random.js';
import { draw, boardOrigin } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const baseSeed = Number(params.get('seed') || 20261212) >>> 0;

const state = {
  phase: 'title',
  paused: false,
  now: 0,
  levelIndex: 0,
  levelName: '',
  seed: baseSeed,
  maze: null,
  explored: new Set(),
  pools: new Set(),
  shards: [],
  shardsGot: 0,
  totalShards: 0,
  exit: [1, 1],
  wardens: [],
  player: { x: 1.5, y: 1.5, faceX: 1, faceY: 0, moving: false },
  path: null,
  time: 0,
  steps: 0,
  hits: 0,
  stamina: STAMINA_MAX,
  invuln: 0,
  chartPct: 0,
  compassAngle: 0,
  particles: [],
  banner: null,
  grade: 'S',
  muted: false,
  exhausted: false,
  stuckAt: 0,
  stuckPos: null,
  best: loadBest(),
  lastTile: '1,1',
  dashTrail: 0,
};

function loadBest() {
  try {
    const raw = localStorage.getItem('tideglass-best');
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
function saveBest() {
  try {
    if (!state.best || state.time < state.best.time) {
      state.best = { time: state.time, steps: state.steps };
      localStorage.setItem('tideglass-best', JSON.stringify(state.best));
    }
  } catch { /* storage unavailable: the run still counts on screen */ }
}

function banner(text, seconds = 2.4) {
  state.banner = { text, since: state.now, until: state.now + seconds };
}

function burst(x, y, color, count = 16, speed = 2.2) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.4 + Math.random()) * speed;
    state.particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6,
      life: 0.55 + Math.random() * 0.5,
      maxLife: 1,
      r: 0.05 + Math.random() * 0.07,
      color,
    });
  }
}

function setupLevel(index, keepRun = true) {
  const level = LEVELS[index];
  state.levelIndex = index;
  state.levelName = level.name;
  state.seed = (baseSeed + index * 7919) >>> 0;
  const maze = generateMaze(level.cols, level.rows, state.seed, level.braid);
  state.maze = maze;
  const rng = mulberry32(state.seed ^ 0x9e3779b9);
  const start = [1, 1];
  const landmarks = placeLandmarks(maze, start, SHARDS_PER_LEVEL + 1, rng);
  state.exit = landmarks[0];
  state.shards = landmarks.slice(1).map(([x, y], i) => ({ x, y, got: false, phase: i * 2.1 }));
  state.shardsGot = 0;
  // Tide pools on open floor, never on landmarks or the start.
  const reserved = new Set([key(...start), key(...state.exit), ...state.shards.map((s) => key(s.x, s.y))]);
  const floor = shuffle(rng, openTiles(maze).filter(([x, y]) => !reserved.has(key(x, y))));
  state.pools = new Set(floor.slice(0, level.pools).map(([x, y]) => key(x, y)));
  // Wardens patrol between two far-apart open tiles.
  state.wardens = [];
  const dist = distances(maze, start[0], start[1]);
  const far = floor.filter(([x, y]) => (dist.get(key(x, y)) ?? 0) > 10);
  for (let attempt = 0; state.wardens.length < level.wardens && attempt < 80 && far.length > 4; attempt++) {
    const a = far[Math.floor(rng() * far.length)];
    const b = far[Math.floor(rng() * far.length)];
    const route = findPath(maze, a[0], a[1], b[0], b[1]);
    if (!route || route.length < 6) continue;
    state.wardens.push({
      x: a[0] + 0.5, y: a[1] + 0.5,
      route, leg: 1, dir: 1,
      speed: 1.55 + index * 0.28 + rng() * 0.35,
      phase: rng() * Math.PI * 2,
      lookX: 0, lookY: 0,
    });
  }
  state.player = { x: start[0] + 0.5, y: start[1] + 0.5, faceX: 1, faceY: 0, moving: false };
  state.path = null;
  state.explored = new Set();
  state.invuln = 0;
  state.lastTile = key(start[0], start[1]);
  if (!keepRun) {
    state.time = 0; state.steps = 0; state.hits = 0; state.totalShards = 0;
    state.stamina = STAMINA_MAX;
  }
  reveal();
  updateChart();
}

function reveal() {
  const { maze, player } = state;
  const r = Math.ceil(REVEAL_RADIUS);
  const cx = Math.floor(player.x);
  const cy = Math.floor(player.y);
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
      if (Math.hypot(x + 0.5 - player.x, y + 0.5 - player.y) <= REVEAL_RADIUS) {
        state.explored.add(key(x, y));
      }
    }
  }
}

function updateChart() {
  state.chartPct = (state.explored.size / (state.maze.cols * state.maze.rows)) * 100;
}

function collides(x, y) {
  const radius = 0.31;
  const corners = [
    [x - radius, y - radius], [x + radius, y - radius],
    [x - radius, y + radius], [x + radius, y + radius],
  ];
  return corners.some(([cx, cy]) => isWall(state.maze, Math.floor(cx), Math.floor(cy)));
}

const keys = new Set();
addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) event.preventDefault();
  if (k === 'p' && state.phase === 'play') state.paused = !state.paused;
  if (k === 'm') { setMuted(!isMuted()); state.muted = isMuted(); }
  if (k === 'r' && state.phase !== 'title') startRun();
  if ((k === ' ' || k === 'enter') && state.phase === 'title') startRun();
  keys.add(k);
});
addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

function startRun() {
  setupLevel(0, false);
  state.phase = 'play';
  state.paused = false;
  banner('Depth I — raise 3 Tide Shards ◆', 2.6);
  sfx.click();
}

canvas.addEventListener('pointerdown', (event) => {
  if (state.phase === 'title' || state.phase === 'win') { startRun(); return; }
  if (state.phase !== 'play' || state.paused) return;
  const rect = canvas.getBoundingClientRect();
  const mx = ((event.clientX - rect.left) / rect.width) * VIEW_W;
  const my = ((event.clientY - rect.top) / rect.height) * VIEW_H;
  const { x: ox, y: oy, t } = boardOrigin(state);
  const tx = Math.floor((mx - ox) / t);
  const ty = Math.floor((my - oy) / t);
  if (tx < 0 || ty < 0 || tx >= state.maze.cols || ty >= state.maze.rows) return;
  if (isWall(state.maze, tx, ty)) { banner('Solid stone — click an open corridor', 1.4); return; }
  if (!state.explored.has(key(tx, ty))) { banner('Uncharted water — swim closer to chart it first', 1.6); return; }
  const path = findPath(
    state.maze,
    Math.floor(state.player.x), Math.floor(state.player.y),
    tx, ty,
  );
  if (path && path.length > 1) {
    state.path = path.slice(1);
    sfx.click();
    burst(tx + 0.5, ty + 0.5, 'rgba(244,201,93,A)', 8, 1.4);
  }
});

function movePlayer(dt) {
  const p = state.player;
  let dx = 0, dy = 0;
  if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
  if (keys.has('d') || keys.has('arrowright')) dx += 1;
  if (keys.has('w') || keys.has('arrowup')) dy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) dy += 1;
  if (dx || dy) state.path = null; // keyboard takes the helm
  if (!dx && !dy && state.path && state.path.length) {
    const [tx, ty] = state.path[0];
    const gx = tx + 0.5 - p.x;
    const gy = ty + 0.5 - p.y;
    if (Math.hypot(gx, gy) < 0.17) {
      state.path.shift();
      if (!state.path.length) state.path = null;
    } else {
      dx = gx; dy = gy;
    }
  }
  // Stuck on a corner while following a course? Re-chart from here.
  if (state.path && state.path.length) {
    if (!state.stuckPos) { state.stuckPos = [p.x, p.y]; state.stuckAt = state.now; }
    else if (state.now - state.stuckAt > 0.9) {
      const moved = Math.hypot(p.x - state.stuckPos[0], p.y - state.stuckPos[1]);
      if (moved < 0.06) {
        const goal = state.path[state.path.length - 1];
        const fresh = findPath(state.maze, Math.floor(p.x), Math.floor(p.y), goal[0], goal[1]);
        state.path = fresh && fresh.length > 1 ? fresh.slice(1) : null;
      }
      state.stuckPos = [p.x, p.y]; state.stuckAt = state.now;
    }
  } else state.stuckPos = null;
  p.moving = Boolean(dx || dy);
  if (!p.moving) {
    state.stamina = Math.min(STAMINA_MAX, state.stamina + dt * 16);
    return;
  }
  const len = Math.hypot(dx, dy);
  dx /= len; dy /= len;
  p.faceX = dx; p.faceY = dy;
  if (state.stamina <= 0) state.exhausted = true;
  if (state.exhausted && state.stamina > 25) state.exhausted = false;
  const dashing = keys.has('shift') && state.stamina > 1 && !state.exhausted;
  if (dashing && !state.wasDashing) sfx.dash();
  state.wasDashing = dashing;
  if (dashing) {
    state.stamina = Math.max(0, state.stamina - dt * 34);
    state.dashTrail -= dt;
    if (state.dashTrail <= 0) {
      state.dashTrail = 0.05;
      burst(p.x - dx * 0.3, p.y - dy * 0.3, 'rgba(160,230,240,A)', 2, 0.7);
    }
  } else {
    state.stamina = Math.min(STAMINA_MAX, state.stamina + dt * 13);
  }
  const inPool = state.pools.has(key(Math.floor(p.x), Math.floor(p.y)));
  const speed = PLAYER_SPEED * (dashing ? DASH_MULTIPLIER : 1) * (inPool ? POOL_MULTIPLIER : 1);
  const nx = p.x + dx * speed * dt;
  const ny = p.y + dy * speed * dt;
  if (!collides(nx, p.y)) p.x = nx;
  if (!collides(p.x, ny)) p.y = ny;
  const tile = key(Math.floor(p.x), Math.floor(p.y));
  if (tile !== state.lastTile) {
    state.lastTile = tile;
    state.steps += 1;
    if (state.pools.has(tile)) { sfx.splash(); burst(p.x, p.y, 'rgba(120,220,245,A)', 7, 1.2); }
    else if (state.steps % 2 === 0) sfx.step();
  }
  reveal();
  updateChart();
}

function moveWardens(dt) {
  for (const w of state.wardens) {
    const target = w.route[w.leg];
    const gx = target[0] + 0.5 - w.x;
    const gy = target[1] + 0.5 - w.y;
    const d = Math.hypot(gx, gy);
    if (d < 0.07) {
      w.leg += w.dir;
      if (w.leg >= w.route.length - 1) { w.leg = w.route.length - 1; w.dir = -1; }
      if (w.leg <= 0) { w.leg = 0; w.dir = 1; }
    } else {
      w.x += (gx / d) * w.speed * dt;
      w.y += (gy / d) * w.speed * dt;
    }
    const px = state.player.x - w.x;
    const py = state.player.y - w.y;
    const pd = Math.hypot(px, py) || 1;
    w.lookX = px / pd; w.lookY = py / pd;
    if (state.phase === 'play' && state.invuln <= 0 && pd < 0.62) {
      state.hits += 1;
      state.time += WARDEN_PENALTY_SEC;
      state.invuln = 1.6;
      state.path = null;
      // Knocked back along the corridor, never into stone.
      for (let step = 0; step < 11; step++) {
        const kx = state.player.x + (px / pd) * 0.1;
        const ky = state.player.y + (py / pd) * 0.1;
        if (!collides(kx, state.player.y)) state.player.x = kx;
        if (!collides(state.player.x, ky)) state.player.y = ky;
      }
      banner(`Reef Warden! +${WARDEN_PENALTY_SEC}s`, 1.8);
      burst(state.player.x, state.player.y, 'rgba(255,122,89,A)', 18, 2.4);
      sfx.wardenHit();
      reveal();
      updateChart();
    }
  }
}

function checkPickups() {
  const p = state.player;
  for (const shard of state.shards) {
    if (shard.got) continue;
    if (Math.hypot(p.x - (shard.x + 0.5), p.y - (shard.y + 0.5)) < 0.55) {
      shard.got = true;
      state.shardsGot += 1;
      state.totalShards += 1;
      burst(shard.x + 0.5, shard.y + 0.5, 'rgba(84,240,210,A)', 24, 2.6);
      if (state.shardsGot >= SHARDS_PER_LEVEL) {
        banner('◆◆◆ The Brass Gate swings open — EXIT!', 3);
        sfx.gateOpen();
        state.explored.add(key(state.exit[0], state.exit[1]));
      } else {
        banner(`Tide Shard raised ◆ ${state.shardsGot}/${SHARDS_PER_LEVEL}`, 2);
        sfx.shard(state.shardsGot);
      }
    }
  }
  const [ex, ey] = state.exit;
  if (Math.hypot(p.x - (ex + 0.5), p.y - (ey + 0.5)) < 0.5) {
    if (state.shardsGot >= SHARDS_PER_LEVEL) {
      if (state.levelIndex < LEVELS.length - 1) {
        sfx.levelClear();
        setupLevel(state.levelIndex + 1, true);
        banner(`${state.levelName} — 3 more shards ◆`, 2.8);
      } else {
        finishRun();
      }
    } else if (!state.lockedAt || state.now - state.lockedAt > 2.2) {
      state.lockedAt = state.now;
      banner(`Locked — ${SHARDS_PER_LEVEL - state.shardsGot} shard(s) still sleeping`, 2);
      sfx.locked();
    }
  }
}

function finishRun() {
  state.phase = 'win';
  const score = state.time + state.steps * 0.35 + state.hits * 12;
  state.grade = score < 520 ? 'S' : score < 680 ? 'A' : score < 860 ? 'B' : 'C';
  saveBest();
  sfx.win();
  for (let i = 0; i < 5; i++) {
    burst(2 + Math.random() * (state.maze.cols - 4), 2 + Math.random() * (state.maze.rows - 4),
      i % 2 ? 'rgba(244,201,93,A)' : 'rgba(84,240,210,A)', 22, 2.8);
  }
}

function updateCompass() {
  const target = state.shardsGot >= SHARDS_PER_LEVEL
    ? state.exit
    : (() => {
        const open = state.shards.filter((s) => !s.got);
        open.sort((a, b) =>
          Math.hypot(a.x - state.player.x, a.y - state.player.y)
          - Math.hypot(b.x - state.player.x, b.y - state.player.y));
        return open.length ? [open[0].x, open[0].y] : state.exit;
      })();
  state.compassAngle = Math.atan2(
    target[1] + 0.5 - state.player.y,
    target[0] + 0.5 - state.player.x,
  );
}

// ---- Deterministic screenshot staging (?shot=cover|play|gate|win) ----
// The diver is walked along the real solution route so the chart, the
// step counter and the clock all show a genuine mid-run state.
function stageShot(name) {
  const levelFor = { cover: 0, play: 1, gate: 2, win: 2 };
  setupLevel(levelFor[name] ?? 0, false);
  state.phase = 'play';
  const route = findPath(state.maze, 1, 1, state.exit[0], state.exit[1]) || [[1, 1]];
  const walk = (fraction) => {
    const upto = Math.max(1, Math.floor(route.length * fraction));
    for (let i = 0; i < upto; i++) {
      state.player.x = route[i][0] + 0.5;
      state.player.y = route[i][1] + 0.5;
      reveal();
    }
    state.steps = upto * 2 + 17;
    state.time = upto * 1.35 + 24;
    const next = route[Math.min(upto, route.length - 1)];
    state.player.faceX = Math.sign(next[0] + 0.5 - state.player.x) || 1;
    state.player.faceY = Math.sign(next[1] + 0.5 - state.player.y);
    state.player.moving = true;
  };
  const exploreToward = (tx, ty, fraction = 1) => {
    const route2 = findPath(state.maze, 1, 1, tx, ty) || [];
    const upto = Math.floor(route2.length * fraction);
    for (let i = 0; i < upto; i++) {
      const keep = [state.player.x, state.player.y];
      state.player.x = route2[i][0] + 0.5;
      state.player.y = route2[i][1] + 0.5;
      reveal();
      [state.player.x, state.player.y] = keep;
    }
  };
  if (name === 'cover') {
    walk(0.58);
    exploreToward(state.shards[0].x, state.shards[0].y);
    exploreToward(state.shards[1].x, state.shards[1].y);
    exploreToward(state.shards[2].x, state.shards[2].y, 0.45);
    state.shards[0].got = true; state.shards[1].got = true;
    state.shardsGot = 2; state.totalShards = 2;
    state.explored.add(key(state.exit[0], state.exit[1]));
    state.explored.add(key(state.shards[2].x, state.shards[2].y));
    banner('Tide Shard raised ◆ 2/3', 99);
  } else if (name === 'play') {
    walk(0.42);
    exploreToward(state.shards[0].x, state.shards[0].y);
    state.shards[0].got = true;
    state.shardsGot = 1; state.totalShards = 4;
    state.time += 96; state.steps += 210; state.hits = 1;
    state.stamina = 58;
    const target = state.shards[1];
    const path = findPath(state.maze, Math.floor(state.player.x), Math.floor(state.player.y), target.x, target.y);
    if (path) {
      state.path = path.slice(1);
      for (const [px2, py2] of path) {
        for (let dy2 = -1; dy2 <= 1; dy2++) for (let dx2 = -1; dx2 <= 1; dx2++) {
          const ex2 = px2 + dx2, ey2 = py2 + dy2;
          if (ex2 >= 0 && ey2 >= 0 && ex2 < state.maze.cols && ey2 < state.maze.rows) state.explored.add(key(ex2, ey2));
        }
      }
    }
    banner('Course charted — follow the brass line', 99);
  } else if (name === 'gate') {
    walk(0.94);
    for (const s of state.shards) exploreToward(s.x, s.y);
    state.shards.forEach((s) => { s.got = true; });
    state.shardsGot = 3; state.totalShards = 9;
    state.time += 210; state.steps += 480; state.hits = 2;
    state.explored.add(key(state.exit[0], state.exit[1]));
    banner('◆◆◆ The Brass Gate swings open — EXIT!', 99);
  } else if (name === 'win') {
    walk(0.97);
    for (const s of state.shards) exploreToward(s.x, s.y);
    state.shards.forEach((s) => { s.got = true; });
    state.shardsGot = 3; state.totalShards = 9;
    state.time = 341.2; state.steps = 812; state.hits = 2;
    state.phase = 'win';
    state.grade = (state.time + state.steps * 0.35 + state.hits * 12) < 680 ? 'A' : 'B'; // same formula as finishRun
  }
  // Settle wardens mid-patrol so they read in frame.
  for (const w of state.wardens) {
    const mid = w.route[Math.floor(w.route.length / 2)];
    w.x = mid[0] + 0.5; w.y = mid[1] + 0.5;
    w.leg = Math.min(w.route.length - 1, Math.floor(w.route.length / 2) + 1);
  }
  updateChart();
  updateCompass();
  state.now = 12.5; // fixed animation phase for repeatable frames
}

setupLevel(0, false);
if (shotMode) stageShot(shotMode);

let last = performance.now();
function frame(tms) {
  const dt = Math.min(0.05, (tms - last) / 1000);
  last = tms;
  if (!shotMode) state.now += dt;
  if (state.phase === 'play' && !state.paused && !shotMode) {
    state.time += dt;
    state.invuln = Math.max(0, state.invuln - dt);
    movePlayer(dt);
    moveWardens(dt);
    checkPickups();
    updateCompass();
  }
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy -= dt * 1.4; // bubbles rise
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  draw(ctx, state);
  if (shotMode) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
