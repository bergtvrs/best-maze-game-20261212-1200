// Maze generation and pathfinding for THREADBARE.
// Recursive backtracker carves a perfect maze, then braiding knocks out a
// share of dead-end walls so the labyrinth has loops worth exploring.
// Features are placed with BFS distances: the locked gate sits ON the true
// solution path, its key in a branch reachable before the gate, relics in
// far dead ends, portals far apart, spikes off the solution path.
// Every level is proven solvable (start -> key -> exit) before it ships.

import { makeRng, rngInt, shuffle } from './random.js';

export const WALL_N = 1;
export const WALL_E = 2;
export const WALL_S = 4;
export const WALL_W = 8;
export const DIRS = [
  { dx: 0, dy: -1, wall: WALL_N, opposite: WALL_S, name: 'north' },
  { dx: 1, dy: 0, wall: WALL_E, opposite: WALL_W, name: 'east' },
  { dx: 0, dy: 1, wall: WALL_S, opposite: WALL_N, name: 'south' },
  { dx: -1, dy: 0, wall: WALL_W, opposite: WALL_E, name: 'west' },
];

export function cellIndex(maze, x, y) {
  return y * maze.w + x;
}
export function cellXY(maze, idx) {
  return { x: idx % maze.w, y: Math.floor(idx / maze.w) };
}

// Neighbours reachable through carved passages. `blocked` is a Set of cell
// indices treated as impassable (the locked gate before its key is held).
export function openNeighbours(maze, idx, blocked) {
  const { x, y } = cellXY(maze, idx);
  const walls = maze.walls[idx];
  const out = [];
  for (const d of DIRS) {
    if (walls & d.wall) continue;
    const nx = x + d.dx;
    const ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= maze.w || ny >= maze.h) continue;
    const nIdx = cellIndex(maze, nx, ny);
    if (blocked && blocked.has(nIdx)) continue;
    out.push(nIdx);
  }
  return out;
}

// Breadth-first distances + parents from `from`. Portals are an optional
// Map idx->idx of free teleports folded into the search.
export function bfs(maze, from, blocked, portals) {
  const dist = new Int32Array(maze.w * maze.h).fill(-1);
  const parent = new Int32Array(maze.w * maze.h).fill(-1);
  const queue = [from];
  dist[from] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const nexts = openNeighbours(maze, cur, blocked);
    if (portals && portals.has(cur)) nexts.push(portals.get(cur));
    for (const nxt of nexts) {
      if (dist[nxt] !== -1) continue;
      dist[nxt] = dist[cur] + 1;
      parent[nxt] = cur;
      queue.push(nxt);
    }
  }
  return { dist, parent };
}

export function pathFromParents(parent, to) {
  if (to < 0) return null;
  const path = [];
  let cur = to;
  while (cur !== -1) {
    path.push(cur);
    cur = parent[cur];
  }
  path.reverse();
  return path;
}

// A* for click-to-walk: only through cells the player has already mapped,
// so clicking never reveals the unknown. Returns cell list or null.
export function astarKnown(maze, from, to, known, blocked) {
  if (from === to) return [from];
  const goal = cellXY(maze, to);
  const open = [{ idx: from, g: 0, f: 0 }];
  const came = new Map();
  const gScore = new Map([[from, 0]]);
  const closed = new Set();
  while (open.length) {
    let bestI = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bestI].f) bestI = i;
    const cur = open.splice(bestI, 1)[0];
    if (cur.idx === to) {
      const path = [to];
      let c = to;
      while (came.has(c)) { c = came.get(c); path.push(c); }
      return path.reverse();
    }
    if (closed.has(cur.idx)) continue;
    closed.add(cur.idx);
    for (const nxt of openNeighbours(maze, cur.idx, blocked)) {
      if (!known.has(nxt) && nxt !== to) continue;
      const g = cur.g + 1;
      if (gScore.has(nxt) && gScore.get(nxt) <= g) continue;
      gScore.set(nxt, g);
      came.set(nxt, cur.idx);
      const p = cellXY(maze, nxt);
      const h = Math.abs(p.x - goal.x) + Math.abs(p.y - goal.y);
      open.push({ idx: nxt, g, f: g + h });
    }
  }
  return null;
}

