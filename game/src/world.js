// Game state and rules: starting a run in any of the 4 modes, stepping the lantern
// keeper, using the 9 tools, moving the 6 foes and traps, scoring, stars and feats.
// Rendering and input live elsewhere; this file only decides what happens.

import { LEVELS, REALMS, FEATS } from './config.js';
import { generateMaze, bfsPath, cellKey, DIRS, doorComponents } from './maze.js';
import { hashString } from './random.js';
import { sfx } from './sounds.js';

export const state = {
  screen: 'title', // title | levels | playing | paused | win | lose | help
  helpFrom: 'title',
  mode: 'campaign',
  levelIndex: 0,
  depth: 1,
  spec: null,
  maze: null,
  player: null,
  explored: new Set(),
  trail: [],
  time: 0,
  timeLeft: 0,
  steps: 0,
  score: 0,
  totalScore: 0,
  hearts: 3,
  keysHeld: [0, 0, 0],
  gemsGot: 0,
  pickaxes: 1,
  compassCharges: 2,
  compassPath: [],
  compassTimer: 0,
  boots: false,
  shield: false,
  lanternBonus: 0,
  invuln: 0,
  hurtFlash: 0,
  shake: 0,
  message: '',
  messageTimer: 0,
  toast: '',
  toastTimer: 0,
  stars: new Array(36).fill(0),
  feats: new Set(),
  totalSteps: 0,
  totalGems: 0,
  runDamage: 0,
  lastResult: null,
  arrows: [],
  foeTimer: 0,
  wispTimer: 0,
  moveQueue: [],
  clickPath: [],
  anim: null,
  fast: false,
  dailyLabel: '',
  statusLine: '',
  atlasBuffer: '', // digits typed on the atlas screen (type 1-36, then Enter)
};

export function say(text) {
  state.message = text;
  state.messageTimer = 3.2;
  state.statusLine = text;
}

export function awardFeat(index) {
  if (state.feats.has(index)) return;
  state.feats.add(index);
  state.toast = 'Feat: ' + FEATS[index];
  state.toastTimer = 2.6;
}

function specFor(mode, levelIndex, depth) {
  if (mode === 'campaign' || mode === 'trial') return { ...LEVELS[levelIndex] };
  if (mode === 'daily') {
    const today = new Date();
    const label = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
    state.dailyLabel = label;
    return {
      index: -1, realm: 5, slot: 5, name: 'Daily Maze ' + label,
      seed: hashString('lantern-atlas-' + label),
      cols: 29, rows: 21, doors: 2, gems: 9, portalPairs: 2, spikes: 8,
      sentinels: 3, crumbles: 6, levers: 1, wraiths: 2, wisps: 2, turrets: 2,
    };
  }
  // Endless Depths: each depth is a fresh seeded maze, bigger and meaner.
  const realm = Math.min(5, Math.floor((depth - 1) / 2));
  return {
    index: -1, realm, slot: 5, name: 'Depth ' + depth,
    seed: 987654 + depth * 31337,
    cols: Math.min(31, 17 + depth * 2), rows: Math.min(23, 13 + Math.floor(depth / 2) * 2),
    doors: depth >= 2 ? 2 : 1, gems: 4 + depth, portalPairs: depth >= 2 ? 2 : 1,
    spikes: 2 + depth, sentinels: Math.min(4, Math.floor(depth / 2)),
    crumbles: depth >= 3 ? 4 : 0, levers: depth >= 3 ? 1 : 0,
    wraiths: depth >= 4 ? 2 : depth >= 3 ? 1 : 0, wisps: depth >= 4 ? 2 : 0,
    turrets: depth >= 5 ? 2 : depth >= 4 ? 1 : 0,
  };
}

