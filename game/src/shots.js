// Screenshot setups (?shot=start|play|levels|end): each one starts a real run and
// walks the keeper through the real step rules, so every screenshot is a genuine
// render of the game — cover gameplay with the map filled, the title screen with
// every count, the atlas, and a three-star win. All four share ONE sample
// campaign (57 stars spread over all 6 realms, 17 feats), so the numbers agree
// from shot to shot.

import { state, startRun, tryStep, pathTo, revealAroundPlayer } from './world.js';
import { DIRS, cellKey } from './maze.js';

// Sample campaign: stars in every realm, 57 of 108, 29 mazes cleared.
const SAMPLE_STARS = [
  3, 3, 2, 3, 2, 3, // Emberwood
  3, 2, 2, 1, 2, 0, // Sunken Chapel
  2, 1, 3, 2, 0, 1, // Thornwild
  2, 1, 2, 0, 1, 2, // Clockvault
  1, 2, 0, 2, 3, 0, // Frostcrypt
  1, 0, 2, 1, 0, 2, // Starspire
];

function applySampleCampaign() {
  state.stars = [...SAMPLE_STARS];
  // 17 of 24 feats, including every feat the end-shot win re-earns (half the
  // atlas, map maker, ...), so the count reads 17/24 in every shot.
  state.feats = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 22]);
}

function stepToward(tx, ty) {
  const path = pathTo(tx, ty);
  if (!path || path.length < 2) return false;
  const [nx, ny] = path[1];
  const dir = DIRS.findIndex((d) => d.dx === nx - state.player.x && d.dy === ny - state.player.y);
  if (dir < 0) return false;
  const moved = tryStep(dir);
  state.anim = null;
  state.player.px = state.player.x;
  state.player.py = state.player.y;
  return moved;
}

function walkTo(tx, ty, maxSteps = 500) {
  let steps = 0;
  while ((state.player.x !== tx || state.player.y !== ty) && steps < maxSteps && state.screen === 'playing') {
    if (!stepToward(tx, ty)) break;
    steps += 1;
  }
  return steps;
}

function revealAllBut(cellsToLeave) {
  for (let y = 0; y < state.maze.rows; y++) {
    for (let x = 0; x < state.maze.cols; x++) {
      state.explored.add(cellKey(x, y));
    }
  }
  for (let x = 0; x < cellsToLeave; x++) state.explored.delete(cellKey(x, 0));
  revealAroundPlayer();
  for (let x = 0; x < cellsToLeave; x++) state.explored.delete(cellKey(x, 0));
}

// Plan the honest route to the exit in state space (position, keys held, doors
// opened), modelling portal teleports, so the cover keeper walks a real route —
// fetch key, open door, close on the gate — instead of looping through the rings.
function planRouteToExit() {
  const m = state.maze;
  const ringTwin = new Map();
  for (const portal of m.portals) {
    ringTwin.set(cellKey(portal.ax, portal.ay), [portal.bx, portal.by]);
    ringTwin.set(cellKey(portal.bx, portal.by), [portal.ax, portal.ay]);
  }
  const keyAt = new Map(m.keys.map((k) => [cellKey(k.x, k.y), k.color]));
  const doorAt = new Map(m.doors.map((d, i) => [cellKey(d.x, d.y), i]));
  const start = { x: state.player.x, y: state.player.y, keys: [0, 0, 0], open: 0 };
  const id = (st) => st.x + ',' + st.y + ',' + st.keys.join('') + ',' + st.open;
  const prev = new Map([[id(start), null]]);
  const queue = [start];
  let goal = null;
  while (queue.length && !goal) {
    const st = queue.shift();
    for (let dir = 0; dir < 4; dir++) {
      const nx = st.x + DIRS[dir].dx;
      const ny = st.y + DIRS[dir].dy;
      if (nx < 0 || ny < 0 || nx >= m.cols || ny >= m.rows) continue;
      if (m.walls[ny * m.cols + nx] === 1) continue;
      if (m.turrets.some((t) => t.x === nx && t.y === ny)) continue;
      const keys = [...st.keys];
      let open = st.open;
      const doorIndex = doorAt.get(cellKey(nx, ny));
      if (doorIndex !== undefined && !(open & (1 << doorIndex))) {
        const color = m.doors[doorIndex].color;
        if (!keys[color]) continue;
        keys[color] -= 1;
        open |= 1 << doorIndex;
      }
      const keyColor = keyAt.get(cellKey(nx, ny));
      if (keyColor !== undefined && !m.keys.find((k) => k.x === nx && k.y === ny).taken) keys[keyColor] += 1;
      let px = nx;
      let py = ny;
      const twin = ringTwin.get(cellKey(nx, ny));
      if (twin) { px = twin[0]; py = twin[1]; }
      const next = { x: px, y: py, keys, open };
      if (prev.has(id(next))) continue;
      prev.set(id(next), { from: id(st), dir });
      if (px === m.exit.x && py === m.exit.y) { goal = next; break; }
      queue.push(next);
    }
  }
  if (!goal) return [];
  const dirs = [];
  let cur = id(goal);
  while (prev.get(cur)) {
    dirs.push(prev.get(cur).dir);
    cur = prev.get(cur).from;
  }
  return dirs.reverse();
}