function carvePerfectMaze(rng, w, h) {
  const walls = new Uint8Array(w * h).fill(15);
  const visited = new Uint8Array(w * h);
  const stack = [0];
  visited[0] = 1;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const cx = cur % w;
    const cy = Math.floor(cur / w);
    const options = [];
    for (const d of DIRS) {
      const nx = cx + d.dx;
      const ny = cy + d.dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (!visited[ny * w + nx]) options.push({ d, nIdx: ny * w + nx });
    }
    if (!options.length) { stack.pop(); continue; }
    const { d, nIdx } = options[rngInt(rng, options.length)];
    walls[cur] &= ~d.wall;
    walls[nIdx] &= ~d.opposite;
    visited[nIdx] = 1;
    stack.push(nIdx);
  }
  return walls;
}

// Braiding: remove one wall from a share of dead ends, making loops so a
// wrong turn is a detour instead of a full backtrack.
function braidMaze(rng, walls, w, h, share) {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const bits = walls[idx];
      const open = 4 - [1, 2, 4, 8].filter((b) => bits & b).length;
      if (open !== 1 || rng() > share) continue;
      const options = DIRS.filter((d) => {
        const nx = x + d.dx;
        const ny = y + d.dy;
        return (bits & d.wall) && nx >= 0 && ny >= 0 && nx < w && ny < h;
      });
      if (!options.length) continue;
      const d = options[rngInt(rng, options.length)];
      walls[idx] &= ~d.wall;
      walls[(y + d.dy) * w + (x + d.dx)] &= ~d.opposite;
    }
  }
}

