// Maze generation and pathfinding for Tideglass Maze.
// Recursive-backtracker carving, then braiding knocks out extra walls so
// the chart has loops to escape a warden through, not only dead ends.
import { mulberry32, shuffle } from './random.js';

export const key = (x, y) => `${x},${y}`;
export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function generateMaze(cols, rows, seed, braid) {
  const rng = mulberry32(seed);
  const walls = new Set();
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) walls.add(key(x, y));
  const stack = [[1, 1]];
  walls.delete(key(1, 1));
  const seen = new Set([key(1, 1)]);
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = shuffle(rng, DIRS)
      .map(([dx, dy]) => [cx + dx * 2, cy + dy * 2, cx + dx, cy + dy])
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && !seen.has(key(nx, ny)));
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, wx, wy] = options[0];
    walls.delete(key(wx, wy));
    walls.delete(key(nx, ny));
    seen.add(key(nx, ny));
    stack.push([nx, ny]);
  }
  // Braid: remove some interior walls that join two open tiles.
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (!walls.has(key(x, y))) continue;
      const horizontal = !walls.has(key(x - 1, y)) && !walls.has(key(x + 1, y));
      const vertical = !walls.has(key(x, y - 1)) && !walls.has(key(x, y + 1));
      if ((horizontal || vertical) && rng() < braid) walls.delete(key(x, y));
    }
  }
  return { cols, rows, walls, rng };
}

export function isWall(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return true;
  return maze.walls.has(key(x, y));
}

export function openTiles(maze) {
  const out = [];
  for (let y = 0; y < maze.rows; y++)
    for (let x = 0; x < maze.cols; x++)
      if (!isWall(maze, x, y)) out.push([x, y]);
  return out;
}

// Breadth-first distances from one tile; -1 where unreachable.
export function distances(maze, sx, sy) {
  const dist = new Map([[key(sx, sy), 0]]);
  const queue = [[sx, sy]];
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i];
    const d = dist.get(key(x, y));
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (isWall(maze, nx, ny) || dist.has(key(nx, ny))) continue;
      dist.set(key(nx, ny), d + 1);
      queue.push([nx, ny]);
    }
  }
  return dist;
}

// Shortest tile path (inclusive), or null when the target is sealed off.
export function findPath(maze, sx, sy, tx, ty) {
  if (isWall(maze, tx, ty)) return null;
  const prev = new Map([[key(sx, sy), null]]);
  const queue = [[sx, sy]];
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i];
    if (x === tx && y === ty) break;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (isWall(maze, nx, ny) || prev.has(key(nx, ny))) continue;
      prev.set(key(nx, ny), [x, y]);
      queue.push([nx, ny]);
    }
  }
  if (!prev.has(key(tx, ty))) return null;
  const path = [];
  let cur = [tx, ty];
  while (cur) { path.push(cur); cur = prev.get(key(cur[0], cur[1])); }
  return path.reverse();
}

// Choose spread-out landmark tiles: far from the start and from each other,
// so shards and the gate pull the diver across the whole chart.
export function placeLandmarks(maze, start, count, rng) {
  const dist = distances(maze, start[0], start[1]);
  const candidates = openTiles(maze)
    .filter(([x, y]) => (dist.get(key(x, y)) ?? 0) >= 8)
    .sort((a, b) => (dist.get(key(b[0], b[1])) - dist.get(key(a[0], a[1]))));
  const chosen = [];
  const pool = candidates.slice(0, Math.max(40, candidates.length >> 1));
  while (chosen.length < count && pool.length) {
    let best = null, bestScore = -1;
    for (const tile of shuffle(rng, pool).slice(0, 24)) {
      const spread = chosen.length
        ? Math.min(...chosen.map(([cx, cy]) => Math.abs(cx - tile[0]) + Math.abs(cy - tile[1])))
        : 99;
      const score = spread * 3 + (dist.get(key(tile[0], tile[1])) ?? 0) * 0.35 + rng() * 4;
      if (score > bestScore) { bestScore = score; best = tile; }
    }
    chosen.push(best);
    const i = pool.findIndex(([x, y]) => x === best[0] && y === best[1]);
    if (i >= 0) pool.splice(i, 1);
  }
  return chosen;
}
