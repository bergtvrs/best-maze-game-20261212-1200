// Keyboard and mouse for THREADBARE.
// WASD / arrows walk cell to cell (hold to keep walking, last direction
// wins), Shift sprints, R restarts, P/Esc pauses, M toggles the big map.
// Clicking a mapped cell pathfinds there; clicking cards and buttons is
// handled by the same pointer stream. One-shot presses queue as actions so
// a tap between frames is never lost.

export const ACTION_PAUSE = 1;
export const ACTION_RESTART = 2;
export const ACTION_BIGMAP = 4;
export const ACTION_CONFIRM = 8;
export const ACTION_MENU = 16;

const KEY_DIRS = {
  ArrowUp: { dx: 0, dy: -1 }, KeyW: { dx: 0, dy: -1 },
  ArrowRight: { dx: 1, dy: 0 }, KeyD: { dx: 1, dy: 0 },
  ArrowDown: { dx: 0, dy: 1 }, KeyS: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 }, KeyA: { dx: -1, dy: 0 },
};

export function createInput(canvas, toLogical) {
  const held = []; // stack of direction codes, most recent last
  let actions = 0;
  let levelPick = 0;
  const clicks = [];
  let pointer = { x: -1, y: -1 };

  window.addEventListener('keydown', (event) => {
    if (KEY_DIRS[event.code]) {
      if (!held.includes(event.code)) held.push(event.code);
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (event.code === 'KeyP') actions |= ACTION_PAUSE;
    else if (event.code === 'Escape') actions |= ACTION_MENU;
    else if (event.code === 'KeyR') actions |= ACTION_RESTART;
    else if (event.code === 'KeyM') actions |= ACTION_BIGMAP;
    else if (event.code === 'Enter' || event.code === 'Space') actions |= ACTION_CONFIRM;
    else if (/^Digit[1-5]$/.test(event.code)) levelPick = Number(event.code.slice(5));
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    const i = held.indexOf(event.code);
    if (i >= 0) held.splice(i, 1);
  });
  window.addEventListener('blur', () => { held.length = 0; });

  canvas.addEventListener('pointermove', (event) => {
    pointer = toLogical(event.clientX, event.clientY);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event.clientX, event.clientY);
    pointer = p;
    clicks.push(p);
  });

  return {
    // Current walk direction from held keys, or null when standing.
    direction() {
      if (!held.length) return null;
      return KEY_DIRS[held[held.length - 1]];
    },
    sprinting() {
      return window.__threadbareShift === true;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeLevelPick() {
      const pick = levelPick;
      levelPick = 0;
      return pick;
    },
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
    pointer() {
      return pointer;
    },
  };
}

// Shift state tracked separately so sprint works with any direction key.
window.addEventListener('keydown', (event) => {
  if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') window.__threadbareShift = true;
});
window.addEventListener('keyup', (event) => {
  if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') window.__threadbareShift = false;
});
window.addEventListener('blur', () => { window.__threadbareShift = false; });