export function setupShot(name) {
  state.fast = true;
  applySampleCampaign();
  if (name === 'start') {
    // Cover: Frostcrypt "Thin Ice", late in the run — key fetched, keeper closing
    // on the golden EXIT, lantern map 99% filled, board bright with almost no fog.
    startRun('campaign', 24);
    state.invuln = 999;
    const route = planRouteToExit();
    for (const dir of route.slice(0, Math.max(0, route.length - 8))) {
      if (state.screen !== 'playing') break;
      tryStep(dir); // stop 8 steps short of the gate: still mid-run
      state.anim = null;
      state.player.px = state.player.x;
      state.player.py = state.player.y;
    }
    state.invuln = 0;
    state.hearts = 3;
    revealAllBut(3); // 342 of 345 cells = 99% mapped
    state.time = Math.round(state.steps * 0.11) + 14;
    state.score += 700;
    state.message = 'The map fills as your lantern goes — the golden gate is marked EXIT.';
    state.messageTimer = 99;
  } else if (name === 'play') {
    // Title screen over a bright Frostcrypt maze: tagline counts (36 mazes, 6
    // realms, 9 tools, 6 foes, 108 stars, 4 modes), the 4 mode buttons, and the
    // 9 tools and 6 foes named in full.
    startRun('campaign', 24);
    revealAllBut(0);
    state.screen = 'title';
  } else if (name === 'levels') {
    // The atlas with the sample campaign's stars in every realm, mid-typing a
    // maze number to show the type-and-Enter shortcut.
    startRun('campaign', 0);
    state.screen = 'levels';
    state.atlasBuffer = '2';
  } else if (name === 'end') {
    // Win Pine Gate with every gem, under par on both steps and time: 3 stars.
    // Pine Gate already holds 3 stars in the sample campaign, so the campaign
    // total stays 57/108 in this shot too.
    startRun('campaign', 1);
    state.invuln = 999;
    const key = state.maze.keys.find((k) => !k.taken);
    if (key) walkTo(key.x, key.y);
    for (let guard = 0; guard < 20; guard++) {
      const gems = state.maze.gems.filter((g) => !g.taken);
      if (!gems.length) break;
      gems.sort((a, b) => (pathTo(a.x, a.y)?.length || 999) - (pathTo(b.x, b.y)?.length || 999));
      if (!walkTo(gems[0].x, gems[0].y)) break;
    }
    state.time = Math.round(state.steps * 0.11) + 5; // the walk so far, plus pauses
    walkTo(state.maze.exit.x, state.maze.exit.y);
    state.invuln = 0;
  }
  state.toastTimer = 0;
  state.toast = '';
  state.fast = false;
  requestAnimationFrame(() => requestAnimationFrame(() => { window.__shotReady = true; }));
}
