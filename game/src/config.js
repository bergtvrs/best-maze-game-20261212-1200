// THREADBARE — Map the Dark, Beat the Clock.
// A golden-thread maze explorer: five seeded stone labyrinths, a map that
// fills as you walk, keys and locked gates, portals, spikes and fog.
// Canvas 2D written from scratch, no library, no network, no assets —
// every pixel is drawn in code and every maze is generated from its seed.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const HEADER_H = 68;
export const PANEL_W = 330;
export const MAZE_X = 18;
export const MAZE_Y = HEADER_H + 14;
export const MAZE_W = VIEW_W - PANEL_W - MAZE_X - 14;
export const MAZE_H = VIEW_H - MAZE_Y - 16;

export const PALETTE = {
  ink: '#070a16',
  deep: '#0b0f22',
  panel: '#121832',
  panelEdge: '#2c3768',
  wallTop: '#4d5c9e',
  wallFace: '#2b3464',
  wallShade: '#1b2147',
  floorSeen: '#1f4d4d',
  floorSeenAlt: '#265858',
  floorDark: '#141b36',
  floorDarkAlt: '#111830',
  gold: '#ffc94d',
  goldHot: '#ffe9a8',
  thread: '#ffb52e',
  exit: '#3dff9a',
  exitDeep: '#0d5c38',
  keyRed: '#ff5d73',
  relic: '#c792ff',
  spike: '#ff7847',
  portal: '#4de8ff',
  text: '#f2f4ff',
  muted: '#9aa6d8',
  faint: '#5f6ca8',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const FONT_MONO = '"Consolas", "SF Mono", ui-monospace, monospace';

export function formatTime(seconds) {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  const whole = Math.floor(rest);
  const tenth = Math.floor((rest - whole) * 10);
  return `${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenth}`;
}

export function formatClock(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