export function startRun(mode, levelIndex = 0, depth = 1) {
  state.mode = mode;
  state.levelIndex = levelIndex;
  state.depth = depth;
  state.spec = specFor(mode, levelIndex, depth);
  state.maze = generateMaze(state.spec);
  const m = state.maze;
  state.player = { x: m.start.x, y: m.start.y, px: m.start.x, py: m.start.y, facing: 1 };
  state.explored = new Set();
  state.trail = [{ x: m.start.x, y: m.start.y }];
  state.time = 0;
  state.timeLeft = m.parTime;
  state.steps = 0;
  state.score = 0;
  state.hearts = 3;
  state.keysHeld = [0, 0, 0];
  state.gemsGot = 0;
  state.pickaxes = 1;
  state.compassCharges = 2;
  state.compassPath = [];
  state.boots = false;
  state.shield = false;
  state.lanternBonus = 0;
  state.invuln = 0;
  state.runDamage = 0;
  state.arrows = [];
  state.moveQueue = [];
  state.clickPath = [];
  state.anim = null;
  state.screen = 'playing';
  revealAroundPlayer();
  const realmName = REALMS[state.spec.realm].name;
  say(mode === 'trial'
    ? 'Beat the par clock: reach the golden gate!'
    : 'Find the golden gate. The map fills as your lantern goes.');
  state.statusLine = state.spec.name + ' in ' + realmName + '. Reach the golden gate.';
}

export function lanternRadius() {
  let r = 3 + state.lanternBonus;
  const p = state.player;
  if (p && state.maze) {
    for (const w of state.maze.wisps) {
      if (Math.abs(w.x - p.x) + Math.abs(w.y - p.y) <= 2) r -= 1.2;
    }
  }
  return Math.max(1.6, r);
}

export function revealAroundPlayer() {
  const { maze, player } = state;
  const r = Math.ceil(lanternRadius());
  for (let y = player.y - r; y <= player.y + r; y++) {
    for (let x = player.x - r; x <= player.x + r; x++) {
      if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
      if (Math.hypot(x - player.x, y - player.y) <= lanternRadius() + 0.4) {
        state.explored.add(cellKey(x, y));
      }
    }
  }
}

export function mappedPercent() {
  if (!state.maze) return 0;
  return Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100);
}

function doorAt(x, y) { return state.maze.doors.find((d) => d.x === x && d.y === y); }
function gateAt(x, y) { return state.maze.gates.find((g) => g.x === x && g.y === y); }
function crumbleAt(x, y) { return state.maze.crumbles.find((c) => c.x === x && c.y === y); }

export function isPassable(x, y, forFoe = false) {
  const m = state.maze;
  if (x < 0 || y < 0 || x >= m.cols || y >= m.rows) return false;
  const gate = gateAt(x, y);
  if (gate) return gate.open;
  if (m.walls[y * m.cols + x] === 1) return false;
  const door = doorAt(x, y);
  if (door && !door.open) return !forFoe && state.keysHeld[door.color] > 0;
  const crumble = crumbleAt(x, y);
  if (crumble && crumble.state === 'gone') return false;
  if (m.turrets.some((t) => t.x === x && t.y === y)) return false;
  return true;
}

export function pathTo(tx, ty) {
  const p = state.player;
  return bfsPath(state.maze, p.x, p.y, tx, ty, (x, y) => isPassable(x, y));
}

function hurtPlayer(why) {
  if (state.invuln > 0 || state.screen !== 'playing') return;
  if (state.shield) {
    state.shield = false;
    state.invuln = 1.4;
    sfx.shieldBreak();
    say('Your Aegis Shield shatters — ' + why + '!');
    return;
  }
  state.hearts -= 1;
  state.runDamage += 1;
  state.invuln = 1.4;
  state.hurtFlash = 0.35;
  state.shake = 0.3;
  sfx.hurt();
  if (state.hearts <= 0) {
    loseRun(why + ' — the lantern goes out.');
  } else {
    say(why + '! ' + state.hearts + (state.hearts === 1 ? ' heart' : ' hearts') + ' left.');
  }
}

function loseRun(reason) {
  state.lastResult = {
    won: false, reason, score: state.score, time: state.time, steps: state.steps,
    parSteps: state.maze.parSteps, parTime: state.maze.parTime,
  };
  state.toast = '';
  state.toastTimer = 0;
  state.message = '';
  state.messageTimer = 0;
  state.screen = 'lose';
  sfx.lose();
}

