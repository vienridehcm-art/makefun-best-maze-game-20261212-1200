// Self-test (?selftest=1): drives the real keyboard and mouse handlers through a
// whole maze to the win screen, then checks the key/door, pickaxe, compass, pause,
// click-to-move, portal and all 4 modes, and verifies all 36 campaign mazes are
// solvable with their advertised feature counts. Prints SELFTEST PASS on success.

import { LEVELS, REALMS, TOOLS, FOES, MODES, FEATS } from './config.js';
import { generateMaze, bfsPath, cellKey, doorComponents } from './maze.js';
import { state, startRun, pathTo, breakWouldBypassDoor } from './world.js';
import { DIRS } from './maze.js';

const failures = [];
function check(name, ok) {
  if (!ok) failures.push(name);
  return ok;
}

function press(code) {
  window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
  window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
}

const DIR_CODES = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];

function waitFor(cond, timeoutMs = 20000) {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const tick = () => {
      if (cond()) resolve(true);
      else if (performance.now() - t0 > timeoutMs) resolve(false);
      else setTimeout(tick, 8);
    };
    tick();
  });
}

async function walkKeysTo(tx, ty) {
  for (let guard = 0; guard < 600; guard++) {
    if (state.screen !== 'playing') return true;
    if (state.player.x === tx && state.player.y === ty) return true;
    const path = pathTo(tx, ty);
    if (!path || path.length < 2) return false;
    const [nx, ny] = path[1];
    const dir = DIRS.findIndex((d) => d.dx === nx - state.player.x && d.dy === ny - state.player.y);
    if (dir < 0) return false;
    const before = state.steps;
    press(DIR_CODES[dir]);
    const moved = await waitFor(() => state.steps > before || state.screen !== 'playing', 3000);
    if (!moved) return false;
  }
  return false;
}

function clickCanvas(canvas, vx, vy) {
  const rect = canvas.getBoundingClientRect();
  const clientX = rect.left + (vx / canvas.width) * rect.width;
  const clientY = rect.top + (vy / canvas.height) * rect.height;
  canvas.dispatchEvent(new MouseEvent('click', { clientX, clientY, bubbles: true }));
}

const waitFrames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

