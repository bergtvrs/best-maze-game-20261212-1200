// The filling map: a parchment-dark panel where every corridor you chart
// lights up, the golden thread is redrawn in miniature, and the exit gate
// pulses green even before you have seen it — worth finding, always marked.
// The explored percentage is the headline number of the whole game.

import { PALETTE, FONT, FONT_MONO } from './config.js';
import { cellXY } from './maze.js';
import { exploredPct } from './player.js';

export function drawMinimap(ctx, run, x, y, w, h, now) {
  const { maze } = run;
  ctx.fillStyle = '#0a0e24';
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();

  const pad = 10;
  const cell = Math.min((w - pad * 2) / maze.w, (h - pad * 2) / maze.h);
  const ox = x + (w - cell * maze.w) / 2;
  const oy = y + (h - cell * maze.h) / 2;

  // Unexplored stone stays near-black; charted floor glows teal.
  for (let cy = 0; cy < maze.h; cy++) {
    for (let cx = 0; cx < maze.w; cx++) {
      const idx = cy * maze.w + cx;
      if (!run.explored.has(idx)) continue;
      ctx.fillStyle = run.visited.has(idx) ? '#2e7d74' : '#1d4f57';
      ctx.fillRect(ox + cx * cell, oy + cy * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  // Walls of charted cells, so the map reads as corridors, not blobs.
  ctx.strokeStyle = 'rgba(120,140,220,0.55)';
  ctx.lineWidth = Math.max(1, cell * 0.16);
  ctx.beginPath();
  for (let cy = 0; cy < maze.h; cy++) {
    for (let cx = 0; cx < maze.w; cx++) {
      const idx = cy * maze.w + cx;
      if (!run.explored.has(idx)) continue;
      const walls = maze.walls[idx];
      const px = ox + cx * cell;
      const py = oy + cy * cell;
      if (walls & 1) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
      if (walls & 8) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
      if (cy === maze.h - 1 && (walls & 4)) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
      if (cx === maze.w - 1 && (walls & 2)) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    }
  }
  ctx.stroke();

  // Golden thread in miniature.
  if (run.thread.length > 1) {
    ctx.strokeStyle = PALETTE.thread;
    ctx.lineWidth = Math.max(1.4, cell * 0.3);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    run.thread.forEach((idx, i) => {
      const p = cellXY(maze, idx);
      const px = ox + (p.x + 0.5) * cell;
      const py = oy + (p.y + 0.5) * cell;
      const prev = i > 0 ? cellXY(maze, run.thread[i - 1]) : null;
      const adjacent = prev && Math.abs(p.x - prev.x) + Math.abs(p.y - prev.y) <= 1;
      if (i === 0 || !adjacent) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }

  // Key, relics, portals — only once charted.
  const dot = (idx, color, r) => {
    const p = cellXY(maze, idx);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (p.x + 0.5) * cell, oy + (p.y + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const idx of maze.relics) {
    if (run.explored.has(idx) && !run.relicsGot.has(idx)) dot(idx, PALETTE.relic, Math.max(2, cell * 0.28));
  }
  for (const idx of maze.portals.keys()) {
    if (run.explored.has(idx)) dot(idx, PALETTE.portal, Math.max(2, cell * 0.3));
  }
  if (maze.key >= 0 && !run.hasKey && run.explored.has(maze.key)) {
    dot(maze.key, PALETTE.keyRed, Math.max(2.6, cell * 0.36));
  }

  // Exit: always marked, pulsing, labelled — the way out is never a secret.
  const ex = cellXY(maze, maze.exit);
  const exPx = ox + (ex.x + 0.5) * cell;
  const exPy = oy + (ex.y + 0.5) * cell;
  const pulse = 1 + Math.sin(now * 4) * 0.25;
  ctx.fillStyle = PALETTE.exit;
  ctx.beginPath();
  ctx.arc(exPx, exPy, Math.max(3.4, cell * 0.42) * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.exit;
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', exPx - Math.max(6, cell * 0.6), exPy);

  // Player: white-gold beacon with a dark rim.
  const pp = cellXY(maze, run.cell);
  const px = ox + (pp.x + 0.5) * cell;
  const py = oy + (pp.y + 0.5) * cell;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(3.2, cell * 0.4), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

// Headline explored percentage + progress bar, drawn under the minimap.
export function drawExploredMeter(ctx, run, x, y, w) {
  const pct = exploredPct(run);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('MAP EXPLORED', x, y);
  ctx.fillStyle = PALETTE.goldHot;
  ctx.font = `bold 44px ${FONT_MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.floor(pct)}%`, x + w, y + 8);
  ctx.textAlign = 'left';
  // Bar
  const barY = y + 16;
  ctx.fillStyle = '#0a0e24';
  roundRect(ctx, x, barY, w, 14, 7);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#2e7d74');
  grad.addColorStop(1, PALETTE.gold);
  ctx.fillStyle = grad;
  if (pct > 1) {
    roundRect(ctx, x, barY, Math.max(14, (w * pct) / 100), 14, 7);
    ctx.fill();
  }
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  roundRect(ctx, x, barY, w, 14, 7);
  ctx.stroke();
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
