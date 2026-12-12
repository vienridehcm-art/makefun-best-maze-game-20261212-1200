// Maze building: carve a perfect maze with a recursive backtracker, braid in a few
// loops so wrong turns cost time instead of ending the run, then place the exit, the
// locked doors and their keys, portals, traps, foes and pickups. Doors sit on the
// solution path and each key is placed in ground reachable without crossing its door,
// so every generated maze is provably solvable in key order.

import { makeRng, rngInt, shuffle } from './random.js';

export const DIRS = [
  { dx: 0, dy: -1, name: 'up' },
  { dx: 1, dy: 0, name: 'right' },
  { dx: 0, dy: 1, name: 'down' },
  { dx: -1, dy: 0, name: 'left' },
];

export const cellKey = (x, y) => x + ',' + y;

export function bfsPath(maze, sx, sy, tx, ty, passable) {
  const { cols, rows } = maze;
  const prev = new Map();
  const seen = new Set([cellKey(sx, sy)]);
  const queue = [[sx, sy]];
  while (queue.length) {
    const [x, y] = queue.shift();
    if (x === tx && y === ty) break;
    for (const d of DIRS) {
      const nx = x + d.dx, ny = y + d.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const k = cellKey(nx, ny);
      if (seen.has(k) || !passable(nx, ny)) continue;
      seen.add(k);
      prev.set(k, [x, y]);
      queue.push([nx, ny]);
    }
  }
  if (!seen.has(cellKey(tx, ty))) return null;
  const path = [];
  let cur = [tx, ty];
  while (cur) {
    path.push(cur);
    cur = prev.get(cellKey(cur[0], cur[1]));
  }
  return path.reverse();
}

export function bfsDistances(maze, sx, sy, passable) {
  const { cols, rows } = maze;
  const dist = new Map([[cellKey(sx, sy), 0]]);
  const queue = [[sx, sy]];
  while (queue.length) {
    const [x, y] = queue.shift();
    const d0 = dist.get(cellKey(x, y));
    for (const d of DIRS) {
      const nx = x + d.dx, ny = y + d.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const k = cellKey(nx, ny);
      if (dist.has(k) || !passable(nx, ny)) continue;
      dist.set(k, d0 + 1);
      queue.push([nx, ny]);
    }
  }
  return dist;
}

// The locked-door barrier rule, in one place: with the given door cells treated as
// solid, the floor splits into components. Nothing but a key may cross between
// components — braid loops, portal pairs, lever gates and pickaxe breaks are all
// placed/checked so both sides stay in ONE component, so no tool can slip past a
// locked door. Returns a Map from cellKey to component id (door cells absent).
export function doorComponents(maze, doorCellSet) {
  const comp = new Map();
  let next = 0;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (maze.walls[y * maze.cols + x] !== 0) continue;
      if (doorCellSet.has(cellKey(x, y)) || comp.has(cellKey(x, y))) continue;
      const reach = bfsDistances(maze, x, y,
        (px, py) => maze.walls[py * maze.cols + px] === 0 && !doorCellSet.has(cellKey(px, py)));
      for (const k of reach.keys()) comp.set(k, next);
      next += 1;
    }
  }
  return comp;
}

function carvePerfectMaze(rng, cols, rows) {
  const walls = new Uint8Array(cols * rows).fill(1);
  const at = (x, y) => y * cols + x;
  const stack = [[1, 1]];
  walls[at(1, 1)] = 0;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = DIRS
      .map((d) => [x + d.dx * 2, y + d.dy * 2, x + d.dx, y + d.dy])
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && walls[at(nx, ny)] === 1);
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, wx, wy] = options[rngInt(rng, options.length)];
    walls[at(wx, wy)] = 0;
    walls[at(nx, ny)] = 0;
    stack.push([nx, ny]);
  }
  return walls;
}

