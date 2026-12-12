// THREADBARE — Map the Dark, Beat the Clock.
// Boot, screens and the game loop. Five seeded labyrinths (15×11 up to
// 41×27), a golden thread that records your path, a map that fills as you
// explore, a crimson key and locked gate, portals, spikes and fog.
// WASD/arrows or click-to-pathfind; every run is timed and counted.
// ?shot=run|fog|win|levels&seed=1 stages a deterministic screenshot scene.

import { VIEW_W, VIEW_H, PALETTE } from './config.js';
import { LEVELS, starRating } from './levels.js';
import { buildMaze, astarKnown, cellXY, bfs, pathFromParents } from './maze.js';
import {
  createRun, tryStep, stepInto, blockedCells, exploredPct,
} from './player.js';
import {
  drawPlay, drawMenu, drawWin, mazeGeometry, levelCardRects, winButtonRects,
} from './render.js';
import {
  createInput, ACTION_PAUSE, ACTION_RESTART, ACTION_BIGMAP,
  ACTION_CONFIRM, ACTION_MENU,
} from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotScene = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const view = { scale: 1, x: 0, y: 0 };

function resize() {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(window.innerWidth * ratio);
  canvas.height = Math.round(window.innerHeight * ratio);
  view.scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
  view.x = (canvas.width - VIEW_W * view.scale) / 2;
  view.y = (canvas.height - VIEW_H * view.scale) / 2;
}
resize();
window.addEventListener('resize', resize);

function toLogical(clientX, clientY) {
  const ratio = window.devicePixelRatio || 1;
  return {
    x: (clientX * ratio - view.x) / view.scale,
    y: (clientY * ratio - view.y) / view.scale,
  };
}

// Best times and stars per level, kept in this browser only.
const RECORD_KEY = 'threadbare.records.v1';
function loadRecords() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(RECORD_KEY) || '[]');
    return LEVELS.map((_, i) => parsed[i] || { best: 0, stars: 0 });
  } catch {
    return LEVELS.map(() => ({ best: 0, stars: 0 }));
  }
}
function saveRecords() {
  try {
    window.localStorage.setItem(RECORD_KEY, JSON.stringify(state.records));
  } catch {
    // Storage can be off; records then last this visit only.
  }
}

const state = {
  screen: 'menu', // menu | play | pause | win
  run: null,
  levelIndex: 2,
  records: loadRecords(),
  bigMap: false,
  menuHover: -1,
  now: 0,
};

function announce(message) {
  status.textContent = message;
}

function startLevel(n) {
  const level = LEVELS[n - 1];
  const maze = buildMaze(level);
  state.levelIndex = n - 1;
  state.run = createRun(maze);
  state.run.best = state.records[n - 1].best || 0;
  state.screen = 'play';
  announce(`Level ${n}, ${level.name}. ${level.w} by ${level.h} maze. Find the green exit gate.`);
  return state.run;
}

function finishRun() {
  const run = state.run;
  if (!run) return;
  state.screen = 'win';
  const rec = state.records[state.levelIndex];
  const stars = starRating(run.seconds, run.maze.parSeconds, run.moves,
    run.maze.parMoves, run.relicsGot.size, run.maze.relics.length);
  if (!rec.best || run.seconds < rec.best) rec.best = Math.round(run.seconds);
  rec.stars = Math.max(rec.stars || 0, stars);
  if (!shotScene) saveRecords();
  announce(`Escaped in ${Math.round(run.seconds)} seconds, ${run.moves} moves, ` +
    `${Math.floor(exploredPct(run))} percent of the map explored.`);
}

const api = {
  startLevel,
  finishRun,
  setRecords(records) { state.records = records; },
  showMenu(hover) { state.screen = 'menu'; state.menuHover = hover; },
  get run() { return state.run; },
  get screen() { return state.screen; },
  // Headless autopilot: walk the true route (key first) to the exit using
  // the real step rules, proving the level can be finished.
  autopilotToExit() {
    const run = state.run;
    if (!run) return false;
    const walk = (target) => {
      // Replan after any portal fold teleports the explorer mid-route.
      let guard = 0;
      while (run.cell !== target && !run.finished && guard++ < 40) {
        const blocked = new Set();
        if (run.maze.door >= 0 && !run.doorOpen && !run.hasKey) blocked.add(run.maze.door);
        blocked.delete(run.cell);
        blocked.delete(target);
        const { parent, dist } = bfs(run.maze, run.cell, blocked, null);
        if (dist[target] < 0) return false;
        for (const cell of pathFromParents(parent, target).slice(1)) {
          stepInto(run, cell);
          run.moveT = 1;
          run.fromCell = run.cell;
          if (run.cell !== cell) break;
        }
      }
      return run.cell === target || run.finished;
    };
    if (run.maze.key >= 0 && !run.hasKey) walk(run.maze.key);
    walk(run.maze.exit);
    if (run.finished) finishRun();
    return run.finished;
  },
};
window.__threadbare = api;

