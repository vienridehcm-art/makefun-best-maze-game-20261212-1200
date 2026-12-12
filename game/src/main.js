// Lantern Atlas entry point: set up the canvas, run the frame loop, and honour the
// ?shot= screenshot setups and the ?selftest=1 handler-driven self-test.

import { VIEW } from './config.js';
import { state, startRun, updateWorld } from './world.js';
import { render } from './render.js';
import { installInput } from './input.js';
import { setupShot } from './shots.js';
import { runSelftest } from './selftest.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.w;
canvas.height = VIEW.h;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

installInput(canvas);

// A real maze glows behind the title screen.
startRun('campaign', 6);
state.screen = 'title';

const params = new URLSearchParams(window.location.search);
if (params.has('shot')) {
  setupShot(params.get('shot'));
} else if (params.has('selftest')) {
  runSelftest(canvas);
}

let last = performance.now();
let lastStatus = '';
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  updateWorld(dt);
  render(ctx);
  if (state.statusLine && state.statusLine !== lastStatus) {
    lastStatus = state.statusLine;
    statusEl.textContent = state.statusLine;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
