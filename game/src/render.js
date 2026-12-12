// Canvas rendering for the tower: stone floor, brass walls with rivets,
// turning gears, the pendulum hazards, the lantern keeper, and the
// fill-as-you-walk tower map. All art is drawn in code — no image files.

import { key } from './maze.js';

const BRASS = '#d9a441';
const BRASS_DARK = '#8a5a1d';
const TEAL = '#39d0c4';
const INK = '#f3e5c3';

export function gearPath(ctx, cx, cy, radius, teeth, angle) {
  ctx.beginPath();
  const inner = radius * 0.78;
  for (let i = 0; i < teeth; i++) {
    const a = angle + (i / teeth) * Math.PI * 2;
    const step = (Math.PI * 2) / teeth;
    const pts = [
      [inner, a], [radius, a + step * 0.18], [radius, a + step * 0.46], [inner, a + step * 0.64],
    ];
    for (const [r, t] of pts) {
      const x = cx + Math.cos(t) * r, y = cy + Math.sin(t) * r;
      if (i === 0 && r === inner && t === a) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
  }
  ctx.closePath();
}

export function drawGear(ctx, cx, cy, radius, teeth, angle, fill, hole = '#171208') {
  gearPath(ctx, cx, cy, radius, teeth, angle);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = hole;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.13, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function cellRect(geom, x, y) {
  return { px: geom.ox + x * geom.cell, py: geom.oy + y * geom.cell, s: geom.cell };
}

export function boardGeometry(canvas, maze) {
  const pad = 26;
  const cell = Math.min((canvas.width - pad * 2) / maze.cols, (canvas.height - pad * 2) / maze.rows);
  return {
    cell,
    ox: (canvas.width - cell * maze.cols) / 2,
    oy: (canvas.height - cell * maze.rows) / 2,
  };
}

function drawBackdrop(ctx, canvas, time) {
  const g = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, 80, canvas.width / 2, canvas.height / 2, 620);
  g.addColorStop(0, '#2b2010');
  g.addColorStop(0.65, '#1a1308');
  g.addColorStop(1, '#0d0a05');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // A great clock face behind the maze, hands creeping with real time.
  const cx = canvas.width / 2, cy = canvas.height / 2, r = 252;
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(cx, cy, r - 16, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const long = i % 5 === 0;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - (long ? 30 : 22)), cy + Math.sin(a) * (r - (long ? 30 : 22)));
    ctx.lineTo(cx + Math.cos(a) * (r - 16), cy + Math.sin(a) * (r - 16));
    ctx.lineWidth = long ? 3 : 1.2;
    ctx.stroke();
  }
  const minute = (time / 60000) % 1, hour = (time / 3600000) % 1;
  ctx.lineCap = 'round';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(hour * Math.PI * 2 - Math.PI / 2) * r * 0.5, cy + Math.sin(hour * Math.PI * 2 - Math.PI / 2) * r * 0.5); ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(minute * Math.PI * 2 - Math.PI / 2) * r * 0.78, cy + Math.sin(minute * Math.PI * 2 - Math.PI / 2) * r * 0.78); ctx.stroke();
  ctx.restore();
  drawGear(ctx, 52, 52, 34, 10, time / 2400, 'rgba(138,90,29,.55)', '#120d05');
  drawGear(ctx, canvas.width - 52, 52, 27, 9, -time / 1900, 'rgba(138,90,29,.5)', '#120d05');
  drawGear(ctx, 52, canvas.height - 52, 27, 9, -time / 2100, 'rgba(57,208,196,.28)', '#120d05');
  drawGear(ctx, canvas.width - 52, canvas.height - 52, 34, 11, time / 2600, 'rgba(138,90,29,.55)', '#120d05');
}

