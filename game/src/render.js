// Drawing: the maze board with its lantern-lit fog, the filling minimap, the HUD
// (clock, steps, gems, hearts, tools), and every screen — title, the 36-maze atlas,
// pause, help, win and lose. All art is canvas shapes; there are no image files.

import { GAME_TITLE, GAME_TAGLINE, REALMS, LEVELS, TOOLS, FOES, MODES, FEATS, KEY_COLORS, VIEW, BOARD, PANEL } from './config.js';
import { state, mappedPercent, totalStars, spikeIsUp, lanternRadius } from './world.js';
import { cellKey } from './maze.js';
import { isMuted } from './sounds.js';

export const buttons = []; // {x,y,w,h,label,action} rebuilt every frame for mouse clicks

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function panel(ctx, x, y, w, h, fill = 'rgba(10,18,24,0.82)') {
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,207,77,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#fff7e0', align = 'left', weight = 700) {
  ctx.font = weight + ' ' + size + 'px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function fmtTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function drawButton(ctx, x, y, w, h, label, action, accent = '#ffb340') {
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = 'rgba(20,34,44,0.92)';
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, 19, '#fff7e0', 'center', 800);
  buttons.push({ x, y, w, h, label, action });
}

function drawStar(ctx, cx, cy, r, filled) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = filled ? '#ffd166' : 'rgba(255,255,255,0.18)';
  ctx.fill();
  ctx.strokeStyle = filled ? '#b8860b' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawGem(ctx, cx, cy, r, color = '#37e0c8') {
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r * 0.75, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r * 0.75, cy);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.75, cy);
  ctx.lineTo(cx + r * 0.75, cy);
  ctx.strokeStyle = 'rgba(0,60,60,0.35)';
  ctx.stroke();
}

function drawKeyIcon(ctx, cx, cy, r, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, r * 0.32);
  ctx.beginPath();
  ctx.arc(cx - r * 0.35, cy, r * 0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.1, cy);
  ctx.lineTo(cx + r, cy);
  ctx.moveTo(cx + r * 0.65, cy);
  ctx.lineTo(cx + r * 0.65, cy + r * 0.55);
  ctx.moveTo(cx + r, cy);
  ctx.lineTo(cx + r, cy + r * 0.7);
  ctx.stroke();
}

function drawHeart(ctx, cx, cy, r, filled) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.85);
  ctx.bezierCurveTo(cx - r * 1.3, cy, cx - r * 0.7, cy - r, cx, cy - r * 0.35);
  ctx.bezierCurveTo(cx + r * 0.7, cy - r, cx + r * 1.3, cy, cx, cy + r * 0.85);
  ctx.fillStyle = filled ? '#ff5d73' : 'rgba(255,255,255,0.15)';
  ctx.fill();
}