function winRun() {
  const m = state.maze;
  const allGems = state.gemsGot >= m.gems.length;
  // Under par needs BOTH: few enough steps AND fast enough (par is set from the
  // honest key route in generateMaze, so both bounds are tight but reachable).
  const underPar = state.steps <= m.parSteps && state.time <= m.parTime;
  let stars = 1 + (underPar ? 1 : 0) + (allGems ? 1 : 0);
  const timeBonus = Math.max(0, Math.round((m.parTime * 2 - state.time) * 5));
  state.score += 500 + timeBonus + stars * 150;
  state.totalScore += state.score;
  if (state.mode === 'campaign') {
    if (stars > state.stars[state.levelIndex]) state.stars[state.levelIndex] = stars;
    if (stars === 3) awardFeat(14);
    const cleared = state.stars.filter((s) => s > 0).length;
    if (cleared >= 6 && state.stars.slice(0, 6).every((s) => s > 0)) awardFeat(15);
    if (cleared >= 18) awardFeat(16);
    if (cleared >= 36) awardFeat(17);
  }
  if (state.mode === 'endless') {
    if (state.depth >= 3) awardFeat(18);
    if (state.depth >= 5) awardFeat(19);
  }
  if (state.mode === 'trial') awardFeat(20);
  if (state.mode === 'daily') awardFeat(21);
  if (state.runDamage === 0) awardFeat(11);
  if (allGems) awardFeat(12);
  if (underPar) awardFeat(13);
  if (mappedPercent() >= 90) awardFeat(22);
  state.lastResult = {
    won: true, stars, score: state.score, time: state.time, steps: state.steps,
    gems: state.gemsGot, gemsTotal: m.gems.length, parSteps: m.parSteps, parTime: m.parTime,
    mapped: mappedPercent(),
  };
  state.toast = ''; // no stale feat toast or message under the win panel
  state.toastTimer = 0;
  state.message = '';
  state.messageTimer = 0;
  state.screen = 'win';
  sfx.win();
}

function collectAt(x, y) {
  const m = state.maze;
  for (const gem of m.gems) {
    if (!gem.taken && gem.x === x && gem.y === y) {
      gem.taken = true;
      state.gemsGot += 1;
      state.totalGems += 1;
      state.score += 100;
      sfx.gem();
      say('Gem ' + state.gemsGot + ' of ' + m.gems.length + ' (+100)');
      awardFeat(3);
      if (state.totalGems >= 10) awardFeat(4);
    }
  }
  for (const key of m.keys) {
    if (!key.taken && key.x === x && key.y === y) {
      key.taken = true;
      state.keysHeld[key.color] += 1;
      sfx.key();
      say('You take the key. A locked door will open for you now.');
      awardFeat(1);
    }
  }
  for (const pickup of m.pickups) {
    if (pickup.taken || pickup.x !== x || pickup.y !== y) continue;
    pickup.taken = true;
    sfx.pickup();
    if (pickup.kind === 'oil') { state.lanternBonus += 1; say('Lantern oil: your light reaches further.'); }
    if (pickup.kind === 'pickaxe') { state.pickaxes += 1; say('Pickaxe charge +1 (F breaks a wall).'); }
    if (pickup.kind === 'compass') { state.compassCharges += 1; say('Compass charge +1 (Q shows the way).'); }
    if (pickup.kind === 'heart') { state.hearts = Math.min(5, state.hearts + 1); say('A warm heart: +1 health.'); }
    if (pickup.kind === 'boots') { state.boots = true; say('Swift Boots: you run at double pace!'); awardFeat(9); }
    if (pickup.kind === 'shield') { state.shield = true; say('Aegis Shield raised: one hit forgiven.'); awardFeat(10); }
  }
  for (const lever of m.levers) {
    if (lever.x === x && lever.y === y) {
      lever.on = !lever.on;
      for (const gate of m.gates) gate.open = lever.on;
      sfx.lever();
      say(lever.on ? 'The lever clanks — the iron gate swings open!' : 'The lever clanks — the iron gate closes.');
      awardFeat(7);
    }
  }
  for (const portal of m.portals) {
    if (x === portal.ax && y === portal.ay) return teleport(portal.bx, portal.by);
    if (x === portal.bx && y === portal.by) return teleport(portal.ax, portal.ay);
  }
  return false;
}

function teleport(x, y) {
  state.player.x = x;
  state.player.y = y;
  state.player.px = x;
  state.player.py = y;
  state.clickPath = [];
  sfx.portal();
  say('The portal ring swaps you across the maze!');
  awardFeat(6);
  revealAroundPlayer();
  return true;
}