function handleClick(p) {
  if (state.screen === 'menu') {
    const rects = levelCardRects();
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
        startLevel(i + 1);
        return;
      }
    }
    return;
  }
  if (state.screen === 'win') {
    for (const btn of winButtonRects()) {
      if (p.x < btn.x || p.x > btn.x + btn.w || p.y < btn.y || p.y > btn.y + btn.h) continue;
      if (btn.id === 'next') {
        if (state.levelIndex < 4) startLevel(state.levelIndex + 2);
        else state.screen = 'menu';
      } else if (btn.id === 'replay') startLevel(state.levelIndex + 1);
      else state.screen = 'menu';
      return;
    }
    return;
  }
  if (state.screen !== 'play' || !state.run) return;
  // Click a mapped cell: A* through charted corridors, then walk it.
  const run = state.run;
  const geo = mazeGeometry(run.maze);
  const cx = Math.floor((p.x - geo.ox) / geo.cell);
  const cy = Math.floor((p.y - geo.oy) / geo.cell);
  if (cx < 0 || cy < 0 || cx >= run.maze.w || cy >= run.maze.h) return;
  const target = cy * run.maze.w + cx;
  if (!run.explored.has(target)) {
    run.message = 'UNCHARTED — walk there first';
    run.messageT = 1.8;
    return;
  }
  const path = astarKnown(run.maze, run.cell, target, run.explored, blockedCells(run));
  if (path && path.length > 1) run.queue = path.slice(1);
}

function update(dt, input) {
  const actions = input.takeActions();
  const pick = input.takeLevelPick();
  for (const click of input.takeClicks()) handleClick(click);

  if (state.screen === 'menu') {
    if (pick >= 1 && pick <= 5) startLevel(pick);
    else if (actions & ACTION_CONFIRM) startLevel(state.levelIndex + 1);
    const p = input.pointer();
    state.menuHover = levelCardRects().findIndex(
      (r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h,
    );
    return;
  }
  if (state.screen === 'win') {
    if (actions & ACTION_CONFIRM) {
      if (state.levelIndex < 4) startLevel(state.levelIndex + 2);
      else state.screen = 'menu';
    } else if (actions & ACTION_RESTART) startLevel(state.levelIndex + 1);
    else if (actions & ACTION_MENU) state.screen = 'menu';
    return;
  }
  if (actions & ACTION_MENU) {
    if (state.screen === 'pause') state.screen = 'play';
    else state.screen = 'menu';
    return;
  }
  if (actions & ACTION_PAUSE) {
    state.screen = state.screen === 'pause' ? 'play' : 'pause';
    return;
  }
  if (actions & ACTION_RESTART) {
    startLevel(state.levelIndex + 1);
    return;
  }
  if (actions & ACTION_BIGMAP) state.bigMap = !state.bigMap;
  if (state.screen !== 'play' || !state.run) return;

  const run = state.run;
  if (run.started && !run.finished) run.seconds += dt;
  if (run.messageT > 0) run.messageT -= dt;
  if (run.flash > 0) run.flash -= dt;
  if (run.portalCooldown > 0) run.portalCooldown -= dt;

  // Smooth cell-to-cell walking; sprint doubles the stride rate.
  const speed = input.sprinting() ? 13 : 7.5;
  if (run.moveT < 1) {
    run.moveT = Math.min(1, run.moveT + dt * speed);
  }
  if (run.moveT >= 1 && !run.finished) {
    const dir = input.direction();
    if (dir) {
      run.queue = [];
      tryStep(run, dir.dx, dir.dy);
    } else if (run.queue.length) {
      const next = run.queue.shift();
      const a = cellXY(run.maze, run.cell);
      const b = cellXY(run.maze, next);
      if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1) {
        run.facing = { dx: b.x - a.x, dy: b.y - a.y };
        stepInto(run, next);
      } else {
        run.queue = [];
      }
    }
  }
  if (run.finished && state.screen === 'play') finishRun();
}

function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
  if (state.screen === 'menu') {
    drawMenu(ctx, state.records, state.now, state.menuHover);
  } else if (state.screen === 'win') {
    drawWin(ctx, state.run, state.now);
  } else {
    drawPlay(ctx, state.run, state.screen, state.now, state.bigMap);
  }
}

if (shotScene) {
  stageShot(api, shotScene);
  state.now = 2.35; // fixed phase so pulses and bobbing match every capture
  let painted = 0;
  const paint = () => {
    draw();
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  const input = createInput(canvas, toLogical);
  let last = performance.now();
  const frame = (nowMs) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (nowMs - last) / 1000);
    last = nowMs;
    state.now += dt;
    update(dt, input);
    draw();
  };
  announce('THREADBARE. Choose a labyrinth: press 1 to 5 or click a card.');
  requestAnimationFrame(frame);
}