// Build one level's maze with all features placed and par computed.
export function buildMaze(level) {
  const rng = makeRng(level.seed * 7919 + level.w * 131 + level.h);
  const { w, h } = level;
  const walls = carvePerfectMaze(rng, w, h);
  braidMaze(rng, walls, w, h, level.braid);
  const maze = { w, h, walls, level };
  const start = cellIndex(maze, 0, h - 1);
  const exit = cellIndex(maze, w - 1, 0);
  maze.start = start;
  maze.exit = exit;

  const fromStart = bfs(maze, start, null, null);
  const solution = pathFromParents(fromStart.parent, exit);
  maze.solution = solution;

  // Locked gate ON the solution, about two thirds along; key in the region
  // reachable with the gate shut, far from both start and gate.
  maze.door = -1;
  maze.key = -1;
  if (level.keys > 0) {
    // The gate must be a cut vertex: removing it disconnects start from
    // exit, so no braided loop can slip around the lock. Pick the cut
    // vertex nearest two thirds along the solution.
    const at = Math.floor(solution.length * 0.66);
    let door = solution[Math.min(solution.length - 2, Math.max(2, at))];
    let doorGap = Infinity;
    solution.forEach((cell, i) => {
      if (i < 3 || i > solution.length - 3) return;
      if (bfs(maze, start, new Set([cell]), null).dist[exit] >= 0) return;
      if (Math.abs(i - at) < doorGap) { doorGap = Math.abs(i - at); door = cell; }
    });
    maze.door = door;
    const shut = bfs(maze, start, new Set([maze.door]), null);
    const doorXY = cellXY(maze, maze.door);
    // Key detour should sting, not dominate: aim for a branch roughly
    // halfway to the gate, preferably a dead end worth the walk.
    const targetDist = solution.length * 0.42;
    let bestKey = -1;
    let bestScore = -Infinity;
    for (let idx = 0; idx < w * h; idx++) {
      if (shut.dist[idx] < 8 || idx === start || idx === exit) continue;
      const p = cellXY(maze, idx);
      const doorDist = Math.abs(p.x - doorXY.x) + Math.abs(p.y - doorXY.y);
      const deadEnd = [1, 2, 4, 8].filter((b) => walls[idx] & b).length === 3;
      const onPath = solution.includes(idx);
      const score = -Math.abs(shut.dist[idx] - targetDist) * 1.1
        + doorDist * 0.45 + (deadEnd ? 18 : 0) - (onPath ? 25 : 0) + rng() * 4;
      if (score > bestScore) { bestScore = score; bestKey = idx; }
    }
    maze.key = bestKey;
  }

  const taken = new Set([start, exit, maze.door, maze.key].filter((i) => i >= 0));
  const onSolution = new Set(solution);

  // Relics: spread along the whole journey — early, middle and late, on
  // both sides of the gate — favouring dead ends worth detouring into.
  const maxDist = Math.max(...fromStart.dist);
  maze.relics = [];
  for (let slot = 0; slot < level.relics; slot++) {
    const desired = maxDist * (0.14 + (0.8 * slot) / Math.max(1, level.relics - 1));
    let best = -1;
    let bestScore = -Infinity;
    for (let idx = 0; idx < w * h; idx++) {
      if (taken.has(idx) || fromStart.dist[idx] < 5) continue;
      const p = cellXY(maze, idx);
      const crowded = maze.relics.some((r) => {
        const q = cellXY(maze, r);
        return Math.abs(p.x - q.x) + Math.abs(p.y - q.y) < 4;
      });
      if (crowded) continue;
      const deadEnd = [1, 2, 4, 8].filter((b) => walls[idx] & b).length === 3;
      const score = -Math.abs(fromStart.dist[idx] - desired)
        + (deadEnd ? 16 : 0) + rng() * 6;
      if (score > bestScore) { bestScore = score; best = idx; }
    }
    if (best < 0) break;
    maze.relics.push(best);
    taken.add(best);
  }

  // Portal pair: two far-apart cells. Both ends stay on the start side of
  // the locked gate, so a fold is a shortcut, never a way to skip the key.
  maze.portals = new Map();
  if (level.portals) {
    const shutDist = maze.door >= 0
      ? bfs(maze, start, new Set([maze.door]), null).dist
      : fromStart.dist;
    const pool = shuffle(rng, [...Array(w * h).keys()].filter(
      (idx) => !taken.has(idx) && shutDist[idx] > 8,
    ));
    let pair = null;
    for (let i = 0; i < pool.length && !pair; i++) {
      for (let j = i + 1; j < pool.length; j++) {
        const a = cellXY(maze, pool[i]);
        const b = cellXY(maze, pool[j]);
        if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) >= (w + h) * 0.55) {
          pair = [pool[i], pool[j]];
          break;
        }
      }
    }
    if (pair) {
      maze.portals.set(pair[0], pair[1]);
      maze.portals.set(pair[1], pair[0]);
      taken.add(pair[0]);
      taken.add(pair[1]);
    }
  }

  // Spikes: off the solution path, so a careful runner can always avoid
  // them, but a greedy relic hunter will meet a few.
  maze.spikes = new Set();
  if (level.spikes > 0) {
    const pool = shuffle(rng, [...Array(w * h).keys()].filter(
      (idx) => !taken.has(idx) && !onSolution.has(idx) && fromStart.dist[idx] > 6,
    ));
    for (const idx of pool.slice(0, level.spikes)) maze.spikes.add(idx);
  }

  // Par: true route start -> key -> exit (portals allowed, they are part
  // of the craft), plus par time at a brisk 6.5 cells per second.
  let parMoves = solution.length - 1;
  if (maze.key >= 0) {
    const toKey = bfs(maze, start, new Set([maze.door]), maze.portals);
    const keyToExit = bfs(maze, maze.key, null, maze.portals);
    if (toKey.dist[maze.key] > 0 && keyToExit.dist[exit] > 0) {
      parMoves = toKey.dist[maze.key] + keyToExit.dist[exit];
    }
  } else if (maze.portals.size) {
    const withPortals = bfs(maze, start, null, maze.portals);
    if (withPortals.dist[exit] > 0) parMoves = Math.min(parMoves, withPortals.dist[exit]);
  }
  maze.parMoves = parMoves;
  maze.parSeconds = Math.round(parMoves / 5.2 + 12);
  maze.solvable = fromStart.dist[exit] > 0 &&
    (maze.key < 0 || bfs(maze, start, new Set([maze.door]), null).dist[maze.key] > 0);
  return maze;
}