function drawFloor(ctx, geom, state) {
  const { maze, visited } = state;
  for (let x = 0; x < maze.cols; x++) {
    for (let y = 0; y < maze.rows; y++) {
      const { px, py, s } = cellRect(geom, x, y);
      const walked = visited.has(key(x, y));
      ctx.fillStyle = (x + y) % 2 === 0
        ? (walked ? '#3d2c12' : '#2a1e0e')
        : (walked ? '#35270f' : '#241a0b');
      ctx.fillRect(px, py, s, s);
      if (walked) {
        ctx.fillStyle = 'rgba(217,164,65,.13)';
        ctx.fillRect(px + 2, py + 2, s - 4, s - 4);
      }
    }
  }
}

function drawWalls(ctx, geom, state) {
  const { maze } = state;
  ctx.lineCap = 'square';
  for (let x = 0; x < maze.cols; x++) {
    for (let y = 0; y < maze.rows; y++) {
      const { px, py, s } = cellRect(geom, x, y);
      const w = maze.walls[x][y];
      const seg = (x1, y1, x2, y2) => {
        ctx.strokeStyle = '#0a0703';
        ctx.lineWidth = Math.max(5, s * 0.17);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = BRASS_DARK;
        ctx.lineWidth = Math.max(3, s * 0.11);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = 'rgba(240,195,92,.75)';
        ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(x1, y1 - 1.4); ctx.lineTo(x2, y2 - 1.4); ctx.stroke();
      };
      if (w & 1) seg(px, py, px + s, py);
      if (w & 8) seg(px, py, px, py + s);
      if (y === maze.rows - 1 && (w & 4)) seg(px, py + s, px + s, py + s);
      if (x === maze.cols - 1 && (w & 2)) seg(px + s, py, px + s, py + s);
    }
  }
  // Rivets where wall corners meet.
  ctx.fillStyle = '#f0c35c';
  for (let x = 0; x <= maze.cols; x += 2) {
    for (let y = 0; y <= maze.rows; y += 2) {
      ctx.beginPath();
      ctx.arc(geom.ox + x * geom.cell, geom.oy + y * geom.cell, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawExit(ctx, geom, state, time) {
  const { px, py, s } = cellRect(geom, state.floor.exit.x, state.floor.exit.y);
  const cx = px + s / 2, cy = py + s / 2;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, s * 1.15);
  glow.addColorStop(0, state.hasKey ? 'rgba(57,208,196,.55)' : 'rgba(57,208,196,.22)');
  glow.addColorStop(1, 'rgba(57,208,196,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - s * 0.6, py - s * 0.6, s * 2.2, s * 2.2);
  // Bell door: arched frame, hanging bell, lock plate until the key-cog turns.
  ctx.fillStyle = '#0f2b27';
  ctx.strokeStyle = TEAL;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(px + s * 0.18, py + s * 0.92);
  ctx.lineTo(px + s * 0.18, py + s * 0.42);
  ctx.arc(cx, py + s * 0.42, s * 0.32, Math.PI, 0);
  ctx.lineTo(px + s * 0.82, py + s * 0.92);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  const swing = Math.sin(time / 420) * 0.16;
  ctx.save();
  ctx.translate(cx, py + s * 0.3);
  ctx.rotate(swing);
  ctx.fillStyle = state.hasKey ? '#ffd75e' : '#9a7a34';
  ctx.beginPath();
  ctx.moveTo(-s * 0.17, s * 0.34);
  ctx.quadraticCurveTo(-s * 0.15, s * 0.02, 0, 0);
  ctx.quadraticCurveTo(s * 0.15, s * 0.02, s * 0.17, s * 0.34);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(0, s * 0.4, s * 0.07, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (!state.hasKey) {
    ctx.fillStyle = '#e8e2d0';
    ctx.fillRect(cx - s * 0.1, py + s * 0.62, s * 0.2, s * 0.17);
    ctx.strokeStyle = '#e8e2d0';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(cx, py + s * 0.62, s * 0.09, Math.PI, 0); ctx.stroke();
  }
  ctx.fillStyle = TEAL;
  ctx.font = `bold ${Math.max(10, s * 0.3)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', cx, py - 5);
}

function drawPickups(ctx, geom, state, time) {
  for (const cog of state.floor.cogs) {
    if (state.cogsTaken.has(key(cog.x, cog.y))) continue;
    const { px, py, s } = cellRect(geom, cog.x, cog.y);
    drawGear(ctx, px + s / 2, py + s / 2, s * 0.3, 8, time / 700 + cog.x, BRASS, '#241a0b');
  }
  if (!state.hasKey) {
    const k = state.floor.keyCell;
    const { px, py, s } = cellRect(geom, k.x, k.y);
    const cx = px + s / 2, cy = py + s / 2 + Math.sin(time / 300) * 2;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, s * 0.95);
    glow.addColorStop(0, 'rgba(255,215,94,.6)');
    glow.addColorStop(1, 'rgba(255,215,94,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(px - s * 0.5, py - s * 0.5, s * 2, s * 2);
    drawGear(ctx, cx, cy, s * 0.42, 9, -time / 520, '#ffd75e', '#3a2a08');
    ctx.fillStyle = '#fff3c4';
    ctx.font = `bold ${Math.max(10, s * 0.3)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('KEY', cx, py - 5);
  }
}

function drawPendulums(ctx, geom, state, time) {
  for (const p of state.floor.pendulums) {
    const { px, py, s } = cellRect(geom, p.x, p.y);
    const cx = px + s / 2, cy = py + s / 2;
    const active = (state.tick + p.phase) % 3 === 0;
    const warn = (state.tick + p.phase) % 3 === 2;
    ctx.fillStyle = active ? 'rgba(255,80,55,.30)' : warn ? 'rgba(255,150,60,.16)' : 'rgba(255,120,80,.07)';
    ctx.fillRect(px + 2, py + 2, s - 4, s - 4);
    const swing = Math.sin(time / 360 + p.phase * 2.1) * 0.85;
    ctx.save();
    ctx.translate(cx, py + 3);
    ctx.rotate(swing);
    ctx.strokeStyle = active ? '#ff8a70' : '#b08954';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, s * 0.72); ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, s * 0.78, s * 0.2, 0, Math.PI * 2);
    ctx.fillStyle = active ? '#ff6b57' : '#8a6a3a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
    if (warn) {
      ctx.fillStyle = '#ffb37a';
      ctx.font = `bold ${Math.max(11, s * 0.36)}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.fillText('!', cx, cy + s * 0.12);
    }
  }
}

function drawHint(ctx, geom, state) {
  if (!state.hintPath || state.hintPath.length < 2) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(57,208,196,.85)';
  ctx.lineWidth = Math.max(3, geom.cell * 0.13);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([geom.cell * 0.3, geom.cell * 0.22]);
  ctx.beginPath();
  state.hintPath.forEach((c, i) => {
    const x = geom.ox + (c.x + 0.5) * geom.cell;
    const y = geom.oy + (c.y + 0.5) * geom.cell;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.restore();
}

function drawKeeper(ctx, geom, state, time) {
  const { px, py, s } = cellRect(geom, state.player.x, state.player.y);
  const cx = px + s / 2, cy = py + s / 2 + Math.sin(time / 240) * 1.2;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, s * 1.7);
  glow.addColorStop(0, 'rgba(255,214,120,.5)');
  glow.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - s * 1.2, py - s * 1.2, s * 3.4, s * 3.4);
  // Cloaked keeper with a lantern, facing the way gravity pulls.
  const face = state.gravity;
  ctx.fillStyle = '#173f3a';
  ctx.strokeStyle = TEAL;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.26, cy + s * 0.36);
  ctx.quadraticCurveTo(cx - s * 0.3, cy - s * 0.28, cx, cy - s * 0.38);
  ctx.quadraticCurveTo(cx + s * 0.3, cy - s * 0.28, cx + s * 0.26, cy + s * 0.36);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f3d9a4';
  ctx.beginPath(); ctx.arc(cx, cy - s * 0.14, s * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#12211e';
  ctx.beginPath();
  ctx.arc(cx + face.x * s * 0.06 - s * 0.06, cy - s * 0.15 + face.y * s * 0.05, s * 0.032, 0, Math.PI * 2);
  ctx.arc(cx + face.x * s * 0.06 + s * 0.06, cy - s * 0.15 + face.y * s * 0.05, s * 0.032, 0, Math.PI * 2);
  ctx.fill();
  const lx = cx + (face.x !== 0 ? face.x * s * 0.34 : s * 0.3);
  const ly = cy + (face.y !== 0 ? face.y * s * 0.3 : s * 0.16);
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(lx - s * 0.11, ly - s * 0.13, s * 0.22, s * 0.27);
  ctx.fillStyle = '#ffd75e';
  ctx.beginPath(); ctx.arc(lx, ly, s * 0.075, 0, Math.PI * 2); ctx.fill();
  if (state.hasKey) drawGear(ctx, cx - s * 0.3, cy - s * 0.34, s * 0.15, 8, time / 400, '#ffd75e', '#173f3a');
}

function drawGravityArrow(ctx, canvas, state) {
  const names = { '0,1': '▼', '1,0': '▶', '0,-1': '▲', '-1,0': '◀' };
  const arrow = names[state.gravity.x + ',' + state.gravity.y];
  ctx.save();
  ctx.fillStyle = 'rgba(10,32,29,.82)';
  ctx.strokeStyle = TEAL;
  ctx.lineWidth = 1.6;
  const w = 172, h = 40, x = canvas.width - w - 16, y = 14;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = TEAL;
  ctx.font = 'bold 19px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`GRAVITY ${arrow}`, x + w / 2, y + 27);
  ctx.restore();
}

export function drawBoard(canvas, state, time) {
  const ctx = canvas.getContext('2d');
  const geom = boardGeometry(canvas, state.maze);
  drawBackdrop(ctx, canvas, time);
  drawFloor(ctx, geom, state);
  drawHint(ctx, geom, state);
  drawPickups(ctx, geom, state, time);
  drawPendulums(ctx, geom, state, time);
  drawExit(ctx, geom, state, time);
  drawWalls(ctx, geom, state);
  drawKeeper(ctx, geom, state, time);
  drawGravityArrow(ctx, canvas, state);
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(geom.ox + p.x * geom.cell, geom.oy + p.y * geom.cell, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return geom;
}

export function drawMinimap(canvas, state) {
  const ctx = canvas.getContext('2d');
  const { maze, visited } = state;
  ctx.fillStyle = '#0e0b05';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const cell = Math.min(canvas.width / maze.cols, canvas.height / maze.rows);
  const ox = (canvas.width - cell * maze.cols) / 2;
  const oy = (canvas.height - cell * maze.rows) / 2;
  for (let x = 0; x < maze.cols; x++) {
    for (let y = 0; y < maze.rows; y++) {
      if (!visited.has(key(x, y))) continue;
      ctx.fillStyle = '#5a4218';
      ctx.fillRect(ox + x * cell + 0.5, oy + y * cell + 0.5, cell - 1, cell - 1);
    }
  }
  const dot = (c, color, r = 0.34) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (c.x + 0.5) * cell, oy + (c.y + 0.5) * cell, Math.max(2.4, cell * r), 0, Math.PI * 2);
    ctx.fill();
  };
  for (const cog of state.floor.cogs) {
    if (!state.cogsTaken.has(key(cog.x, cog.y))) dot(cog, BRASS, 0.2);
  }
  if (!state.hasKey) dot(state.floor.keyCell, '#ffd75e', 0.38);
  dot(state.floor.exit, TEAL, 0.42);
  dot(state.player, '#ffffff', 0.4);
  ctx.strokeStyle = 'rgba(217,164,65,.5)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(ox, oy, cell * maze.cols, cell * maze.rows);
  return Math.round((visited.size / (maze.cols * maze.rows)) * 100);
}

export function drawBrandGear(canvas, time) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGear(ctx, 27, 27, 24, 10, time / 1600, BRASS, '#14100a');
  drawGear(ctx, 27, 27, 11, 8, -time / 900, TEAL, '#14100a');
}
