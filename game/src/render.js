// Rendering THREADBARE: stone labyrinth, golden thread, glowing exit gate,
// right-hand map panel and the big counted run — timer, moves, score —
// visible in every frame. Menu, pause and win screens are drawn here too.
// Everything is canvas vector work; there are no image assets at all.

import {
  VIEW_W, VIEW_H, HEADER_H, PANEL_W, MAZE_X, MAZE_Y, MAZE_W, MAZE_H,
  PALETTE, FONT, FONT_MONO, formatTime, formatClock,
} from './config.js';
import { cellXY } from './maze.js';
import { drawPosition, exploredPct, liveScore } from './player.js';
import { drawMinimap, drawExploredMeter, roundRect } from './minimap.js';
import { cellHash } from './random.js';
import { LEVELS, starRating } from './levels.js';

export function mazeGeometry(maze) {
  const cell = Math.min(MAZE_W / maze.w, MAZE_H / maze.h);
  return {
    cell,
    ox: MAZE_X + (MAZE_W - cell * maze.w) / 2,
    oy: MAZE_Y + (MAZE_H - cell * maze.h) / 2,
  };
}

function text(ctx, value, x, y, size, color, align = 'left', bold = true, mono = false) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${mono ? FONT_MONO : FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}

function drawBackdrop(ctx, now) {
  const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 120, VIEW_W / 2, VIEW_H / 2, 900);
  grad.addColorStop(0, '#141b3d');
  grad.addColorStop(0.6, PALETTE.deep);
  grad.addColorStop(1, PALETTE.ink);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Drifting dust motes in the dark.
  ctx.fillStyle = 'rgba(255,201,77,0.35)';
  for (let i = 0; i < 70; i++) {
    const x = cellHash(i, 7, 3) * VIEW_W;
    const y = (cellHash(i, 13, 5) * VIEW_H + now * (4 + cellHash(i, 1, 9) * 8)) % VIEW_H;
    ctx.globalAlpha = 0.12 + cellHash(i, 3, 1) * 0.3;
    ctx.beginPath();
    ctx.arc(x, y, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHeader(ctx, run, screen) {
  ctx.fillStyle = 'rgba(10,14,36,0.92)';
  ctx.fillRect(0, 0, VIEW_W, HEADER_H);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(0, HEADER_H - 3, VIEW_W, 3);
  // Thread spool logo: gold circle with wound thread.
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(38, 34, 17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(24, 34 + i * 6);
    ctx.quadraticCurveTo(38, 34 + i * 6 + 7, 52, 34 + i * 6);
    ctx.stroke();
  }
  text(ctx, 'THREADBARE', 66, 38, 30, PALETTE.goldHot);
  text(ctx, 'MAP THE DARK · BEAT THE CLOCK', 68, 58, 12, PALETTE.muted);
  if (!run) return;
  const level = run.maze.level;
  text(ctx, `LEVEL ${level.n} / 5`, 330, 30, 15, PALETTE.muted);
  text(ctx, level.name.toUpperCase(), 330, 56, 21, PALETTE.text);
  // The counted run: timer and moves, huge, always on screen.
  text(ctx, 'TIME', 610, 24, 12, PALETTE.muted, 'center');
  text(ctx, formatTime(run.seconds), 610, 58, 38, run.finished ? PALETTE.exit : PALETTE.goldHot, 'center', true, true);
  text(ctx, 'MOVES', 760, 24, 12, PALETTE.muted, 'center');
  text(ctx, String(run.moves), 760, 58, 38, PALETTE.text, 'center', true, true);
  text(ctx, `par ${run.maze.parMoves}`, 760, 66, 0.1, PALETTE.ink, 'center');
  text(ctx, 'SCORE', 890, 24, 12, PALETTE.muted, 'center');
  text(ctx, liveScore(run).toLocaleString('en-US'), 890, 58, 34, PALETTE.relic, 'center', true, true);
  if (screen === 'pause') text(ctx, 'PAUSED', 1130, 46, 26, PALETTE.keyRed, 'center');
}

function drawMazeFloorAndWalls(ctx, run, geo, now) {
  const { maze } = run;
  const { cell, ox, oy } = geo;
  // Stone slab under the whole labyrinth.
  ctx.fillStyle = '#0a0e24';
  roundRect(ctx, ox - 8, oy - 8, cell * maze.w + 16, cell * maze.h + 16, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  for (let cy = 0; cy < maze.h; cy++) {
    for (let cx = 0; cx < maze.w; cx++) {
      const idx = cy * maze.w + cx;
      const seen = run.explored.has(idx);
      const alt = (cx + cy) % 2 === 0;
      ctx.fillStyle = seen
        ? (alt ? PALETTE.floorSeen : PALETTE.floorSeenAlt)
        : (alt ? PALETTE.floorDark : PALETTE.floorDarkAlt);
      ctx.fillRect(ox + cx * cell, oy + cy * cell, Math.ceil(cell), Math.ceil(cell));
      // Flagstone cracks on charted floor.
      if (seen && cellHash(cx, cy, 11) > 0.55) {
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 1;
        const px = ox + cx * cell;
        const py = oy + cy * cell;
        ctx.beginPath();
        ctx.moveTo(px + cell * cellHash(cx, cy, 12), py + cell * 0.2);
        ctx.lineTo(px + cell * cellHash(cx, cy, 13), py + cell * 0.8);
        ctx.stroke();
      }
    }
  }

  // Start marker, tucked inside the first cell so it never clips.
  const start = cellXY(maze, maze.start);
  text(ctx, 'START', ox + start.x * cell + 5, oy + (start.y + 0.34) * cell,
    Math.max(9, cell * 0.32), 'rgba(242,244,255,0.85)', 'left');

  drawFeatures(ctx, run, geo, now);
  drawThread(ctx, run, geo);

  // Walls as raised stone: dark face, lit top edge, brick joints.
  const wallW = Math.max(3, cell * 0.22);
  const segments = [];
  for (let cy = 0; cy < maze.h; cy++) {
    for (let cx = 0; cx < maze.w; cx++) {
      const walls = maze.walls[cy * maze.w + cx];
      const px = ox + cx * cell;
      const py = oy + cy * cell;
      if (walls & 1) segments.push([px, py, px + cell, py]);
      if (walls & 8) segments.push([px, py, px, py + cell]);
      if (cy === maze.h - 1 && (walls & 4)) segments.push([px, py + cell, px + cell, py + cell]);
      if (cx === maze.w - 1 && (walls & 2)) segments.push([px + cell, py, px + cell, py + cell]);
    }
  }
  ctx.lineCap = 'square';
  ctx.strokeStyle = PALETTE.wallShade;
  ctx.lineWidth = wallW + 3;
  ctx.beginPath();
  for (const s of segments) { ctx.moveTo(s[0], s[1] + 2); ctx.lineTo(s[2], s[3] + 2); }
  ctx.stroke();
  ctx.strokeStyle = PALETTE.wallFace;
  ctx.lineWidth = wallW;
  ctx.beginPath();
  for (const s of segments) { ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); }
  ctx.stroke();
  ctx.strokeStyle = PALETTE.wallTop;
  ctx.lineWidth = Math.max(1.4, wallW * 0.38);
  ctx.beginPath();
  for (const s of segments) { ctx.moveTo(s[0], s[1] - wallW * 0.28); ctx.lineTo(s[2], s[3] - wallW * 0.28); }
  ctx.stroke();

  // Exit gate above the walls: the way out is never buried in stone.
  drawExitGate(ctx, run, geo, now);
  drawPlayer(ctx, run, geo, now);
  if (maze.level.fog > 0) drawFog(ctx, run, geo);
}

function drawFeatures(ctx, run, geo, now) {
  const { maze } = run;
  const { cell, ox, oy } = geo;
  const centre = (idx) => {
    const p = cellXY(maze, idx);
    return { x: ox + (p.x + 0.5) * cell, y: oy + (p.y + 0.5) * cell };
  };
  // Spikes: orange thorn triangles.
  for (const idx of maze.spikes) {
    if (!run.explored.has(idx)) continue;
    const c = centre(idx);
    ctx.fillStyle = 'rgba(255,120,71,0.18)';
    ctx.fillRect(c.x - cell / 2, c.y - cell / 2, cell, cell);
    ctx.fillStyle = PALETTE.spike;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(c.x + i * cell * 0.26 - cell * 0.11, c.y + cell * 0.3);
      ctx.lineTo(c.x + i * cell * 0.26, c.y - cell * 0.32);
      ctx.lineTo(c.x + i * cell * 0.26 + cell * 0.11, c.y + cell * 0.3);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Portals: spinning cyan rings.
  for (const idx of maze.portals.keys()) {
    if (!run.explored.has(idx)) continue;
    const c = centre(idx);
    ctx.strokeStyle = PALETTE.portal;
    ctx.lineWidth = Math.max(2, cell * 0.1);
    for (let k = 0; k < 3; k++) {
      const a0 = now * 2.4 + (k * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(c.x, c.y, cell * 0.34, a0, a0 + 1.5);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(77,232,255,0.25)';
    ctx.beginPath();
    ctx.arc(c.x, c.y, cell * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Relics: violet gems that bob and sparkle.
  for (const idx of maze.relics) {
    if (run.relicsGot.has(idx) || !run.explored.has(idx)) continue;
    const c = centre(idx);
    const bob = Math.sin(now * 3 + idx) * cell * 0.05;
    const r = cell * 0.3;
    ctx.fillStyle = 'rgba(199,146,255,0.3)';
    ctx.beginPath();
    ctx.arc(c.x, c.y + bob, r * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.relic;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - r + bob);
    ctx.lineTo(c.x + r * 0.75, c.y + bob);
    ctx.lineTo(c.x, c.y + r + bob);
    ctx.lineTo(c.x - r * 0.75, c.y + bob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(c.x - r * 0.2, c.y - r * 0.25 + bob, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  // Locked gate: crimson bars with a keyhole plate.
  if (maze.door >= 0 && !run.doorOpen) {
    const c = centre(maze.door);
    ctx.fillStyle = '#4a1020';
    ctx.fillRect(c.x - cell / 2, c.y - cell / 2, cell, cell);
    ctx.fillStyle = PALETTE.keyRed;
    for (let i = -1; i <= 1; i++) {
      ctx.fillRect(c.x + i * cell * 0.3 - cell * 0.06, c.y - cell * 0.46, cell * 0.12, cell * 0.92);
    }
    ctx.fillStyle = '#ffd7de';
    ctx.beginPath();
    ctx.arc(c.x, c.y - cell * 0.08, cell * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(c.x - cell * 0.045, c.y - cell * 0.08, cell * 0.09, cell * 0.26);
    if (cell >= 18) {
      const size = Math.max(11, cell * 0.4);
      ctx.font = `bold ${size}px ${FONT}`;
      const tw = ctx.measureText('LOCKED').width;
      ctx.fillStyle = 'rgba(40,6,16,0.92)';
      roundRect(ctx, c.x - tw / 2 - 6, c.y - cell * 0.62 - size, tw + 12, size + 8, 5);
      ctx.fill();
      text(ctx, 'LOCKED', c.x, c.y - cell * 0.62, size, PALETTE.keyRed, 'center');
    }
  } else if (maze.door >= 0 && run.doorOpen) {
    const c = centre(maze.door);
    ctx.strokeStyle = 'rgba(255,93,115,0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(c.x - cell * 0.42, c.y - cell * 0.42, cell * 0.84, cell * 0.84);
  }
  // Crimson key, big and unmissable.
  if (maze.key >= 0 && !run.hasKey) {
    const c = centre(maze.key);
    const bob = Math.sin(now * 3.4) * cell * 0.06;
    ctx.fillStyle = 'rgba(255,93,115,0.35)';
    ctx.beginPath();
    ctx.arc(c.x, c.y + bob, cell * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.keyRed;
    ctx.lineWidth = Math.max(2.4, cell * 0.13);
    ctx.beginPath();
    ctx.arc(c.x - cell * 0.16, c.y + bob, cell * 0.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(c.x - cell * 0.02, c.y + bob);
    ctx.lineTo(c.x + cell * 0.4, c.y + bob);
    ctx.moveTo(c.x + cell * 0.28, c.y + bob);
    ctx.lineTo(c.x + cell * 0.28, c.y + cell * 0.2 + bob);
    ctx.moveTo(c.x + cell * 0.4, c.y + bob);
    ctx.lineTo(c.x + cell * 0.4, c.y + cell * 0.26 + bob);
    ctx.stroke();
    if (cell >= 20) text(ctx, 'KEY', c.x, c.y - cell * 0.62, Math.max(10, cell * 0.36), PALETTE.keyRed, 'center');
  }
}

function drawThread(ctx, run, geo) {
  if (run.thread.length < 2) return;
  const { cell, ox, oy } = geo;
  const pts = run.thread.map((idx) => {
    const p = cellXY(run.maze, idx);
    return { x: ox + (p.x + 0.5) * cell, y: oy + (p.y + 0.5) * cell, cx: p.x, cy: p.y };
  });
  const pos = drawPosition(run);
  pts[pts.length - 1] = {
    x: ox + (pos.x + 0.5) * cell, y: oy + (pos.y + 0.5) * cell,
    cx: pts[pts.length - 1].cx, cy: pts[pts.length - 1].cy,
  };
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Glow pass, body pass, hot core pass. The line breaks across a portal
  // fold — the thread passes through the ring, not across the stone.
  for (const [width, color] of [
    [Math.max(5, cell * 0.34), 'rgba(255,181,46,0.28)'],
    [Math.max(3, cell * 0.2), PALETTE.thread],
    [Math.max(1.4, cell * 0.09), PALETTE.goldHot],
  ]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    pts.forEach((p, i) => {
      const prev = pts[i - 1];
      const adjacent = prev && Math.abs(p.cx - prev.cx) + Math.abs(p.cy - prev.cy) <= 1;
      if (i === 0 || !adjacent) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  }
  // Spool anchor at the start of the thread.
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(pts[0].x, pts[0].y, Math.max(3, cell * 0.18), 0, Math.PI * 2);
  ctx.fill();
}

function drawExitGate(ctx, run, geo, now) {
  const { maze } = run;
  const { cell, ox, oy } = geo;
  const ex = cellXY(maze, maze.exit);
  const cx = ox + (ex.x + 0.5) * cell;
  const cy = oy + (ex.y + 0.5) * cell;
  // Vertical beacon of light so the way out reads at thumbnail size.
  const beam = ctx.createLinearGradient(0, MAZE_Y, 0, cy);
  beam.addColorStop(0, 'rgba(61,255,154,0)');
  beam.addColorStop(1, 'rgba(61,255,154,0.4)');
  ctx.fillStyle = beam;
  const beamW = cell * (0.9 + Math.sin(now * 3) * 0.12);
  ctx.fillRect(cx - beamW / 2, MAZE_Y, beamW, Math.max(0, cy - MAZE_Y));
  // Glowing arch gate.
  ctx.fillStyle = 'rgba(61,255,154,0.3)';
  ctx.beginPath();
  ctx.arc(cx, cy, cell * 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.exitDeep;
  roundRect(ctx, cx - cell * 0.42, cy - cell * 0.48, cell * 0.84, cell * 0.96, cell * 0.3);
  ctx.fill();
  ctx.strokeStyle = PALETTE.exit;
  ctx.lineWidth = Math.max(2.4, cell * 0.12);
  ctx.stroke();
  ctx.fillStyle = 'rgba(61,255,154,0.75)';
  roundRect(ctx, cx - cell * 0.26, cy - cell * 0.34, cell * 0.52, cell * 0.82, cell * 0.2);
  ctx.fill();
  // EXIT label with a dark plate, clamped inside the maze, always legible.
  const label = 'EXIT ▸';
  const labelSize = Math.max(15, cell * 0.62);
  ctx.font = `bold ${labelSize}px ${FONT}`;
  const tw = ctx.measureText(label).width;
  const plateW = tw + 16;
  const plateH = Math.max(24, cell * 0.84);
  const plateX = Math.min(cx - plateW - cell * 0.62, MAZE_X + MAZE_W - plateW - 4);
  const plateY = Math.max(MAZE_Y + 4, cy - plateH / 2);
  ctx.fillStyle = 'rgba(4,40,24,0.94)';
  roundRect(ctx, plateX, plateY, plateW, plateH, 7);
  ctx.fill();
  ctx.strokeStyle = PALETTE.exit;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, label, plateX + 8, plateY + plateH / 2 + labelSize * 0.36, labelSize, PALETTE.exit);
}

function drawPlayer(ctx, run, geo, now) {
  const { cell, ox, oy } = geo;
  const pos = drawPosition(run);
  const cx = ox + (pos.x + 0.5) * cell;
  const cy = oy + (pos.y + 0.5) * cell;
  const r = cell * 0.36;
  // Lantern glow.
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 1.25);
  glow.addColorStop(0, 'rgba(255,220,130,0.38)');
  glow.addColorStop(1, 'rgba(255,220,130,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, cell * 1.25, 0, Math.PI * 2);
  ctx.fill();
  // Cloaked explorer: gold hood, dark face, lantern in the facing hand.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.95, r * 0.8, r * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8a33d';
  ctx.beginPath();
  ctx.moveTo(cx - r, cy + r);
  ctx.quadraticCurveTo(cx - r * 0.9, cy - r * 0.7, cx, cy - r * 1.05);
  ctx.quadraticCurveTo(cx + r * 0.9, cy - r * 0.7, cx + r, cy + r);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2a1c10';
  ctx.beginPath();
  ctx.arc(cx + run.facing.dx * r * 0.22, cy - r * 0.32 + run.facing.dy * r * 0.14, r * 0.52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  const eyeOff = r * 0.2;
  ctx.beginPath();
  ctx.arc(cx + run.facing.dx * r * 0.22 - eyeOff, cy - r * 0.36 + run.facing.dy * r * 0.14, r * 0.1, 0, Math.PI * 2);
  ctx.arc(cx + run.facing.dx * r * 0.22 + eyeOff, cy - r * 0.36 + run.facing.dy * r * 0.14, r * 0.1, 0, Math.PI * 2);
  ctx.fill();
  // Lantern.
  const lx = cx + run.facing.dx * r * 1.25 + (run.facing.dy !== 0 ? r * 0.8 : 0);
  const ly = cy + run.facing.dy * r * 0.7 + Math.sin(now * 5) * 1.5;
  ctx.fillStyle = PALETTE.goldHot;
  roundRect(ctx, lx - r * 0.22, ly - r * 0.3, r * 0.44, r * 0.6, 3);
  ctx.fill();
  ctx.strokeStyle = '#8a5a16';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawFog(ctx, run, geo) {
  const { cell, ox, oy } = geo;
  const pos = drawPosition(run);
  const cx = ox + (pos.x + 0.5) * cell;
  const cy = oy + (pos.y + 0.5) * cell;
  const radius = run.maze.level.fog * cell;
  const fog = ctx.createRadialGradient(cx, cy, radius * 0.42, cx, cy, radius);
  fog.addColorStop(0, 'rgba(5,7,18,0)');
  fog.addColorStop(0.78, 'rgba(5,7,18,0.5)');
  fog.addColorStop(1, 'rgba(5,7,18,0.84)');
  ctx.save();
  ctx.beginPath();
  ctx.rect(MAZE_X - 6, MAZE_Y - 6, MAZE_W + 12, MAZE_H + 12);
  ctx.clip();
  ctx.fillStyle = fog;
  ctx.fillRect(MAZE_X - 6, MAZE_Y - 6, MAZE_W + 12, MAZE_H + 12);
  ctx.restore();
  text(ctx, 'FOG — trust the thread', MAZE_X + 8, MAZE_Y + 24, 15, 'rgba(199,146,255,0.95)');
}

function drawSidePanel(ctx, run, now, bigMap) {
  const x = VIEW_W - PANEL_W + 6;
  const w = PANEL_W - 24;
  ctx.fillStyle = 'rgba(18,24,50,0.94)';
  roundRect(ctx, x - 8, MAZE_Y - 8, w + 16, MAZE_H + 16, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  text(ctx, 'THE FILLING MAP', x, MAZE_Y + 22, 16, PALETTE.goldHot);
  text(ctx, `${run.maze.w} × ${run.maze.h} cells · seed ${run.maze.level.seed}`,
    x + w, MAZE_Y + 22, 13, PALETTE.muted, 'right');
  const mapH = bigMap ? 430 : 300;
  drawMinimap(ctx, run, x, MAZE_Y + 32, w, mapH, now);
  drawExploredMeter(ctx, run, x, MAZE_Y + 32 + mapH + 34, w);

  let y = MAZE_Y + 32 + mapH + 92;
  const row = (label, value, color) => {
    text(ctx, label, x, y, 15, PALETTE.muted);
    text(ctx, value, x + w, y, 19, color, 'right', true, true);
    y += 30;
  };
  row('Relics', `${run.relicsGot.size} / ${run.maze.relics.length} ◆`, PALETTE.relic);
  if (run.maze.door >= 0) {
    row('Crimson key', run.doorOpen ? 'GATE OPEN' : run.hasKey ? 'HELD ✓' : 'NOT FOUND',
      run.doorOpen || run.hasKey ? PALETTE.exit : PALETTE.keyRed);
  }
  row('Par', `${formatClock(run.maze.parSeconds)} · ${run.maze.parMoves} mv`, PALETTE.text);
  row('Best time', run.best > 0 ? formatClock(run.best) : '--:--', PALETTE.goldHot);
  if (run.maze.spikes.size) row('Spike hits', String(run.spikeHits), PALETTE.spike);
  if (run.maze.portals.size) row('Portal folds', String(run.portalUses), PALETTE.portal);

  // Legend + controls pinned to the panel foot.
  const footY = VIEW_H - 118;
  ctx.fillStyle = 'rgba(10,14,36,0.9)';
  roundRect(ctx, x, footY - 14, w, 102, 10);
  ctx.fill();
  text(ctx, 'WASD / arrows — walk      Shift — sprint', x + 12, footY + 12, 14, PALETTE.text, 'left', false);
  text(ctx, 'Click a mapped cell — pathfind there', x + 12, footY + 36, 14, PALETTE.text, 'left', false);
  text(ctx, 'R restart · P pause · M big map · Esc menu', x + 12, footY + 60, 14, PALETTE.text, 'left', false);
  text(ctx, 'Gold thread = your way home. Green = EXIT.', x + 12, footY + 84, 14, PALETTE.gold, 'left', false);
}

function drawMessage(ctx, run) {
  if (run.messageT <= 0 || !run.message) return;
  ctx.font = `bold 24px ${FONT}`;
  const tw = ctx.measureText(run.message).width;
  const x = (MAZE_X + MAZE_W / 2) - tw / 2 - 18;
  ctx.globalAlpha = Math.min(1, run.messageT);
  ctx.fillStyle = 'rgba(7,10,22,0.92)';
  roundRect(ctx, x, MAZE_Y + 12, tw + 36, 42, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, run.message, MAZE_X + MAZE_W / 2, MAZE_Y + 41, 24, PALETTE.goldHot, 'center');
  ctx.globalAlpha = 1;
}

export function drawPlay(ctx, run, screen, now, bigMap) {
  drawBackdrop(ctx, now);
  const geo = mazeGeometry(run.maze);
  drawMazeFloorAndWalls(ctx, run, geo, now);
  drawSidePanel(ctx, run, now, bigMap);
  drawHeader(ctx, run, screen);
  drawMessage(ctx, run);
  if (run.flash > 0) {
    ctx.globalAlpha = Math.min(0.28, run.flash * 0.6);
    ctx.fillStyle = run.flashColor;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.globalAlpha = 1;
  }
  if (screen === 'pause') {
    ctx.fillStyle = 'rgba(5,7,18,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text(ctx, 'PAUSED', VIEW_W / 2, 360, 72, PALETTE.goldHot, 'center');
    text(ctx, 'The thread waits. Press P to keep walking.', VIEW_W / 2, 410, 24, PALETTE.text, 'center', false);
    text(ctx, `Time ${formatTime(run.seconds)} · Moves ${run.moves} · Map ${Math.floor(exploredPct(run))}%`,
      VIEW_W / 2, 452, 24, PALETTE.muted, 'center', true, true);
  }
}

// ---- Menu / level select -------------------------------------------------
export function levelCardRects() {
  const rects = [];
  const cardW = 228;
  const gap = 18;
  const total = cardW * 5 + gap * 4;
  const x0 = (VIEW_W - total) / 2;
  for (let i = 0; i < 5; i++) {
    rects.push({ x: x0 + i * (cardW + gap), y: 330, w: cardW, h: 300 });
  }
  return rects;
}

export function drawMenu(ctx, records, now, hover) {
  drawBackdrop(ctx, now);
  drawHeader(ctx, null, 'menu');
  text(ctx, 'Five labyrinths. One golden thread.', VIEW_W / 2, 150, 40, PALETTE.text, 'center');
  text(ctx, 'Walk the dark, chart the filling map, grab the key and relics, and beat par to the green gate.',
    VIEW_W / 2, 188, 20, PALETTE.muted, 'center', false);
  // Feature strip: the whole game in one line of badges.
  const badges = ['SEEDED MAZES', 'GOLDEN THREAD', 'FILLING MAP %', 'KEY + GATE', 'PORTALS', 'SPIKES', 'FOG', 'TIMED + COUNTED'];
  ctx.font = `bold 14px ${FONT}`;
  const widths = badges.map((b) => ctx.measureText(b).width + 26);
  let bx = (VIEW_W - widths.reduce((a, b) => a + b, 0) - (badges.length - 1) * 10) / 2;
  badges.forEach((badge, i) => {
    ctx.fillStyle = 'rgba(18,24,50,0.95)';
    roundRect(ctx, bx, 216, widths[i], 34, 17);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, badge, bx + widths[i] / 2, 239, 14, PALETTE.goldHot, 'center');
    bx += widths[i] + 10;
  });
  text(ctx, 'CHOOSE YOUR LABYRINTH — click a card or press 1–5', VIEW_W / 2, 300, 17, PALETTE.muted, 'center');

  const rects = levelCardRects();
  LEVELS.forEach((level, i) => {
    const r = rects[i];
    const rec = records[i] || {};
    ctx.fillStyle = hover === i ? '#1d2757' : 'rgba(18,24,50,0.96)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 16);
    ctx.fill();
    ctx.strokeStyle = hover === i ? PALETTE.gold : PALETTE.panelEdge;
    ctx.lineWidth = hover === i ? 3 : 2;
    ctx.stroke();
    text(ctx, `LEVEL ${level.n}`, r.x + r.w / 2, r.y + 40, 16, PALETTE.muted, 'center');
    text(ctx, level.name, r.x + r.w / 2, r.y + 74, 24, PALETTE.goldHot, 'center');
    // Mini maze glyph: deterministic squiggle per level.
    ctx.strokeStyle = PALETTE.wallTop;
    ctx.lineWidth = 3;
    const gx = r.x + 34;
    const gy = r.y + 96;
    const gw = r.w - 68;
    const gh = 74;
    ctx.strokeRect(gx, gy, gw, gh);
    ctx.beginPath();
    for (let k = 0; k < 7; k++) {
      const yy = gy + 10 + k * 9;
      const inset = cellHash(level.n, k, 21) * 46;
      ctx.moveTo(gx + 8 + inset, yy);
      ctx.lineTo(gx + gw - 8 - cellHash(level.n, k, 22) * 46, yy);
    }
    ctx.stroke();
    ctx.strokeStyle = PALETTE.thread;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(gx + 10, gy + gh - 8);
    ctx.lineTo(gx + gw * 0.4, gy + gh - 8);
    ctx.lineTo(gx + gw * 0.4, gy + gh * 0.45);
    ctx.lineTo(gx + gw - 12, gy + gh * 0.45);
    ctx.lineTo(gx + gw - 12, gy + 10);
    ctx.stroke();
    ctx.fillStyle = PALETTE.exit;
    ctx.beginPath();
    ctx.arc(gx + gw - 12, gy + 10, 6, 0, Math.PI * 2);
    ctx.fill();

    text(ctx, `${level.w} × ${level.h} maze`, r.x + r.w / 2, r.y + 204, 19, PALETTE.text, 'center', true, true);
    const tricks = [
      level.keys ? 'key+gate' : 'open gate',
      level.portals ? 'portals' : null,
      level.spikes ? 'spikes' : null,
      level.fog ? 'FOG' : null,
      `${level.relics}◆`,
    ].filter(Boolean).join(' · ');
    text(ctx, tricks, r.x + r.w / 2, r.y + 230, 15, PALETTE.muted, 'center', false);
    // Stars earned + best time.
    for (let s = 0; s < 3; s++) {
      drawStar(ctx, r.x + r.w / 2 - 34 + s * 34, r.y + 258, 13,
        s < (rec.stars || 0) ? PALETTE.gold : '#39406e');
    }
    text(ctx, rec.best ? `best ${formatClock(rec.best)}` : 'not yet escaped',
      r.x + r.w / 2, r.y + 288, 15, rec.best ? PALETTE.exit : PALETTE.faint, 'center', false);
  });
  text(ctx, 'WASD / arrows walk · Shift sprints · click a mapped cell to pathfind · R restart · P pause',
    VIEW_W / 2, 692, 19, PALETTE.text, 'center', false);
  text(ctx, 'Every maze is seeded and solvable. The map fills as you go — the thread always leads home.',
    VIEW_W / 2, 726, 17, PALETTE.muted, 'center', false);
}

export function drawStar(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

// ---- Win screen ----------------------------------------------------------
export function winButtonRects() {
  return [
    { id: 'next', x: VIEW_W / 2 - 330, y: 648, w: 200, h: 56, label: 'NEXT LEVEL ▸' },
    { id: 'replay', x: VIEW_W / 2 - 100, y: 648, w: 200, h: 56, label: 'REPLAY' },
    { id: 'menu', x: VIEW_W / 2 + 130, y: 648, w: 200, h: 56, label: 'ALL LEVELS' },
  ];
}

export function drawWin(ctx, run, now) {
  drawPlay(ctx, run, 'win', now, false);
  ctx.fillStyle = 'rgba(5,7,18,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const level = run.maze.level;
  const stars = starRating(run.seconds, run.maze.parSeconds, run.moves,
    run.maze.parMoves, run.relicsGot.size, run.maze.relics.length);
  const pw = 760;
  const px = (VIEW_W - pw) / 2;
  const py = 96;
  ctx.fillStyle = 'rgba(18,24,50,0.98)';
  roundRect(ctx, px, py, pw, 530, 20);
  ctx.fill();
  ctx.strokeStyle = PALETTE.exit;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, 'ESCAPED!', VIEW_W / 2, py + 74, 64, PALETTE.exit, 'center');
  text(ctx, `Level ${level.n} — ${level.name} · ${level.w} × ${level.h} maze · seed ${level.seed}`,
    VIEW_W / 2, py + 108, 19, PALETTE.muted, 'center', false);
  for (let s = 0; s < 3; s++) {
    const pop = 1 + Math.max(0, Math.sin(now * 3 + s)) * 0.08;
    drawStar(ctx, VIEW_W / 2 - 74 + s * 74, py + 162, 34 * pop,
      s < stars ? PALETTE.gold : '#39406e');
  }
  text(ctx, stars === 3 ? 'THREADMASTER — under par with the hoard' :
    stars === 2 ? 'Swift and sure — near par' : 'Out of the dark. Now beat par.',
  VIEW_W / 2, py + 222, 20, PALETTE.goldHot, 'center', false);

  const stats = [
    ['TIME', formatTime(run.seconds), `par ${formatClock(run.maze.parSeconds)}`],
    ['MOVES', String(run.moves), `par ${run.maze.parMoves}`],
    ['MAP EXPLORED', `${Math.floor(exploredPct(run))}%`, `${run.explored.size} / ${run.maze.w * run.maze.h} cells`],
    ['RELICS', `${run.relicsGot.size} / ${run.maze.relics.length}`, `+${run.relicsGot.size * 350} pts`],
    ['SCORE', liveScore(run).toLocaleString('en-US'),
      run.best > 0 && run.seconds <= run.best ? 'NEW BEST TIME!' : `best ${formatClock(run.best)}`],
  ];
  let y = py + 268;
  for (const [label, value, note] of stats) {
    text(ctx, label, px + 70, y, 19, PALETTE.muted);
    text(ctx, value, px + pw - 250, y, 32, PALETTE.text, 'right', true, true);
    text(ctx, note, px + pw - 60, y, 17, PALETTE.gold, 'right', false);
    ctx.strokeStyle = 'rgba(44,55,104,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 60, y + 14);
    ctx.lineTo(px + pw - 60, y + 14);
    ctx.stroke();
    y += 52;
  }
  for (const btn of winButtonRects()) {
    const primary = btn.id === 'next' && level.n < 5;
    ctx.fillStyle = primary ? PALETTE.exitDeep : '#1d2757';
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 12);
    ctx.fill();
    ctx.strokeStyle = primary ? PALETTE.exit : PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, btn.id === 'next' && level.n >= 5 ? 'FINISH ▸' : btn.label,
      btn.x + btn.w / 2, btn.y + 37, 20, primary ? PALETTE.exit : PALETTE.text, 'center');
  }
  text(ctx, 'Enter = next · R = replay · Esc = all levels', VIEW_W / 2, 742, 16, PALETTE.muted, 'center', false);
}
