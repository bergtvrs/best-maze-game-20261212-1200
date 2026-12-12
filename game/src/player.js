// Run state for THREADBARE: where the explorer stands, the golden thread
// behind them, what the map has learned, and everything the clock counts.
// Movement is cell to cell with smooth interpolation; the thread is the
// stack of cells walked, popping when you backtrack over your own steps —
// exactly like Ariadne's string, so the way home is always drawn.

import { cellXY, openNeighbours } from './maze.js';
import { computeScore } from './levels.js';

export function createRun(maze) {
  const run = {
    maze,
    cell: maze.start,
    fromCell: maze.start,
    moveT: 1, // 1 = standing still on `cell`
    facing: { dx: 1, dy: 0 },
    queue: [], // click-to-walk path waiting to be walked
    thread: [maze.start],
    explored: new Set(),
    visited: new Set([maze.start]),
    moves: 0,
    seconds: 0,
    started: false,
    finished: false,
    hasKey: false,
    doorOpen: maze.door < 0,
    relicsGot: new Set(),
    spikeHits: 0,
    portalUses: 0,
    portalCooldown: 0,
    flash: 0, // spike / portal screen flash timer
    flashColor: '#ff7847',
    message: '',
    messageT: 0,
    best: 0,
  };
  revealAround(run, maze.start);
  return run;
}

// The map fills in a small radius around wherever you stand: you chart
// the corridors you can see, not just the cell under your feet.
export function revealAround(run, idx) {
  const { maze } = run;
  const { x, y } = cellXY(maze, idx);
  const radius = 2;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dy * dy > radius * radius + 1) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= maze.w || ny >= maze.h) continue;
      run.explored.add(ny * maze.w + nx);
    }
  }
}

export function exploredPct(run) {
  return (run.explored.size / (run.maze.w * run.maze.h)) * 100;
}

export function liveScore(run) {
  return computeScore(
    run.maze.level, run.seconds, run.moves, run.maze.parMoves,
    run.relicsGot.size, exploredPct(run),
  );
}

function say(run, text) {
  run.message = text;
  run.messageT = 2.6;
}

// Can the explorer step into `idx` right now? The locked gate refuses
// without the crimson key; with it, the gate swings open forever.
export function canEnter(run, idx) {
  if (idx === run.maze.door && !run.doorOpen) return run.hasKey;
  return true;
}

export function blockedCells(run) {
  if (run.maze.door >= 0 && !run.doorOpen && !run.hasKey) return new Set([run.maze.door]);
  return null;
}

// Attempt one step in a direction. Returns true when the step happened.
export function tryStep(run, dx, dy) {
  if (run.finished || run.moveT < 1) return false;
  const { maze } = run;
  const { x, y } = cellXY(maze, run.cell);
  const nx = x + dx;
  const ny = y + dy;
  run.facing = { dx, dy };
  if (nx < 0 || ny < 0 || nx >= maze.w || ny >= maze.h) return false;
  const target = ny * maze.w + nx;
  if (!openNeighbours(maze, run.cell, null).includes(target)) return false;
  if (!canEnter(run, target)) {
    say(run, 'LOCKED — find the crimson key');
    run.flash = 0.25;
    run.flashColor = '#ff5d73';
    return false;
  }
  stepInto(run, target);
  return true;
}

// Walk into a neighbouring cell: thread, counters, pickups, hazards, exit.
export function stepInto(run, target) {
  const { maze } = run;
  run.fromCell = run.cell;
  run.cell = target;
  run.moveT = 0;
  run.moves += 1;
  run.started = true;
  run.visited.add(target);
  revealAround(run, target);

  // Golden thread: push new ground, pop when backtracking over it.
  if (run.thread.length >= 2 && run.thread[run.thread.length - 2] === target) {
    run.thread.pop();
  } else if (run.thread[run.thread.length - 1] !== target) {
    run.thread.push(target);
  }

  if (target === maze.key && !run.hasKey) {
    run.hasKey = true;
    say(run, 'CRIMSON KEY — the gate will open');
    run.flash = 0.35;
    run.flashColor = '#ff5d73';
  }
  if (target === maze.door && !run.doorOpen) {
    run.doorOpen = true;
    say(run, 'GATE UNLOCKED');
    run.flash = 0.35;
    run.flashColor = '#ffc94d';
  }
  if (maze.relics.includes(target) && !run.relicsGot.has(target)) {
    run.relicsGot.add(target);
    say(run, `RELIC ${run.relicsGot.size} / ${maze.relics.length}  (+350)`);
    run.flash = 0.3;
    run.flashColor = '#c792ff';
  }
  if (maze.spikes.has(target)) {
    run.spikeHits += 1;
    run.seconds += 5;
    say(run, 'SPIKES! +5 seconds');
    run.flash = 0.45;
    run.flashColor = '#ff7847';
  }
  if (maze.portals.has(target) && run.portalCooldown <= 0) {
    const other = maze.portals.get(target);
    run.cell = other;
    run.fromCell = other;
    run.moveT = 1;
    run.portalUses += 1;
    run.portalCooldown = 1.2;
    run.visited.add(other);
    run.thread.push(other);
    revealAround(run, other);
    say(run, 'PORTAL — the maze folds');
    run.flash = 0.4;
    run.flashColor = '#4de8ff';
  }
  if (run.cell === maze.exit) {
    run.finished = true;
  }
}

// Interpolated draw position in cell coordinates.
export function drawPosition(run) {
  const a = cellXY(run.maze, run.fromCell);
  const b = cellXY(run.maze, run.cell);
  const t = run.moveT >= 1 ? 1 : 1 - (1 - run.moveT) * (1 - run.moveT);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}