export function tryStep(dirIndex) {
  if (state.screen !== 'playing' || state.anim) return false;
  const d = DIRS[dirIndex];
  const p = state.player;
  p.facing = dirIndex;
  const nx = p.x + d.dx;
  const ny = p.y + d.dy;
  const m = state.maze;
  const door = doorAt(nx, ny);
  if (door && !door.open) {
    if (state.keysHeld[door.color] > 0) {
      state.keysHeld[door.color] -= 1;
      door.open = true;
      sfx.door();
      say('The key turns. The locked door swings open!');
      awardFeat(2);
    } else {
      sfx.locked();
      say('Locked! Find the matching key first — Q points the way.');
      state.shake = Math.max(state.shake, 0.12);
      return false;
    }
  }
  if (!isPassable(nx, ny)) {
    sfx.bump();
    return false;
  }
  const from = { x: p.x, y: p.y };
  p.x = nx;
  p.y = ny;
  state.steps += 1;
  state.totalSteps += 1;
  if (state.totalSteps >= 1000) awardFeat(23);
  awardFeat(0);
  state.trail.push({ x: nx, y: ny });
  if (state.trail.length > 60) state.trail.shift();
  const speed = state.fast ? 0.012 : state.boots ? 0.055 : 0.11;
  state.anim = { fx: from.x, fy: from.y, tx: nx, ty: ny, t: 0, dur: speed };
  sfx.step();
  revealAroundPlayer();
  // Crumbling floor drops after you leave it, then mends so no one is sealed in.
  const left = crumbleAt(from.x, from.y);
  if (left && left.state === 'solid') { left.state = 'cracking'; left.timer = 0.7; }
  const teleported = collectAt(nx, ny);
  if (!teleported) checkHazards(nx, ny);
  if (nx === m.exit.x && ny === m.exit.y) winRun();
  return true;
}

function checkHazards(x, y) {
  const m = state.maze;
  for (const spike of m.spikes) {
    if (spike.x === x && spike.y === y && spikeIsUp(spike)) hurtPlayer('Spikes spring up underfoot');
  }
  for (const foe of [...m.sentinels, ...m.wraiths]) {
    if (foe.x === x && foe.y === y) hurtPlayer('A guardian catches you');
  }
}

export function spikeIsUp(spike) {
  return ((state.time * 0.55 + spike.phase) % 1) < 0.45;
}

export function usePickaxe() {
  if (state.screen !== 'playing') return false;
  const p = state.player;
  const d = DIRS[p.facing];
  return breakWallAt(p.x + d.dx, p.y + d.dy);
}

// Would breaking this wall slip past a still-locked door? True when the floor on
// two sides of the wall lies in different door-components (shut doors solid) —
// the same barrier rule braid loops, portals and gates are placed by. Once the
// door is opened its components merge and the wall becomes breakable.
export function breakWouldBypassDoor(x, y) {
  const m = state.maze;
  const shut = new Set(m.doors.filter((d) => !d.open).map((d) => cellKey(d.x, d.y)));
  if (!shut.size) return false;
  const comp = doorComponents(m, shut);
  const sides = new Set();
  for (const d of DIRS) {
    const nx = x + d.dx;
    const ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= m.cols || ny >= m.rows) continue;
    const id = comp.get(cellKey(nx, ny));
    if (id !== undefined) sides.add(id);
  }
  return sides.size > 1;
}

export function breakWallAt(x, y) {
  const m = state.maze;
  if (x <= 0 || y <= 0 || x >= m.cols - 1 || y >= m.rows - 1) {
    say('The outer wall will not budge. Face an inner wall and press F.');
    sfx.locked();
    return false;
  }
  if (gateAt(x, y)) {
    say('The iron gate will not break — throw its lever instead.');
    sfx.locked();
    return false;
  }
  if (m.walls[y * m.cols + x] !== 1) {
    say('No wall there to break — face a wall and press F.');
    sfx.locked();
    return false;
  }
  if (state.pickaxes <= 0) {
    say('No pickaxe charges left. Find another pickaxe.');
    sfx.locked();
    return false;
  }
  if (breakWouldBypassDoor(x, y)) {
    say('The wall holds fast: breaking here would slip past a locked door. Find its key.');
    sfx.locked();
    state.shake = Math.max(state.shake, 0.12);
    return false;
  }
  state.pickaxes -= 1;
  m.walls[y * m.cols + x] = 0;
  state.explored.add(cellKey(x, y));
  state.shake = 0.25;
  sfx.breakWall();
  say('Crack! You break through the wall — your own shortcut.');
  awardFeat(5);
  return true;
}