export function generateMaze(spec) {
  const rng = makeRng(spec.seed);
  const { cols, rows } = spec;
  const walls = carvePerfectMaze(rng, cols, rows);
  const maze = {
    cols, rows, walls,
    start: { x: 1, y: 1 },
    exit: { x: cols - 2, y: rows - 2 },
    doors: [], keys: [], gems: [], portals: [], spikes: [], crumbles: [],
    levers: [], gates: [], pickups: [], sentinels: [], wraiths: [], wisps: [], turrets: [],
    solution: [], parSteps: 0, parTime: 0,
  };
  const isFloor = (x, y) => walls[y * cols + x] === 0;
  const distFromStart = bfsDistances(maze, 1, 1, isFloor);
  let farthest = 0;
  for (const [k, d] of distFromStart) {
    if (d > farthest) {
      farthest = d;
      const [x, y] = k.split(',').map(Number);
      maze.exit = { x, y };
    }
  }
  maze.solution = bfsPath(maze, 1, 1, maze.exit.x, maze.exit.y, isFloor) || [];
  // Braid in loops so wrong turns cost time instead of ending the run — but never a
  // loop that bypasses a locked door: a braid wall is only knocked through when the
  // corridors on both sides already lie in the same door-component (door cells
  // solid), so every single door keeps guarding its own stretch of the maze.
  const doorCells = new Set();
  if (spec.doors >= 1) { const c = maze.solution[Math.floor(maze.solution.length * 0.55)]; if (c) doorCells.add(cellKey(c[0], c[1])); }
  if (spec.doors >= 2) { const c = maze.solution[Math.floor(maze.solution.length * 0.82)]; if (c) doorCells.add(cellKey(c[0], c[1])); }
  const braidComp = doorComponents(maze, doorCells);
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (walls[y * cols + x] !== 1) continue;
      const horiz = walls[y * cols + x - 1] === 0 && walls[y * cols + x + 1] === 0;
      const vert = walls[(y - 1) * cols + x] === 0 && walls[(y + 1) * cols + x] === 0;
      if (horiz === vert || rng() >= 0.16) continue;
      const sideA = horiz ? braidComp.get(cellKey(x - 1, y)) : braidComp.get(cellKey(x, y - 1));
      const sideB = horiz ? braidComp.get(cellKey(x + 1, y)) : braidComp.get(cellKey(x, y + 1));
      if (sideA === undefined || sideA !== sideB) continue;
      walls[y * cols + x] = 0;
    }
  }
  maze.solution = bfsPath(maze, 1, 1, maze.exit.x, maze.exit.y, isFloor) || [];

  const used = new Set([cellKey(1, 1), cellKey(maze.exit.x, maze.exit.y)]);
  const claim = (x, y) => used.add(cellKey(x, y));
  const freeFloor = () => {
    const cells = [];
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        if (isFloor(x, y) && !used.has(cellKey(x, y))) cells.push([x, y]);
      }
    }
    return shuffle(rng, cells);
  };
  const takeFar = (cells, minDist) => {
    const far = cells.filter(([x, y]) => (distFromStart.get(cellKey(x, y)) || 0) >= minDist);
    const pick = (far.length ? far : cells)[0];
    if (pick) claim(pick[0], pick[1]);
    return pick;
  };

  // Locked doors on the solution path; each key on reachable ground before its door.
  // Doors go on the exact cells the braid step protected, in path order.
  const doorSpots = [...doorCells].map((k) => k.split(',').map(Number));
  doorSpots.forEach((cell, i) => {
    if (!cell || used.has(cellKey(cell[0], cell[1]))) return;
    const door = { x: cell[0], y: cell[1], color: i % 3, open: false };
    maze.doors.push(door);
    claim(door.x, door.y);
    const blocked = new Set(doorCells); // every door, including ones not placed yet
    const reach = bfsDistances(maze, 1, 1, (x, y) => isFloor(x, y) && !blocked.has(cellKey(x, y)));
    // For the second key, ground behind the first door is fine (that key comes first),
    // so only this door itself must not guard its own key.
    const reach2 = bfsDistances(maze, 1, 1, (x, y) => isFloor(x, y) && !(x === door.x && y === door.y));
    const pool = freeFloor().filter(([x, y]) => reach2.has(cellKey(x, y)) && (reach.has(cellKey(x, y)) || i > 0));
    pool.sort((a, b) => (reach2.get(cellKey(b[0], b[1])) || 0) - (reach2.get(cellKey(a[0], a[1])) || 0));
    const keyCell = pool[Math.floor(pool.length * 0.35)] || pool[0];
    if (keyCell) {
      maze.keys.push({ x: keyCell[0], y: keyCell[1], color: door.color, taken: false });
      claim(keyCell[0], keyCell[1]);
    }
  });

  // Par from the honest route: start -> key 1 -> door 1 -> key 2 -> door 2 -> exit,
  // each leg walked with the doors not yet opened treated as solid. The under-par
  // star needs BOTH par steps and par time (see winRun); par time allows the walk
  // itself at 0.11 s/step plus thinking room, so it is tight but reachable.
  {
    let route = 0;
    let cur = [1, 1];
    maze.keys.forEach((key, i) => {
      const stillShut = new Set(maze.doors.slice(i).map((d) => cellKey(d.x, d.y)));
      const toKey = bfsPath(maze, cur[0], cur[1], key.x, key.y,
        (x, y) => isFloor(x, y) && !stillShut.has(cellKey(x, y)));
      if (toKey) { route += toKey.length - 1; cur = [key.x, key.y]; }
      const door = maze.doors[i];
      if (door) {
        const toDoor = bfsPath(maze, cur[0], cur[1], door.x, door.y, isFloor);
        if (toDoor) { route += toDoor.length - 1; cur = [door.x, door.y]; }
      }
    });
    const toExit = bfsPath(maze, cur[0], cur[1], maze.exit.x, maze.exit.y, isFloor);
    if (toExit) route += toExit.length - 1;
    maze.routeSteps = Math.max(route, maze.solution.length - 1);
    maze.parSteps = Math.ceil(maze.routeSteps * 1.3) + 4;
    maze.parTime = Math.ceil(maze.parSteps * 0.11 * 1.5) + 5;
  }

  // Portal pairs: both rings stand in ONE door-component, as far apart as that
  // component allows, so teleporting can never slip past a locked door. The first
  // pair serves the start component; a second pair serves the largest other
  // component when it is roomy enough, else the start component again.
  const comp = doorComponents(maze, new Set(maze.doors.map((d) => cellKey(d.x, d.y))));
  const compSizes = new Map();
  for (const id of comp.values()) compSizes.set(id, (compSizes.get(id) || 0) + 1);
  const startComp = comp.get(cellKey(1, 1));
  for (let p = 0; p < (spec.portalPairs || 0); p++) {
    let targetComp = startComp;
    if (p > 0) {
      let bestSize = 24;
      for (const [id, size] of compSizes) {
        if (id !== startComp && size >= bestSize) { bestSize = size; targetComp = id; }
      }
    }
    const inComp = (cells) => cells.filter(([x, y]) => comp.get(cellKey(x, y)) === targetComp);
    let bestPair = null;
    for (const a of inComp(freeFloor()).slice(0, 14)) {
      if ((distFromStart.get(cellKey(a[0], a[1])) || 0) < 3 && bestPair) continue;
      const dist = bfsDistances(maze, a[0], a[1],
        (x, y) => isFloor(x, y) && comp.get(cellKey(x, y)) === targetComp);
      const partners = inComp(freeFloor())
        .filter(([x, y]) => !(x === a[0] && y === a[1]) && dist.has(cellKey(x, y)))
        .sort((u, v) => dist.get(cellKey(v[0], v[1])) - dist.get(cellKey(u[0], u[1])));
      if (!partners.length) continue;
      const b = partners[rngInt(rng, Math.min(6, partners.length))];
      const span = dist.get(cellKey(b[0], b[1]));
      if (!bestPair || span > bestPair.span) bestPair = { a, b, span };
      if (bestPair.span >= 18) break;
    }
    if (bestPair) {
      claim(bestPair.a[0], bestPair.a[1]);
      claim(bestPair.b[0], bestPair.b[1]);
      maze.portals.push({ ax: bestPair.a[0], ay: bestPair.a[1], bx: bestPair.b[0], by: bestPair.b[1], hue: p });
    }
  }

  // Lever + gate: the gate is a wall between two corridors of the SAME
  // door-component (a shortcut when opened, never a way past a locked door),
  // the lever stands on open floor.
  for (let i = 0; i < (spec.levers || 0); i++) {
    const gateWalls = [];
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        if (walls[y * cols + x] !== 1 || used.has(cellKey(x, y))) continue;
        const horiz = isFloor(x - 1, y) && isFloor(x + 1, y);
        const vert = isFloor(x, y - 1) && isFloor(x, y + 1);
        if (horiz === vert) continue;
        const sideA = horiz ? comp.get(cellKey(x - 1, y)) : comp.get(cellKey(x, y - 1));
        const sideB = horiz ? comp.get(cellKey(x + 1, y)) : comp.get(cellKey(x, y + 1));
        if (sideA !== undefined && sideA === sideB) gateWalls.push([x, y]);
      }
    }
    shuffle(rng, gateWalls);
    const gate = gateWalls[0];
    const lever = takeFar(freeFloor(), 5);
    if (gate && lever) {
      maze.gates.push({ x: gate[0], y: gate[1], open: false });
      maze.levers.push({ x: lever[0], y: lever[1], on: false });
      claim(gate[0], gate[1]);
    }
  }

  const scatter = (count, minDist, make) => {
    for (let i = 0; i < count; i++) {
      const cell = takeFar(freeFloor(), minDist);
      if (cell) make(cell[0], cell[1], i);
    }
  };
  scatter(spec.gems || 0, 6, (x, y) => maze.gems.push({ x, y, taken: false }));
  scatter(spec.spikes || 0, 8, (x, y, i) => maze.spikes.push({ x, y, phase: i * 0.37 }));
  scatter(spec.crumbles || 0, 8, (x, y) => maze.crumbles.push({ x, y, state: 'solid', timer: 0 }));
  // Turrets block their cell, so one is only planted where the exit and every key
  // stay reachable with all turret cells treated as solid.
  for (let i = 0; i < (spec.turrets || 0); i++) {
    const candidates = freeFloor()
      .filter(([x, y]) => (distFromStart.get(cellKey(x, y)) || 0) >= 12);
    for (const [x, y] of (candidates.length ? candidates : freeFloor())) {
      const blocked = new Set(maze.turrets.map((t) => cellKey(t.x, t.y)));
      blocked.add(cellKey(x, y));
      const reach = bfsDistances(maze, 1, 1, (px, py) => isFloor(px, py) && !blocked.has(cellKey(px, py)));
      const keepsRoute = reach.has(cellKey(maze.exit.x, maze.exit.y)) &&
        maze.keys.every((k) => reach.has(cellKey(k.x, k.y)));
      if (!keepsRoute) continue;
      claim(x, y);
      maze.turrets.push({ x, y, dir: i % 4, cooldown: 1.2 + i });
      break;
    }
  }
  // Sentinels patrol between two posts joined by a real foe-passable path (floor
  // that is not a shut door, a turret or a crumbling tile), at least 6 steps long,
  // so every sentinel actually walks its beat instead of standing still.
  {
    const foeBlocked = new Set([
      ...maze.doors.map((d) => cellKey(d.x, d.y)),
      ...maze.turrets.map((t) => cellKey(t.x, t.y)),
      ...maze.crumbles.map((c) => cellKey(c.x, c.y)),
    ]);
    const foePass = (x, y) => isFloor(x, y) && !foeBlocked.has(cellKey(x, y));
    for (let i = 0; i < (spec.sentinels || 0); i++) {
      const starts = freeFloor().filter(([x, y]) =>
        foePass(x, y) && (distFromStart.get(cellKey(x, y)) || 0) >= 10);
      let placed = null;
      for (const a of (starts.length ? starts : freeFloor().filter(([x, y]) => foePass(x, y)))) {
        const dist = bfsDistances(maze, a[0], a[1], foePass);
        const posts = freeFloor()
          .filter(([x, y]) => !(x === a[0] && y === a[1]) && (dist.get(cellKey(x, y)) || 0) >= 6)
          .sort((u, v) => dist.get(cellKey(v[0], v[1])) - dist.get(cellKey(u[0], u[1])));
        if (!posts.length) continue;
        const b = posts[rngInt(rng, Math.min(8, posts.length))];
        placed = { a, b };
        break;
      }
      if (placed) {
        claim(placed.a[0], placed.a[1]);
        claim(placed.b[0], placed.b[1]);
        maze.sentinels.push({
          x: placed.a[0], y: placed.a[1], ax: placed.a[0], ay: placed.a[1],
          bx: placed.b[0], by: placed.b[1], path: [], step: 0, dir: 1,
        });
      }
    }
  }
  scatter(spec.wraiths || 0, 14, (x, y) => maze.wraiths.push({ x, y }));
  scatter(spec.wisps || 0, 10, (x, y) => maze.wisps.push({ x, y }));

  // Pickups: one of each helpful kind, deeper mazes hide more.
  const pickupKinds = ['oil', 'pickaxe', 'compass', 'heart'];
  if (spec.realm >= 2) pickupKinds.push('boots');
  if (spec.realm >= 3) pickupKinds.push('shield', 'pickaxe');
  if (spec.realm >= 4) pickupKinds.push('oil', 'heart');
  for (const kind of pickupKinds) {
    const cell = takeFar(freeFloor(), 5);
    if (cell) maze.pickups.push({ x: cell[0], y: cell[1], kind, taken: false });
  }
  return maze;
}