function background(ctx, realm) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, realm ? realm.sky : '#0d2233');
  grad.addColorStop(1, '#08141d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Drifting lantern motes / stars, fixed pattern so screenshots are stable.
  ctx.fillStyle = 'rgba(255,214,130,0.5)';
  for (let i = 0; i < 70; i++) {
    const x = (i * 173) % VIEW.w;
    const y = (i * 97) % VIEW.h;
    ctx.globalAlpha = 0.25 + ((i * 37) % 10) / 18;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

export function boardGeometry() {
  const m = state.maze;
  const cell = Math.floor(Math.min(BOARD.w / m.cols, BOARD.h / m.rows));
  const w = cell * m.cols;
  const h = cell * m.rows;
  return { cell, x: BOARD.x + (BOARD.w - w) / 2, y: BOARD.y + (BOARD.h - h) / 2, w, h };
}

function drawMaze(ctx) {
  const m = state.maze;
  const realm = REALMS[state.spec.realm];
  const g = boardGeometry();
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * 8 * state.shake : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * 8 * state.shake : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  panel(ctx, g.x - 10, g.y - 10, g.w + 20, g.h + 20, 'rgba(6,12,16,0.9)');
  const seen = (x, y) => state.explored.has(cellKey(x, y));
  for (let y = 0; y < m.rows; y++) {
    for (let x = 0; x < m.cols; x++) {
      const px = g.x + x * g.cell;
      const py = g.y + y * g.cell;
      const wall = m.walls[y * m.cols + x] === 1;
      const lit = seen(x, y) || seen(x + 1, y) || seen(x - 1, y) || seen(x, y + 1) || seen(x, y - 1);
      if (wall) {
        ctx.fillStyle = lit ? realm.wall : realm.fog;
        ctx.fillRect(px, py, g.cell, g.cell);
        if (lit) {
          ctx.fillStyle = realm.wallTop;
          ctx.fillRect(px + 1, py + 1, g.cell - 2, Math.max(3, g.cell * 0.28));
          ctx.fillStyle = 'rgba(0,0,0,0.18)';
          ctx.fillRect(px + 1, py + g.cell - 4, g.cell - 2, 3);
        }
      } else {
        ctx.fillStyle = seen(x, y) ? ((x + y) % 2 ? realm.floorA : realm.floorB) : realm.fog;
        ctx.fillRect(px, py, g.cell, g.cell);
        if (!seen(x, y)) {
          ctx.fillStyle = 'rgba(255,255,255,0.05)';
          ctx.fillRect(px, py, g.cell, g.cell);
        }
      }
    }
  }
  const cx = (x) => g.x + (x + 0.5) * g.cell;
  const cy = (y) => g.y + (y + 0.5) * g.cell;
  // Breadcrumb thread: the golden trail of your last steps.
  ctx.strokeStyle = 'rgba(245,179,1,0.85)';
  ctx.lineWidth = Math.max(2, g.cell * 0.12);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  state.trail.forEach((t, i) => {
    const prev = state.trail[i - 1];
    if (i === 0 || Math.abs(t.x - prev.x) + Math.abs(t.y - prev.y) > 1) ctx.moveTo(cx(t.x), cy(t.y));
    else ctx.lineTo(cx(t.x), cy(t.y));
  });
  ctx.stroke();
  // Compass hint path.
  if (state.compassPath.length) {
    for (const [x, y] of state.compassPath) {
      ctx.beginPath();
      ctx.arc(cx(x), cy(y), g.cell * 0.18, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd166';
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.stroke();
    }
  }
  // Exit gate: always marked by its beacon, even through fog.
  const ex = cx(m.exit.x);
  const ey = cy(m.exit.y);
  const pulse = 0.75 + Math.sin(performance.now() / 280) * 0.25;
  const glow = ctx.createRadialGradient(ex, ey, 2, ex, ey, g.cell * 2.2);
  glow.addColorStop(0, 'rgba(255,209,102,' + 0.75 * pulse + ')');
  glow.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(ex - g.cell * 2.2, ey - g.cell * 2.2, g.cell * 4.4, g.cell * 4.4);
  ctx.fillStyle = '#8a5a00';
  ctx.fillRect(ex - g.cell * 0.42, ey - g.cell * 0.46, g.cell * 0.84, g.cell * 0.92);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(ex - g.cell * 0.32, ey - g.cell * 0.38, g.cell * 0.64, g.cell * 0.8);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.moveTo(ex, ey - g.cell * 0.3);
  ctx.lineTo(ex + g.cell * 0.2, ey + g.cell * 0.05);
  ctx.lineTo(ex - g.cell * 0.2, ey + g.cell * 0.05);
  ctx.closePath();
  ctx.fill();
  text(ctx, 'EXIT', ex, ey + g.cell * 0.28, Math.max(9, g.cell * 0.34), '#5a3a00', 'center', 900);
  // Start marker.
  ctx.strokeStyle = 'rgba(46,155,230,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx(m.start.x), cy(m.start.y), g.cell * 0.3, 0, Math.PI * 2);
  ctx.stroke();

  for (const door of m.doors) {
    if (!seen(door.x, door.y) && !seen(door.x + 1, door.y) && !seen(door.x - 1, door.y) && !seen(door.x, door.y + 1) && !seen(door.x, door.y - 1)) continue;
    const px = g.x + door.x * g.cell;
    const py = g.y + door.y * g.cell;
    const c = KEY_COLORS[door.color];
    ctx.fillStyle = door.open ? 'rgba(120,90,40,0.35)' : c.dark;
    ctx.fillRect(px + 2, py + 2, g.cell - 4, g.cell - 4);
    if (!door.open) {
      ctx.fillStyle = c.main;
      for (let i = 0; i < 3; i++) ctx.fillRect(px + 4 + i * (g.cell - 8) / 3, py + 3, 3, g.cell - 6);
      drawKeyIcon(ctx, cx(door.x), cy(door.y), g.cell * 0.3, '#fff');
    }
  }
  for (const gate of m.gates) {
    const px = g.x + gate.x * g.cell;
    const py = g.y + gate.y * g.cell;
    ctx.fillStyle = gate.open ? 'rgba(160,170,180,0.25)' : '#4a5560';
    ctx.fillRect(px + 1, py + 1, g.cell - 2, g.cell - 2);
    if (!gate.open) {
      ctx.strokeStyle = '#c8d2da';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(px + 4, py + 5 + i * (g.cell - 10) / 2);
        ctx.lineTo(px + g.cell - 4, py + 5 + i * (g.cell - 10) / 2);
        ctx.stroke();
      }
    }
  }
  for (const crumble of m.crumbles) {
    if (!seen(crumble.x, crumble.y)) continue;
    const px = g.x + crumble.x * g.cell;
    const py = g.y + crumble.y * g.cell;
    ctx.fillStyle = crumble.state === 'gone' ? '#10181f' : crumble.state === 'cracking' ? '#b09a72' : '#cbb98d';
    ctx.fillRect(px + 2, py + 2, g.cell - 4, g.cell - 4);
    ctx.strokeStyle = 'rgba(60,40,20,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px + 4, py + 4);
    ctx.lineTo(cx(crumble.x), cy(crumble.y));
    ctx.lineTo(px + g.cell - 4, py + 6);
    ctx.moveTo(cx(crumble.x), cy(crumble.y));
    ctx.lineTo(px + 6, py + g.cell - 4);
    ctx.stroke();
  }
  for (const spike of m.spikes) {
    if (!seen(spike.x, spike.y)) continue;
    const px = g.x + spike.x * g.cell;
    const py = g.y + spike.y * g.cell;
    const up = spikeIsUp(spike);
    ctx.fillStyle = up ? '#d7dee6' : 'rgba(120,130,140,0.55)';
    for (let i = 0; i < 3; i++) {
      const bx = px + 4 + i * (g.cell - 8) / 3;
      ctx.beginPath();
      ctx.moveTo(bx, py + g.cell - 4);
      ctx.lineTo(bx + (g.cell - 8) / 6, py + (up ? 4 : g.cell * 0.55));
      ctx.lineTo(bx + (g.cell - 8) / 3, py + g.cell - 4);
      ctx.closePath();
      ctx.fill();
    }
  }
  for (const portal of m.portals) {
    for (const [x, y] of [[portal.ax, portal.ay], [portal.bx, portal.by]]) {
      if (!seen(x, y)) continue;
      ctx.strokeStyle = portal.hue ? '#ff7ac8' : '#37e0c8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx(x), cy(y), g.cell * 0.36, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx(x), cy(y), g.cell * 0.22, 0.6, Math.PI * 1.5);
      ctx.stroke();
    }
  }
  for (const lever of m.levers) {
    if (!seen(lever.x, lever.y)) continue;
    const px = cx(lever.x);
    const py = cy(lever.y);
    ctx.fillStyle = '#6b4a1f';
    ctx.fillRect(px - g.cell * 0.3, py + g.cell * 0.18, g.cell * 0.6, g.cell * 0.18);
    ctx.strokeStyle = '#d9a441';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(px, py + g.cell * 0.2);
    ctx.lineTo(px + (lever.on ? 1 : -1) * g.cell * 0.3, py - g.cell * 0.34);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px + (lever.on ? 1 : -1) * g.cell * 0.3, py - g.cell * 0.36, g.cell * 0.13, 0, Math.PI * 2);
    ctx.fillStyle = '#e63950';
    ctx.fill();
  }
  for (const gem of m.gems) {
    if (gem.taken || !seen(gem.x, gem.y)) continue;
    drawGem(ctx, cx(gem.x), cy(gem.y), g.cell * 0.3);
  }
  for (const key of m.keys) {
    if (key.taken || !seen(key.x, key.y)) continue;
    ctx.beginPath();
    ctx.arc(cx(key.x), cy(key.y), g.cell * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,240,200,0.85)';
    ctx.fill();
    drawKeyIcon(ctx, cx(key.x), cy(key.y), g.cell * 0.34, KEY_COLORS[key.color].dark);
  }
  const pickupStyle = {
    oil: ['#ffb340', 'OIL'], pickaxe: ['#c8d2da', 'PICK'], compass: ['#ffd166', 'Q'],
    heart: ['#ff5d73', '+HP'], boots: ['#7ac74f', 'BOOT'], shield: ['#2e9be6', 'SHLD'],
  };
  for (const pickup of m.pickups) {
    if (pickup.taken || !seen(pickup.x, pickup.y)) continue;
    const [color, label] = pickupStyle[pickup.kind];
    ctx.beginPath();
    ctx.arc(cx(pickup.x), cy(pickup.y), g.cell * 0.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(12,22,30,0.88)';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
    if (pickup.kind === 'heart') drawHeart(ctx, cx(pickup.x), cy(pickup.y), g.cell * 0.24, true);
    else text(ctx, label, cx(pickup.x), cy(pickup.y) + 1, Math.max(8, g.cell * 0.3), color, 'center', 900);
  }
  // Foes.
  for (const sentinel of m.sentinels) {
    if (!seen(sentinel.x, sentinel.y)) continue;
    const px = cx(sentinel.x);
    const py = cy(sentinel.y);
    ctx.fillStyle = '#37424e';
    rr(ctx, px - g.cell * 0.34, py - g.cell * 0.34, g.cell * 0.68, g.cell * 0.68, 6);
    ctx.fill();
    ctx.strokeStyle = '#ffb340';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, py, g.cell * 0.17, 0, Math.PI * 2);
    ctx.fillStyle = '#ffcf4d';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, py, g.cell * 0.08, 0, Math.PI * 2);
    ctx.fillStyle = '#20160a';
    ctx.fill();
  }
  for (const wraith of m.wraiths) {
    if (!seen(wraith.x, wraith.y)) continue;
    const px = cx(wraith.x);
    const py = cy(wraith.y);
    ctx.fillStyle = 'rgba(190,220,255,0.92)';
    ctx.beginPath();
    ctx.arc(px, py - g.cell * 0.08, g.cell * 0.34, Math.PI, 0);
    ctx.lineTo(px + g.cell * 0.34, py + g.cell * 0.36);
    ctx.lineTo(px + g.cell * 0.12, py + g.cell * 0.2);
    ctx.lineTo(px, py + g.cell * 0.36);
    ctx.lineTo(px - g.cell * 0.12, py + g.cell * 0.2);
    ctx.lineTo(px - g.cell * 0.34, py + g.cell * 0.36);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#14283d';
    ctx.beginPath();
    ctx.arc(px - g.cell * 0.13, py - g.cell * 0.1, g.cell * 0.06, 0, Math.PI * 2);
    ctx.arc(px + g.cell * 0.13, py - g.cell * 0.1, g.cell * 0.06, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const wisp of m.wisps) {
    if (!seen(wisp.x, wisp.y)) continue;
    const px = cx(wisp.x);
    const py = cy(wisp.y);
    ctx.fillStyle = 'rgba(200,215,230,0.55)';
    for (const [ox, oy, r] of [[-0.16, 0.05, 0.26], [0.14, -0.06, 0.3], [0, 0.14, 0.24]]) {
      ctx.beginPath();
      ctx.arc(px + ox * g.cell, py + oy * g.cell, r * g.cell, 0, Math.PI * 2);
      ctx.fill();
    }
    text(ctx, 'FOG', px, py + 1, Math.max(8, g.cell * 0.26), '#24404f', 'center', 900);
  }
  for (const turret of m.turrets) {
    if (!seen(turret.x, turret.y)) continue;
    const px = cx(turret.x);
    const py = cy(turret.y);
    ctx.fillStyle = '#5a3d2a';
    ctx.beginPath();
    ctx.arc(px, py, g.cell * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffb340';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, '>>', px, py + 1, Math.max(10, g.cell * 0.36), '#ffd166', 'center', 900);
  }
  for (const arrow of state.arrows) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx(arrow.x) - arrow.dx * g.cell * 0.3, cy(arrow.y) - arrow.dy * g.cell * 0.3);
    ctx.lineTo(cx(arrow.x) + arrow.dx * g.cell * 0.3, cy(arrow.y) + arrow.dy * g.cell * 0.3);
    ctx.stroke();
  }
  // The lantern keeper.
  const p = state.player;
  const px = cx(p.px);
  const py = cy(p.py);
  const lanternGlow = ctx.createRadialGradient(px, py, 4, px, py, g.cell * (lanternRadius() + 0.6));
  lanternGlow.addColorStop(0, 'rgba(255,190,80,0.34)');
  lanternGlow.addColorStop(1, 'rgba(255,190,80,0)');
  ctx.fillStyle = lanternGlow;
  ctx.fillRect(px - g.cell * 5, py - g.cell * 5, g.cell * 10, g.cell * 10);
  if (state.shield) {
    ctx.strokeStyle = 'rgba(46,155,230,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, g.cell * 0.52, 0, Math.PI * 2);
    ctx.stroke();
  }
  const blink = state.invuln > 0 && Math.floor(performance.now() / 110) % 2 === 0;
  ctx.globalAlpha = blink ? 0.45 : 1;
  ctx.fillStyle = '#b33a2b';
  ctx.beginPath();
  ctx.moveTo(px, py - g.cell * 0.46);
  ctx.lineTo(px + g.cell * 0.36, py + g.cell * 0.42);
  ctx.lineTo(px - g.cell * 0.36, py + g.cell * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px, py - g.cell * 0.2, g.cell * 0.21, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd9b3';
  ctx.fill();
  ctx.fillStyle = '#7a2418';
  ctx.beginPath();
  ctx.arc(px, py - g.cell * 0.3, g.cell * 0.22, Math.PI, 0);
  ctx.fill();
  // Held lantern, offset toward facing.
  const lx = px + g.cell * 0.42;
  const ly = py + g.cell * 0.08;
  ctx.fillStyle = '#3a2a12';
  ctx.fillRect(lx - 5, ly - 8, 10, 15);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(lx - 3, ly - 5, 6, 9);
  ctx.globalAlpha = 1;
  ctx.restore();
  if (state.hurtFlash > 0) {
    ctx.fillStyle = 'rgba(220,40,50,' + Math.min(0.32, state.hurtFlash) + ')';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
}

function drawMinimap(ctx) {
  const m = state.maze;
  const realm = REALMS[state.spec.realm];
  panel(ctx, PANEL.x, PANEL.y, PANEL.w, 300);
  text(ctx, 'MAP — filling as you walk', PANEL.x + 18, PANEL.y + 24, 15, '#ffd166', 'left', 900);
  text(ctx, mappedPercent() + '%', PANEL.x + PANEL.w - 18, PANEL.y + 24, 17, '#fff7e0', 'right', 900);
  const cell = Math.min((PANEL.w - 36) / m.cols, 232 / m.rows);
  const ox = PANEL.x + (PANEL.w - cell * m.cols) / 2;
  const oy = PANEL.y + 48;
  ctx.fillStyle = '#0a161f';
  ctx.fillRect(ox - 4, oy - 4, cell * m.cols + 8, cell * m.rows + 8);
  for (let y = 0; y < m.rows; y++) {
    for (let x = 0; x < m.cols; x++) {
      if (!state.explored.has(cellKey(x, y))) continue;
      ctx.fillStyle = m.walls[y * m.cols + x] === 1 ? realm.wallTop : '#e8d5a4';
      ctx.fillRect(ox + x * cell, oy + y * cell, Math.max(1, cell - 0.5), Math.max(1, cell - 0.5));
    }
  }
  const dot = (x, y, color, r = 4) => {
    ctx.beginPath();
    ctx.arc(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1;
    ctx.stroke();
  };
  for (const key of m.keys) if (!key.taken && state.explored.has(cellKey(key.x, key.y))) dot(key.x, key.y, KEY_COLORS[key.color].main, 4);
  for (const gem of m.gems) if (!gem.taken && state.explored.has(cellKey(gem.x, gem.y))) dot(gem.x, gem.y, '#37e0c8', 3);
  drawStar(ctx, ox + (m.exit.x + 0.5) * cell, oy + (m.exit.y + 0.5) * cell, 8, true);
  text(ctx, 'EXIT', ox + (m.exit.x + 0.5) * cell, oy + (m.exit.y + 0.5) * cell - 16, 11, '#ffd166', 'center', 900);
  dot(state.player.x, state.player.y, '#ff5d3a', 5.5);
}

function drawSidePanel(ctx) {
  drawMinimap(ctx);
  const y = PANEL.y + 314;
  panel(ctx, PANEL.x, y, PANEL.w, 306);
  const realm = REALMS[state.spec.realm];
  text(ctx, state.spec.name, PANEL.x + 18, y + 26, 22, '#fff7e0', 'left', 900);
  text(ctx, realm.name + ' · ' + realm.sub, PANEL.x + 18, y + 52, 14, '#cfe3ee', 'left', 600);
  text(ctx, 'GOAL: reach the golden EXIT gate', PANEL.x + 18, y + 80, 16, '#ffd166', 'left', 900);
  let ty = y + 106;
  const row = (label, value, color = '#fff7e0') => {
    text(ctx, label, PANEL.x + 18, ty, 16, '#cfe3ee', 'left', 700);
    text(ctx, value, PANEL.x + PANEL.w - 18, ty, 17, color, 'right', 900);
    ty += 25;
  };
  row('Keys held', state.keysHeld.reduce((a, b) => a + b, 0) + '  (doors left ' + state.maze.doors.filter((d) => !d.open).length + ')');
  row('Pickaxe [F]', String(state.pickaxes));
  row('Compass [Q]', String(state.compassCharges));
  row('Boots / Shield', (state.boots ? 'SWIFT ' : '— ') + (state.shield ? 'AEGIS' : ''));
  row('Par (both)', '≤' + state.maze.parSteps + ' steps · ≤' + fmtTime(state.maze.parTime));
  row('Stars (campaign)', totalStars() + ' / 108');
  // Bottom hints end at y+278, 28px clear of the panel's bottom edge (y+306).
  text(ctx, 'WASD/arrows or click a corridor to walk', PANEL.x + 18, ty + 2, 14, '#9fb8c8', 'left', 600);
  text(ctx, 'F break wall · Q compass · P pause · R restart', PANEL.x + 18, ty + 22, 14, '#9fb8c8', 'left', 600);
  if (state.messageTimer > 0 && state.message) {
    panel(ctx, 16, 652, 884, 44, 'rgba(20,34,44,0.94)');
    text(ctx, state.message, 36, 675, 18, '#ffd166', 'left', 800);
  }
}

function drawHud(ctx) {
  panel(ctx, 16, 12, VIEW.w - 32, 60);
  const realm = REALMS[state.spec.realm];
  text(ctx, GAME_TITLE, 34, 42, 25, '#ffd166', 'left', 900);
  text(ctx, state.mode === 'campaign'
    ? 'Maze ' + (state.levelIndex + 1) + '/36 · ' + realm.name
    : state.mode === 'endless' ? 'Endless Depths · Depth ' + state.depth
    : state.mode === 'trial' ? 'Time Trial · ' + state.spec.name
    : 'Daily Maze · ' + state.dailyLabel, 300, 42, 17, '#fff7e0', 'left', 800);
  const clock = state.mode === 'trial' ? state.timeLeft : state.time;
  text(ctx, (state.mode === 'trial' ? 'LEFT ' : 'TIME ') + fmtTime(clock), 585, 42, 23,
    state.mode === 'trial' && clock < 10 ? '#ff5d73' : '#fff7e0', 'left', 900);
  text(ctx, 'STEPS ' + state.steps, 735, 42, 23, '#fff7e0', 'left', 900);
  drawGem(ctx, 888, 42, 12);
  text(ctx, state.gemsGot + '/' + state.maze.gems.length, 906, 42, 22, '#fff7e0', 'left', 900);
  for (let i = 0; i < 5; i++) drawHeart(ctx, 972 + i * 25, 42, 11, i < state.hearts);
  text(ctx, 'SCORE ' + state.score, VIEW.w - 34, 42, 20, '#ffd166', 'right', 900);
}

function drawToast(ctx) {
  if (state.toastTimer > 0 && state.toast) {
    panel(ctx, VIEW.w / 2 - 220, 84, 440, 44, 'rgba(58,42,8,0.95)');
    text(ctx, '★ ' + state.toast, VIEW.w / 2, 107, 19, '#ffd166', 'center', 900);
  }
}

function drawTitle(ctx) {
  background(ctx, REALMS[0]);
  // A decorative mini maze behind the title, drawn from a real generated layout.
  if (state.maze) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    drawMaze(ctx);
    ctx.restore();
  }
  panel(ctx, 240, 54, 800, 612, 'rgba(8,20,28,0.92)');
  text(ctx, GAME_TITLE, VIEW.w / 2, 116, 64, '#ffd166', 'center', 900);
  text(ctx, 'Carry the lantern. Fill the map. Find the golden gate.', VIEW.w / 2, 162, 21, '#fff7e0', 'center', 700);
  text(ctx, GAME_TAGLINE, VIEW.w / 2, 196, 19, '#9fe8d8', 'center', 900);
  text(ctx, '6 realms: Emberwood · Sunken Chapel · Thornwild · Clockvault · Frostcrypt · Starspire',
    VIEW.w / 2, 226, 16, '#cfe3ee', 'center', 700);
  MODES.forEach((mode, i) => {
    const y = 246 + i * 62;
    rr(ctx, 420, y, 440, 54, 10);
    ctx.fillStyle = 'rgba(20,34,44,0.92)';
    ctx.fill();
    ctx.strokeStyle = '#ffb340';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, (i + 1) + '  ' + mode.name, VIEW.w / 2, y + 19, 20, '#fff7e0', 'center', 900);
    text(ctx, mode.blurb, VIEW.w / 2, y + 41, 14, '#9fb8c8', 'center', 600);
    buttons.push({ x: 420, y, w: 440, h: 54, label: mode.name, action: 'mode:' + mode.id });
  });
  text(ctx, '9 TOOLS: Brass Keys · Lantern & Oil · Breadcrumb Thread · Pickaxe · Portal Pairs', VIEW.w / 2, 498, 15, '#9fe8d8', 'center', 800);
  text(ctx, 'Lever & Gate · Compass · Swift Boots · Aegis Shield', VIEW.w / 2, 520, 15, '#9fe8d8', 'center', 800);
  text(ctx, '6 FOES & TRAPS: Patrol Sentinels · Chaser Wraiths · Spike Traps · Crumbling Floors · Fog Wisps · Arrow Turrets',
    VIEW.w / 2, 542, 14, '#ff9db0', 'center', 800);
  drawButton(ctx, 420, 560, 210, 44, 'ATLAS (36 MAZES)', 'levels');
  drawButton(ctx, 650, 560, 210, 44, 'HOW TO PLAY', 'help');
  text(ctx, 'WASD / arrows / click to walk · F pickaxe · Q compass · P pause · M ' + (isMuted() ? 'unmute' : 'mute') +
    ' · Stars ' + totalStars() + '/108 · Feats ' + state.feats.size + '/24',
    VIEW.w / 2, 632, 15, '#cfe3ee', 'center', 700);
}

function drawLevels(ctx) {
  background(ctx, REALMS[2]);
  text(ctx, 'THE ATLAS — 36 MAZES · 6 REALMS · 108 STARS', VIEW.w / 2, 44, 34, '#ffd166', 'center', 900);
  text(ctx, 'Click a maze — or type its number (1–36) + Enter' +
    (state.atlasBuffer ? '  ·  typed: ' + state.atlasBuffer + '_' : '') +
    ' · stars: finish · under par · every gem · earned ' + totalStars() + '/108',
    VIEW.w / 2, 78, 17, '#fff7e0', 'center', 700);
  REALMS.forEach((realm, r) => {
    const y = 104 + r * 96;
    panel(ctx, 40, y, 1200, 86, 'rgba(8,20,28,0.88)');
    ctx.fillStyle = realm.wallTop;
    rr(ctx, 56, y + 14, 190, 58, 10);
    ctx.fill();
    text(ctx, realm.name, 151, y + 34, 19, '#ffffff', 'center', 900);
    text(ctx, 'realm ' + (r + 1) + ' of 6', 151, y + 58, 13, '#eaf6ff', 'center', 700);
    for (let slot = 0; slot < 6; slot++) {
      const level = LEVELS[r * 6 + slot];
      const x = 262 + slot * 160;
      rr(ctx, x, y + 10, 148, 66, 10);
      ctx.fillStyle = 'rgba(24,42,54,0.95)';
      ctx.fill();
      ctx.strokeStyle = realm.accent;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      const label = (level.index + 1) + '. ' + level.name;
      text(ctx, label, x + 74, y + 28, label.length > 19 ? 12 : 14, '#fff7e0', 'center', 800);
      for (let s = 0; s < 3; s++) drawStar(ctx, x + 48 + s * 26, y + 54, 10, s < state.stars[level.index]);
      buttons.push({ x, y: y + 10, w: 148, h: 66, label: level.name, action: 'level:' + level.index });
    }
  });
  drawButton(ctx, 530, 684 - 8, 220, 40, 'BACK (Esc)', 'title');
}

function drawHelp(ctx) {
  background(ctx, REALMS[1]);
  panel(ctx, 90, 40, 1100, 640, 'rgba(8,20,28,0.94)');
  text(ctx, 'HOW TO PLAY — 9 TOOLS, 6 FOES & TRAPS', VIEW.w / 2, 78, 32, '#ffd166', 'center', 900);
  text(ctx, 'Reach the golden EXIT gate. Your lantern fills the map as you walk; wrong turns cost time, steps and hearts.',
    VIEW.w / 2, 112, 17, '#fff7e0', 'center', 700);
  text(ctx, 'THE 9 ROUTE-CHANGING TOOLS', 140, 150, 19, '#9fe8d8', 'left', 900);
  TOOLS.forEach((tool, i) => {
    const y = 182 + i * 34;
    text(ctx, tool.name, 140, y, 17, '#fff7e0', 'left', 800);
    text(ctx, tool.key, 420, y, 15, '#ffd166', 'left', 800);
    text(ctx, tool.blurb, 590, y, 15, '#cfe3ee', 'left', 600);
  });
  text(ctx, 'THE 6 FOES & TRAPS', 140, 506, 19, '#ff9db0', 'left', 900);
  FOES.forEach((foe, i) => {
    const col = i % 2;
    const y = 538 + Math.floor(i / 2) * 34;
    text(ctx, foe.name + ' — ' + foe.blurb, 140 + col * 560, y, 15, '#fff7e0', 'left', 700);
  });
  text(ctx, '4 MODES: Campaign (36 mazes) · Endless Depths · Time Trial · Daily Maze',
    VIEW.w / 2, 634, 16, '#9fe8d8', 'center', 900);
  text(ctx, 'Move WASD/arrows/click · F pickaxe · Q compass · P/Esc pause · R restart · L atlas · M mute',
    VIEW.w / 2, 660, 16, '#ffd166', 'center', 800);
  drawButton(ctx, 1040, 56, 110, 40, 'BACK', 'back');
}

function drawEnd(ctx, won) {
  background(ctx, REALMS[state.spec.realm]);
  ctx.save();
  ctx.globalAlpha = 0.55;
  drawMaze(ctx);
  ctx.restore();
  drawHud(ctx);
  drawSidePanel(ctx);
  panel(ctx, 158, 150, 600, 420, 'rgba(8,20,28,0.95)');
  const r = state.lastResult;
  if (won) {
    text(ctx, 'THE GATE OPENS!', 458, 210, 44, '#ffd166', 'center', 900);
    text(ctx, state.spec.name + ' cleared', 458, 252, 21, '#fff7e0', 'center', 800);
    for (let s = 0; s < 3; s++) drawStar(ctx, 458 - 70 + s * 70, 312, 30, s < r.stars);
    text(ctx, r.stars + ' of 3 stars · finish + under par + every gem', 458, 350, 16, '#cfe3ee', 'center', 700);
  } else {
    text(ctx, 'THE LANTERN DIES', 458, 210, 44, '#ff8fa3', 'center', 900);
    text(ctx, r.reason, 458, 258, 19, '#fff7e0', 'center', 700);
    for (let s = 0; s < 3; s++) drawStar(ctx, 458 - 70 + s * 70, 312, 30, false);
  }
  text(ctx, 'Under par = ≤' + r.parSteps + ' steps AND ≤' + fmtTime(r.parTime) + ' · 3rd star = every gem',
    458, 376, 15, '#9fb8c8', 'center', 700);
  text(ctx, 'Time ' + fmtTime(r.time) + ' · Steps ' + r.steps + ' · Gems ' + state.gemsGot + '/' + state.maze.gems.length +
    ' · Map ' + mappedPercent() + '%', 458, 404, 20, '#fff7e0', 'center', 800);
  text(ctx, 'Score ' + r.score + ' · Campaign stars ' + totalStars() + '/108 · Feats ' + state.feats.size + '/24',
    458, 434, 18, '#ffd166', 'center', 800);
  drawButton(ctx, 248, 466, 200, 54, won ? 'NEXT MAZE ▸' : 'TRY AGAIN', 'next');
  drawButton(ctx, 468, 466, 200, 54, 'ATLAS (L)', 'levels');
  text(ctx, 'Enter = next · R = replay this maze · Esc = title', 458, 546, 15, '#9fb8c8', 'center', 700);
}

function drawPaused(ctx) {
  drawMaze(ctx);
  drawHud(ctx);
  drawSidePanel(ctx);
  ctx.fillStyle = 'rgba(4,10,14,0.62)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 440, 206, 400, 308, 'rgba(8,20,28,0.96)');
  text(ctx, 'PAUSED', VIEW.w / 2, 262, 42, '#ffd166', 'center', 900);
  text(ctx, state.spec.name + ' · ' + fmtTime(state.time) + ' · ' + state.steps + ' steps',
    VIEW.w / 2, 306, 17, '#fff7e0', 'center', 700);
  drawButton(ctx, 540, 330, 200, 50, 'RESUME (P)', 'resume');
  drawButton(ctx, 540, 392, 200, 50, 'RESTART (R)', 'restart');
  text(ctx, 'H help · L atlas · Esc resume', VIEW.w / 2, 476, 15, '#9fb8c8', 'center', 700);
}

export function render(ctx) {
  buttons.length = 0;
  if (state.screen === 'title') { drawTitle(ctx); return; }
  if (state.screen === 'levels') { drawLevels(ctx); return; }
  if (state.screen === 'help') { drawHelp(ctx); return; }
  background(ctx, REALMS[state.spec.realm]);
  if (state.screen === 'paused') { drawPaused(ctx); drawToast(ctx); return; }
  if (state.screen === 'win') { drawEnd(ctx, true); return; }
  if (state.screen === 'lose') { drawEnd(ctx, false); return; }
  drawMaze(ctx);
  drawHud(ctx);
  drawSidePanel(ctx);
  drawToast(ctx);
}