export function useCompass() {
  if (state.screen !== 'playing') return false;
  if (state.compassCharges <= 0) {
    say('The compass is spent. Find a compass charge.');
    sfx.locked();
    return false;
  }
  const m = state.maze;
  let path = pathTo(m.exit.x, m.exit.y);
  if (!path) {
    const key = m.keys.find((k) => !k.taken);
    if (key) path = pathTo(key.x, key.y);
  }
  if (!path) {
    say('The compass needle spins — a locked door bars the way.');
    return false;
  }
  state.compassCharges -= 1;
  state.compassPath = path.slice(1, 15);
  state.compassTimer = 4;
  sfx.compass();
  say('The compass glows: follow the golden steps.');
  awardFeat(8);
  return true;
}

function moveFoeToward(foe, tx, ty) {
  const path = bfsPath(state.maze, foe.x, foe.y, tx, ty, (x, y) => isPassable(x, y, true));
  if (path && path.length > 1) {
    foe.x = path[1][0];
    foe.y = path[1][1];
  }
}

function foeTick() {
  const m = state.maze;
  const p = state.player;
  for (const sentinel of m.sentinels) {
    if (!sentinel.path.length || sentinel.step >= sentinel.path.length) {
      const target = sentinel.dir > 0 ? [sentinel.bx, sentinel.by] : [sentinel.ax, sentinel.ay];
      sentinel.path = bfsPath(m, sentinel.x, sentinel.y, target[0], target[1], (x, y) => isPassable(x, y, true)) || [];
      sentinel.step = 1;
      sentinel.dir *= -1;
    }
    if (sentinel.path[sentinel.step]) {
      sentinel.x = sentinel.path[sentinel.step][0];
      sentinel.y = sentinel.path[sentinel.step][1];
      sentinel.step += 1;
    }
    if (sentinel.x === p.x && sentinel.y === p.y) hurtPlayer('The Patrol Sentinel bumps you');
  }
  for (const wraith of m.wraiths) {
    const dist = Math.abs(wraith.x - p.x) + Math.abs(wraith.y - p.y);
    if (dist <= 10) moveFoeToward(wraith, p.x, p.y);
    if (wraith.x === p.x && wraith.y === p.y) hurtPlayer('The Chaser Wraith touches you');
  }
  for (const turret of m.turrets) {
    turret.cooldown -= 0.45;
    const aligned = turret.x === p.x || turret.y === p.y;
    if (turret.cooldown <= 0 && aligned) {
      const dx = Math.sign(p.x - turret.x);
      const dy = Math.sign(p.y - turret.y);
      const sx = turret.x + dx;
      const sy = turret.y + dy;
      turret.cooldown = 2.4;
      if (sx === p.x && sy === p.y) {
        // Point blank: the bolt starts on the keeper's own cell and hits at once.
        sfx.arrow();
        hurtPlayer('A turret arrow finds you');
      } else if (isPassable(sx, sy, true)) {
        state.arrows.push({ x: sx, y: sy, dx, dy, timer: 0 });
        sfx.arrow();
      }
      // A wall, shut door or gate right beside the turret swallows the shot.
    } else if (turret.cooldown <= 0) {
      turret.cooldown = 0.5;
    }
  }
}