export async function runSelftest(canvas) {
  try {
    state.fast = true;
    await waitFrames(); // let the first render build the clickable buttons
    check('36 levels', LEVELS.length === 36);
    check('6 realms', REALMS.length === 6);
    check('9 tools', TOOLS.length === 9);
    check('6 foes', FOES.length === 6);
    check('4 modes', MODES.length === 4);
    check('24 feats', FEATS.length === 24);
    // Every campaign maze: solvable, keys match doors, feature counts as advertised.
    for (const level of LEVELS) {
      const maze = generateMaze(level);
      check('maze ' + (level.index + 1) + ' solution', maze.solution.length > 5);
      check('maze ' + (level.index + 1) + ' keys=doors', maze.keys.length === maze.doors.length);
      check('maze ' + (level.index + 1) + ' gems', maze.gems.length === level.gems);
      check('maze ' + (level.index + 1) + ' portals', maze.portals.length === level.portalPairs);
      check('maze ' + (level.index + 1) + ' sentinels', maze.sentinels.length === level.sentinels);
      check('maze ' + (level.index + 1) + ' wraiths', maze.wraiths.length === level.wraiths);
      if (maze.doors.length) {
        const doorSet = new Set(maze.doors.map((d) => cellKey(d.x, d.y)));
        const bypass = bfsPath(maze, 1, 1, maze.exit.x, maze.exit.y,
          (x, y) => maze.walls[y * maze.cols + x] === 0 && !doorSet.has(cellKey(x, y)));
        check('maze ' + (level.index + 1) + ' door guards exit', !bypass);
      }
      // No tool slips past a locked door: portal rings and gate sides stay in one
      // door-component, and every sentinel has a real foe-passable patrol path.
      const comp = doorComponents(maze, new Set(maze.doors.map((d) => cellKey(d.x, d.y))));
      for (const portal of maze.portals) {
        check('maze ' + (level.index + 1) + ' portal same side of doors',
          comp.get(cellKey(portal.ax, portal.ay)) !== undefined &&
          comp.get(cellKey(portal.ax, portal.ay)) === comp.get(cellKey(portal.bx, portal.by)));
      }
      for (const gate of maze.gates) {
        const sides = DIRS
          .map((d) => comp.get(cellKey(gate.x + d.dx, gate.y + d.dy)))
          .filter((id) => id !== undefined);
        check('maze ' + (level.index + 1) + ' gate same side of doors',
          sides.length >= 2 && new Set(sides).size === 1);
      }
      const foeBlocked = new Set([
        ...maze.doors.map((d) => cellKey(d.x, d.y)),
        ...maze.turrets.map((t) => cellKey(t.x, t.y)),
        ...maze.crumbles.map((c) => cellKey(c.x, c.y)),
      ]);
      for (const sentinel of maze.sentinels) {
        const patrol = bfsPath(maze, sentinel.ax, sentinel.ay, sentinel.bx, sentinel.by,
          (x, y) => maze.walls[y * maze.cols + x] === 0 && !foeBlocked.has(cellKey(x, y)));
        check('maze ' + (level.index + 1) + ' sentinel patrols', Boolean(patrol) && patrol.length >= 7);
      }
      check('maze ' + (level.index + 1) + ' par set', maze.parSteps > maze.routeSteps && maze.parTime > 0);
    }
    // Pickaxe vs locked doors, through the real F key, on every maze that has a
    // door: a wall whose breaking would slip past the door must stay standing,
    // cost no charge, and say why.
    let pickaxeBlocked = 0;
    let pickaxeDoorMazes = 0;
    for (const level of LEVELS) {
      startRun('campaign', level.index);
      const m = state.maze;
      if (!m.doors.length) continue;
      pickaxeDoorMazes += 1;
      let tested = false;
      outerWall: for (let y = 1; y < m.rows - 1 && !tested; y++) {
        for (let x = 1; x < m.cols - 1; x++) {
          if (m.walls[y * m.cols + x] !== 1 || !breakWouldBypassDoor(x, y)) continue;
          const stand = DIRS.findIndex((d) =>
            m.walls[(y - d.dy) * m.cols + (x - d.dx)] === 0 &&
            !m.doors.some((door) => door.x === x - d.dx && door.y === y - d.dy));
          if (stand < 0) continue;
          state.player.x = x - DIRS[stand].dx;
          state.player.y = y - DIRS[stand].dy;
          state.player.px = state.player.x;
          state.player.py = state.player.y;
          state.player.facing = stand;
          state.anim = null;
          const chargesBefore = state.pickaxes;
          press('KeyF');
          check('maze ' + (level.index + 1) + ' pickaxe cannot bypass door',
            m.walls[y * m.cols + x] === 1 && state.pickaxes === chargesBefore &&
            state.message.includes('locked door'));
          pickaxeBlocked += 1;
          tested = true;
          break outerWall;
        }
      }
      check('maze ' + (level.index + 1) + ' has a door-guarded wall to test', tested);
    }
    check('pickaxe blocked on every door maze', pickaxeBlocked === pickaxeDoorMazes && pickaxeDoorMazes === 35);

    // Title -> atlas -> click maze 1 -> walk it to the win screen with real keys.
    state.screen = 'title';
    press('Digit1');
    check('atlas opens', state.screen === 'levels');
    await waitFrames();
    clickCanvas(canvas, 262 + 74, 104 + 43);
    check('maze 1 starts', state.screen === 'playing' && state.levelIndex === 0);
    state.invuln = 999;
    await walkKeysTo(state.maze.exit.x, state.maze.exit.y);
    check('maze 1 won by keys', state.screen === 'win' && state.lastResult.stars >= 1);
    check('steps counted', state.steps > 5);
    check('map filled', state.explored.size > 40);

    // Enter -> maze 2: fetch the key, open the locked door, win.
    press('Enter');
    check('maze 2 starts', state.screen === 'playing' && state.levelIndex === 1);
    state.invuln = 999;
    const key = state.maze.keys[0];
    check('maze 2 has key+door', Boolean(key) && state.maze.doors.length === 1);
    await walkKeysTo(key.x, key.y);
    check('key taken', state.keysHeld[key.color] === 1);
    await walkKeysTo(state.maze.exit.x, state.maze.exit.y);
    check('door opened and maze 2 won', state.maze.doors[0].open && state.screen === 'win');

    // Replay: compass, pickaxe through a wall, pause/resume, click-to-move.
    press('KeyR');
    check('replay starts', state.screen === 'playing' && state.levelIndex === 1);
    state.invuln = 999;
    const charges = state.compassCharges;
    press('KeyQ');
    check('compass glows', state.compassCharges === charges - 1 && state.compassPath.length > 0);
    // Walk to a cell beside an interior wall, face it, break it with F.
    const m = state.maze;
    let wallCell = null;
    let standCell = null;
    outer: for (let y = 1; y < m.rows - 1; y++) {
      for (let x = 1; x < m.cols - 1; x++) {
        if (m.walls[y * m.cols + x] !== 1 || breakWouldBypassDoor(x, y)) continue;
        for (const d of DIRS) {
          const sx = x - d.dx;
          const sy = y - d.dy;
          if (m.walls[sy * m.cols + sx] === 0 && pathTo(sx, sy)) {
            wallCell = [x, y];
            standCell = [sx, sy];
            break outer;
          }
        }
      }
    }
    check('found breakable wall', Boolean(wallCell));
    await walkKeysTo(standCell[0], standCell[1]);
    const faceDir = DIRS.findIndex((d) => standCell[0] + d.dx === wallCell[0] && standCell[1] + d.dy === wallCell[1]);
    press(DIR_CODES[faceDir]); // bump: sets facing
    await new Promise((r) => setTimeout(r, 120));
    const picks = state.pickaxes;
    press('KeyF');
    check('pickaxe breaks wall', state.pickaxes === picks - 1 && m.walls[wallCell[1] * m.cols + wallCell[0]] === 0);
    press('KeyP');
    check('pause', state.screen === 'paused');
    press('KeyP');
    check('resume', state.screen === 'playing');
    // Click a corridor cell a few steps away and arrive there.
    const target = pathTo(state.maze.exit.x, state.maze.exit.y)?.[3] || [1, 1];
    const { boardGeometry } = await import('./render.js');
    const g = boardGeometry();
    clickCanvas(canvas, g.x + (target[0] + 0.5) * g.cell, g.y + (target[1] + 0.5) * g.cell);
    const arrived = await waitFor(
      () => (state.player.x === target[0] && state.player.y === target[1]) || state.screen !== 'playing', 8000);
    check('click-to-move arrives', arrived);

    // Portal: Sunken Chapel maze 8 — step into a ring, arrive at its twin.
    startRun('campaign', 7);
    state.invuln = 999;
    const portal = state.maze.portals[0];
    check('portal exists', Boolean(portal));
    const key7 = state.maze.keys[0];
    if (key7) await walkKeysTo(key7.x, key7.y);
    // Stand beside ring A and step in with a real arrow key: land on ring B.
    const intoPortal = DIRS.findIndex((d) => {
      const sx = portal.ax - d.dx;
      const sy = portal.ay - d.dy;
      return state.maze.walls[sy * state.maze.cols + sx] === 0 &&
        !(sx === portal.bx && sy === portal.by) &&
        !state.maze.doors.some((door) => door.x === sx && door.y === sy);
    });
    check('portal has an entry cell', intoPortal >= 0);
    state.player.x = portal.ax - DIRS[intoPortal].dx;
    state.player.y = portal.ay - DIRS[intoPortal].dy;
    state.player.px = state.player.x;
    state.player.py = state.player.y;
    state.anim = null;
    press(DIR_CODES[intoPortal]);
    await waitFor(() => state.player.x === portal.bx && state.player.y === portal.by, 3000);
    check('portal teleports', state.player.x === portal.bx && state.player.y === portal.by);

    // Atlas number typing: type 36 + Enter starts maze 36; 9 + Enter starts maze 9.
    state.screen = 'levels';
    state.atlasBuffer = '';
    press('Digit3');
    press('Digit6');
    check('atlas buffer typed', state.atlasBuffer === '36');
    press('Enter');
    check('atlas number starts maze 36', state.screen === 'playing' && state.levelIndex === 35);
    press('KeyL');
    check('atlas reopens', state.screen === 'levels' && state.atlasBuffer === '');
    press('Digit9');
    press('Enter');
    check('atlas number starts maze 9', state.screen === 'playing' && state.levelIndex === 8);
    press('KeyL');
    press('Escape');
    check('atlas Esc to title', state.screen === 'title');

    // Modes from the title screen.
    state.screen = 'title';
    press('Digit2');
    check('endless starts', state.mode === 'endless' && state.screen === 'playing' && state.depth === 1);
    state.screen = 'title';
    press('Digit4');
    check('daily starts', state.mode === 'daily' && state.screen === 'playing' && state.maze.cols === 29);
    state.screen = 'title';
    press('Digit3');
    check('trial starts with clock', state.mode === 'trial' && state.screen === 'playing' && state.timeLeft > 0);

    if (failures.length) {
      window.__selftestFail = failures.join('; ');
      console.log('SELFTEST FAIL: ' + failures.join('; '));
    } else {
      window.__selftestPass = true;
      console.log('SELFTEST PASS (36 mazes solvable, portal/gate/pickaxe cannot bypass locked doors, sentinel patrols, key/door, compass, atlas numbers, pause, click-move, 4 modes, win screen)');
    }
  } catch (err) {
    window.__selftestFail = String(err && err.stack || err);
    console.log('SELFTEST FAIL: ' + window.__selftestFail);
  }
}
