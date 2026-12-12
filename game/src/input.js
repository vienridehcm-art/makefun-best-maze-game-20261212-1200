// Keyboard and mouse: WASD/arrows walk, clicking a corridor pathfinds there,
// clicking an adjacent wall spends a pickaxe charge on it, and every button on
// every screen is clickable. Held keys keep walking via the move queue.

import { state, startRun, tryStep, usePickaxe, breakWallAt, useCompass, pathTo, nextRun, say } from './world.js';
import { buttons, boardGeometry } from './render.js';
import { sfx, setMuted, isMuted } from './sounds.js';

const KEY_DIRS = {
  ArrowUp: 0, KeyW: 0,
  ArrowRight: 1, KeyD: 1,
  ArrowDown: 2, KeyS: 2,
  ArrowLeft: 3, KeyA: 3,
};
const held = new Set();
let heldTimer = null;

export function doAction(action) {
  sfx.click();
  if (action.startsWith('mode:')) {
    const mode = action.slice(5);
    if (mode === 'campaign') { state.atlasBuffer = ''; state.screen = 'levels'; }
    else if (mode === 'trial') startRun('trial', Math.floor(Math.random() * 36));
    else startRun(mode);
    return;
  }
  if (action.startsWith('level:')) { startRun('campaign', Number(action.slice(6))); return; }
  switch (action) {
    case 'levels': state.atlasBuffer = ''; state.screen = 'levels'; break;
    case 'title': state.screen = 'title'; break;
    case 'help': state.helpFrom = state.screen; state.screen = 'help'; break;
    case 'back': state.screen = state.helpFrom === 'help' ? 'title' : state.helpFrom; break;
    case 'resume': state.screen = 'playing'; break;
    case 'restart': startRun(state.mode, state.levelIndex, state.depth); break;
    case 'next':
      if (state.screen === 'lose') startRun(state.mode, state.levelIndex, state.depth);
      else nextRun();
      break;
    default: break;
  }
}

export function handleKeyDown(event) {
  const code = event.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) event.preventDefault();
  if (code === 'KeyM') {
    setMuted(!isMuted());
    say(isMuted() ? 'Sound off.' : 'Sound on.');
    return;
  }
  if (state.screen === 'title') {
    if (code === 'Digit1') doAction('mode:campaign');
    else if (code === 'Digit2') doAction('mode:endless');
    else if (code === 'Digit3') doAction('mode:trial');
    else if (code === 'Digit4') doAction('mode:daily');
    else if (code === 'KeyL') doAction('levels');
    else if (code === 'KeyH') doAction('help');
    else if (code === 'Enter' || code === 'Space') doAction('mode:campaign');
    return;
  }
  if (state.screen === 'levels') {
    // Type a maze number (1-36) and press Enter, or click a maze.
    const digit = /^(?:Digit|Numpad)([0-9])$/.exec(code);
    if (digit) {
      const next = state.atlasBuffer + digit[1];
      state.atlasBuffer = Number(next) >= 1 && Number(next) <= 36 ? next : digit[1];
      sfx.click();
    } else if (code === 'Backspace') {
      state.atlasBuffer = state.atlasBuffer.slice(0, -1);
    } else if (code === 'Enter' || code === 'Space') {
      const n = Number(state.atlasBuffer);
      if (n >= 1 && n <= 36) doAction('level:' + (n - 1));
    } else if (code === 'Escape') {
      if (state.atlasBuffer) state.atlasBuffer = '';
      else doAction('title');
    }
    return;
  }
  if (state.screen === 'help') {
    if (code === 'Escape' || code === 'Enter') doAction('back');
    return;
  }
  if (state.screen === 'win' || state.screen === 'lose') {
    if (code === 'Enter' || code === 'Space') doAction('next');
    else if (code === 'KeyR') doAction('restart');
    else if (code === 'KeyL') doAction('levels');
    else if (code === 'Escape') doAction('title');
    return;
  }
  if (state.screen === 'paused') {
    if (code === 'KeyP' || code === 'Escape' || code === 'Enter') doAction('resume');
    else if (code === 'KeyR') doAction('restart');
    else if (code === 'KeyH') doAction('help');
    else if (code === 'KeyL') doAction('levels');
    return;
  }
  // Playing.
  if (code in KEY_DIRS) {
    const dir = KEY_DIRS[code];
    state.clickPath = [];
    if (!event.repeat) {
      if (state.anim || state.moveQueue.length) state.moveQueue.push(dir);
      else tryStep(dir);
    }
    held.add(dir);
    if (!heldTimer) {
      heldTimer = setInterval(() => {
        if (state.screen !== 'playing') return;
        const dirNow = [...held].pop();
        if (dirNow !== undefined && !state.anim && !state.moveQueue.length) tryStep(dirNow);
      }, 60);
    }
    return;
  }
  if (code === 'KeyF' || code === 'Space') usePickaxe();
  else if (code === 'KeyQ') useCompass();
  else if (code === 'KeyP' || code === 'Escape') state.screen = 'paused';
  else if (code === 'KeyR') doAction('restart');
  else if (code === 'KeyL') doAction('levels');
  else if (code === 'KeyH') doAction('help');
}

export function handleKeyUp(event) {
  if (event.code in KEY_DIRS) held.delete(KEY_DIRS[event.code]);
}

export function handleClick(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
  const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  for (const button of buttons) {
    if (x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) {
      doAction(button.action);
      return;
    }
  }
  if (state.screen !== 'playing' || !state.maze) return;
  const g = boardGeometry();
  const cellX = Math.floor((x - g.x) / g.cell);
  const cellY = Math.floor((y - g.y) / g.cell);
  const m = state.maze;
  if (cellX < 0 || cellY < 0 || cellX >= m.cols || cellY >= m.rows) return;
  const adjacent = Math.abs(cellX - state.player.x) + Math.abs(cellY - state.player.y) === 1;
  if (adjacent && m.walls[cellY * m.cols + cellX] === 1) {
    state.player.facing = cellX > state.player.x ? 1 : cellX < state.player.x ? 3 : cellY > state.player.y ? 2 : 0;
    breakWallAt(cellX, cellY);
    return;
  }
  const path = pathTo(cellX, cellY);
  if (path && path.length > 1) {
    state.clickPath = path.slice(1);
    say('Walking the thread to your mark…');
  } else {
    say('No open way there — a key, a lever or a pickaxe might change that.');
    sfx.locked();
  }
}

export function installInput(canvas) {
  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);
  canvas.addEventListener('click', (event) => handleClick(canvas, event));
}