export function updateWorld(dt) {
  if (state.messageTimer > 0) state.messageTimer -= dt;
  if (state.toastTimer > 0) state.toastTimer -= dt;
  if (state.hurtFlash > 0) state.hurtFlash -= dt;
  if (state.shake > 0) state.shake -= dt;
  if (state.screen !== 'playing') return;
  state.time += dt;
  if (state.mode === 'trial') {
    state.timeLeft = Math.max(0, state.maze.parTime - state.time);
    if (state.timeLeft <= 0) {
      loseRun('The par clock ran out — the lantern dies.');
      return;
    }
  }
  if (state.invuln > 0) state.invuln -= dt;
  if (state.compassTimer > 0) {
    state.compassTimer -= dt;
    if (state.compassTimer <= 0) state.compassPath = [];
  }
  // Player step animation, then queued keys / click-path steps.
  if (state.anim) {
    state.anim.t += dt;
    const k = Math.min(1, state.anim.t / state.anim.dur);
    state.player.px = state.anim.fx + (state.anim.tx - state.anim.fx) * k;
    state.player.py = state.anim.fy + (state.anim.ty - state.anim.fy) * k;
    if (k >= 1) state.anim = null;
  }
  if (!state.anim && state.screen === 'playing') {
    if (state.moveQueue.length) {
      tryStep(state.moveQueue.shift());
    } else if (state.clickPath.length) {
      const [nx, ny] = state.clickPath[0];
      const dx = nx - state.player.x;
      const dy = ny - state.player.y;
      const dir = DIRS.findIndex((d) => d.dx === dx && d.dy === dy);
      state.clickPath.shift();
      if (dir >= 0 && !tryStep(dir)) state.clickPath = [];
    }
  }
  // Foes move on a beat that quickens in deeper realms.
  state.foeTimer += dt;
  const beat = state.fast ? 10 : Math.max(0.34, 0.52 - state.spec.realm * 0.03);
  if (state.foeTimer >= beat) {
    state.foeTimer = 0;
    foeTick();
  }
  state.wispTimer += dt;
  if (state.wispTimer >= 0.8) {
    state.wispTimer = 0;
    for (const wisp of state.maze.wisps) {
      const options = DIRS
        .map((d) => [wisp.x + d.dx, wisp.y + d.dy])
        .filter(([x, y]) => isPassable(x, y, true));
      if (options.length) {
        // Wisps drift toward the lantern light.
        options.sort((a, b) =>
          (Math.abs(a[0] - state.player.x) + Math.abs(a[1] - state.player.y)) -
          (Math.abs(b[0] - state.player.x) + Math.abs(b[1] - state.player.y)));
        const pick = options[Math.random() < 0.7 ? 0 : options.length - 1];
        wisp.x = pick[0];
        wisp.y = pick[1];
      }
    }
    revealAroundPlayer();
  }
  // Spikes and crumbling floors.
  const p = state.player;
  for (const spike of state.maze.spikes) {
    if (spike.x === p.x && spike.y === p.y && spikeIsUp(spike)) hurtPlayer('Spikes spring up underfoot');
  }
  for (const crumble of state.maze.crumbles) {
    if (crumble.state === 'cracking') {
      crumble.timer -= dt;
      if (crumble.timer <= 0) { crumble.state = 'gone'; crumble.timer = 6; }
    } else if (crumble.state === 'gone') {
      crumble.timer -= dt;
      if (crumble.timer <= 0) crumble.state = 'solid';
    }
    if (crumble.state === 'gone' && crumble.x === p.x && crumble.y === p.y) {
      // Standing on it when it drops: scramble to the nearest solid neighbour.
      const escape = DIRS
        .map((d) => [p.x + d.dx, p.y + d.dy])
        .find(([x, y]) => isPassable(x, y));
      if (escape) {
        p.x = escape[0];
        p.y = escape[1];
        p.px = escape[0];
        p.py = escape[1];
        state.anim = null;
        state.clickPath = [];
        state.trail.push({ x: p.x, y: p.y });
        revealAroundPlayer();
      }
      hurtPlayer('The floor drops beneath you');
    }
  }
  // Arrows fly cell to cell.
  for (const arrow of state.arrows) {
    if (arrow.x === p.x && arrow.y === p.y) {
      arrow.dead = true;
      hurtPlayer('A turret arrow finds you');
      continue;
    }
    arrow.timer += dt;
    if (arrow.timer >= 0.09) {
      arrow.timer = 0;
      arrow.x += arrow.dx;
      arrow.y += arrow.dy;
      if (!isPassable(arrow.x, arrow.y, true)) arrow.dead = true;
      if (arrow.x === p.x && arrow.y === p.y) {
        arrow.dead = true;
        hurtPlayer('A turret arrow finds you');
      }
    }
  }
  state.arrows = state.arrows.filter((a) => !a.dead);
}

export function totalStars() { return state.stars.reduce((a, b) => a + b, 0); }

export function nextRun() {
  if (state.mode === 'campaign') {
    startRun('campaign', Math.min(35, state.levelIndex + 1));
  } else if (state.mode === 'endless') {
    startRun('endless', 0, state.depth + 1);
  } else if (state.mode === 'trial') {
    startRun('trial', Math.floor(Math.random() * 36));
  } else {
    startRun('daily');
  }
}
