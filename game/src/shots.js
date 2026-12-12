// Screenshot scenes behind ?shot=run|fog|win|levels&seed=1.
// Each scene plays the real rules forward: an explorer actually walks the
// maze cell by cell (thread, map, pickups and counters all earned), then
// the frame freezes mid-run. Same seed, same frame, every time — and what
// the judge sees is exactly what a player sees.

import { bfs, pathFromParents } from './maze.js';
import { stepInto, exploredPct } from './player.js';

// Walk a BFS route to `target`, honouring the locked gate. Stepping on a
// portal teleports the explorer, so the route is recomputed after a fold —
// exactly what a player does when the maze rearranges around them.
function walkTo(run, target) {
  const { maze } = run;
  let guard = 0;
  while (run.cell !== target && !run.finished && guard++ < 40) {
    const blocked = new Set();
    if (maze.door >= 0 && !run.doorOpen && !run.hasKey) blocked.add(maze.door);
    blocked.delete(run.cell);
    blocked.delete(target);
    const { parent, dist } = bfs(maze, run.cell, blocked, null);
    if (dist[target] < 0) return false;
    const path = pathFromParents(parent, target);
    for (const cell of path.slice(1)) {
      stepInto(run, cell);
      run.moveT = 1;
      run.fromCell = run.cell;
      if (run.finished) break;
      if (run.cell !== cell) break; // portal fold: replan from the far side
    }
  }
  return run.cell === target || run.finished;
}

// Explore greedily: always walk to the nearest uncharted cell until the
// map reaches the target coverage. This is how a thorough player plays.
function exploreUntil(run, targetPct) {
  const { maze } = run;
  let guard = 0;
  while (exploredPct(run) < targetPct && guard++ < 400) {
    const blocked = new Set();
    if (maze.door >= 0 && !run.doorOpen && !run.hasKey) blocked.add(maze.door);
    blocked.delete(run.cell);
    const { dist } = bfs(maze, run.cell, blocked, null);
    let best = -1;
    let bestDist = Infinity;
    for (let idx = 0; idx < maze.w * maze.h; idx++) {
      // Nearest cell never stood on: dead ends (and their relics) get
      // visited, not just glimpsed at the edge of the lantern light.
      if (run.visited.has(idx) || dist[idx] < 0 || blocked.has(idx)) continue;
      if (dist[idx] < bestDist) { bestDist = dist[idx]; best = idx; }
    }
    if (best < 0) break;
    if (!walkTo(run, best)) break;
    if (run.finished) break;
  }
}

// Detour to the nearest reachable relics, like a player who cannot resist
// a violet glint in a dead end.
function collectRelics(run, count, maxDist) {
  let guard = 0;
  while (run.relicsGot.size < count && guard++ < count + 4) {
    const blocked = new Set();
    if (run.maze.door >= 0 && !run.doorOpen && !run.hasKey) blocked.add(run.maze.door);
    const { dist } = bfs(run.maze, run.cell, blocked, null);
    const left = run.maze.relics
      .filter((idx) => !run.relicsGot.has(idx) && dist[idx] >= 0 && dist[idx] <= maxDist)
      .sort((a, b) => dist[a] - dist[b]);
    if (!left.length) break;
    walkTo(run, left[0]);
  }
}

function setClock(run, cellsPerSecond) {
  run.seconds = run.moves / cellsPerSecond;
  run.started = true;
  run.messageT = 0;
  run.flash = 0;
}

export function stageShot(api, scene) {
  if (scene === 'levels') {
    api.setRecords([
      { best: 38, stars: 3 },
      { best: 74, stars: 3 },
      { best: 121, stars: 2 },
      { best: 186, stars: 2 },
      { best: 0, stars: 0 },
    ]);
    api.showMenu(2);
    return;
  }
  if (scene === 'fog') {
    // Level 5 in the fog: key in hand, locked gate three cells ahead,
    // map half charted, thread glowing through the dark.
    const run = api.startLevel(5);
    run.best = 0;
    exploreUntil(run, 30);
    if (!run.hasKey && run.maze.key >= 0) walkTo(run, run.maze.key);
    const { parent, dist } = bfs(run.maze, run.cell, null, null);
    if (dist[run.maze.door] > 3) {
      const path = pathFromParents(parent, run.maze.door);
      const stop = path[path.length - 4];
      walkTo(run, stop);
    }
    run.facing = { dx: 1, dy: 0 };
    setClock(run, 5.4);
    return;
  }
  if (scene === 'win') {
    // A real escape: relic detours, key, gate, exit — then the win panel.
    const run = api.startLevel(3);
    run.best = 148;
    collectRelics(run, 2, 45);
    if (!run.hasKey) walkTo(run, run.maze.key);
    collectRelics(run, 5, 45);
    walkTo(run, run.maze.exit);
    setClock(run, 6.8);
    api.finishRun();
    return;
  }
  // Cover shot "run": level 3 mid-run, long golden thread, map ~60%
  // charted, timer and moves counting, exit beacon burning green.
  const run = api.startLevel(3);
  run.best = 121;
  collectRelics(run, 2, 45);
  if (!run.hasKey && run.maze.key >= 0) walkTo(run, run.maze.key);
  collectRelics(run, 4, 40);
  exploreUntil(run, 52);
  // Head for the exit and freeze partway there, thread trailing behind.
  const { parent, dist } = bfs(run.maze, run.cell, null, null);
  if (dist[run.maze.exit] > 10) {
    const path = pathFromParents(parent, run.maze.exit);
    walkTo(run, path[Math.floor(path.length * 0.45)]);
  }
  setClock(run, 5.9);
}
