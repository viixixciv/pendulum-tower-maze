// Canvas rendering for the tower: stone floor, brass walls with rivets,
// turning gears, the pendulum hazards, the lantern keeper, and the
// fill-as-you-walk tower map. All art is drawn in code — no image files.

import { key, canGo } from './maze.js';

const BRASS = '#e09a26';
const BRASS_DARK = '#8a5a1d';
const TEAL = '#0e9594';
const NAVY = '#14344a';
const CORAL = '#d9481f';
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
  const pad = 16;
  const cell = Math.min((canvas.width - pad * 2) / maze.cols, (canvas.height - pad * 2) / maze.rows);
  return {
    cell,
    ox: (canvas.width - cell * maze.cols) / 2,
    oy: (canvas.height - cell * maze.rows) / 2,
  };
}

function drawBackdrop(ctx, canvas, time) {
  const g = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, 80, canvas.width / 2, canvas.height / 2, 620);
  g.addColorStop(0, '#1a3a52');
  g.addColorStop(0.65, '#12293e');
  g.addColorStop(1, '#0b1c2e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // A great clock face behind the maze, hands creeping with real time.
  const cx = canvas.width / 2, cy = canvas.height / 2, r = 252;
  ctx.save();
  ctx.globalAlpha = 0.30;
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
  drawGear(ctx, 52, 52, 34, 10, time / 2400, 'rgba(242,179,61,.65)', '#0b1c2e');
  drawGear(ctx, canvas.width - 52, 52, 27, 9, -time / 1900, 'rgba(242,179,61,.55)', '#0b1c2e');
  drawGear(ctx, 52, canvas.height - 52, 27, 9, -time / 2100, 'rgba(45,212,191,.5)', '#0b1c2e');
  drawGear(ctx, canvas.width - 52, canvas.height - 52, 34, 11, time / 2600, 'rgba(242,179,61,.65)', '#0b1c2e');
}

function drawFloor(ctx, geom, state) {
  const { maze, visited } = state;
  for (let x = 0; x < maze.cols; x++) {
    for (let y = 0; y < maze.rows; y++) {
      const { px, py, s } = cellRect(geom, x, y);
      const walked = visited.has(key(x, y));
      // Corridors must read at thumbnail size: pale stone, walked cells
      // lamplit gold, walls (drawn later) near-black with a brass cap.
      ctx.fillStyle = (x + y) % 2 === 0
        ? (walked ? '#7fd8bd' : '#f4e8c8')
        : (walked ? '#63c9a9' : '#e9d7ab');
      ctx.fillRect(px, py, s, s);
      if (walked) {
        ctx.fillStyle = 'rgba(255,255,255,.22)';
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
        ctx.strokeStyle = '#0a2236';
        ctx.lineWidth = Math.max(9, s * 0.30);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = NAVY;
        ctx.lineWidth = Math.max(7, s * 0.23);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = '#f2b33d';
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(x1, y1 - 1.4); ctx.lineTo(x2, y2 - 1.4); ctx.stroke();
      };
      if (w & 1) seg(px, py, px + s, py);
      if (w & 8) seg(px, py, px, py + s);
      if (y === maze.rows - 1 && (w & 4)) seg(px, py + s, px + s, py + s);
      if (x === maze.cols - 1 && (w & 2)) seg(px + s, py, px + s, py + s);
    }
  }
  // Rivets where wall corners meet.
  ctx.fillStyle = '#ffd166';
  for (let x = 0; x <= maze.cols; x += 2) {
    for (let y = 0; y <= maze.rows; y += 2) {
      ctx.beginPath();
      ctx.arc(geom.ox + x * geom.cell, geom.oy + y * geom.cell, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCellLabel(ctx, cx, py, s, text, color) {
  // The label lives inside its own cell on a dark pill, so a key or door
  // on the top row can never clip against the board edge.
  const size = Math.max(12, Math.min(21, s * 0.4));
  ctx.font = `bold ${size}px Georgia, serif`;
  const w = ctx.measureText(text).width + 8;
  const y = py + s - size - 5;
  ctx.fillStyle = 'rgba(9,26,42,.94)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, y, w, size + 5, 5);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.fillText(text, cx, y + size + 0.5);
}

function drawBrassThread(ctx, geom, state) {
  // The route the keeper really took, threaded through cell centres.
  if (!state.trail || state.trail.length < 2) return;
  const pass = (style, width) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    let pen = false;
    for (const c of state.trail) {
      if (!c) { pen = false; continue; }
      const x = geom.ox + (c.x + 0.5) * geom.cell;
      const y = geom.oy + (c.y + 0.5) * geom.cell;
      if (!pen) { ctx.moveTo(x, y); pen = true; } else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };
  pass('rgba(255,255,255,.95)', Math.max(9, geom.cell * 0.32));
  pass(CORAL, Math.max(6, geom.cell * 0.21));
  const start = state.trail[0];
  if (start) {
    ctx.fillStyle = CORAL;
    ctx.beginPath();
    ctx.arc(geom.ox + (start.x + 0.5) * geom.cell, geom.oy + (start.y + 0.5) * geom.cell,
      Math.max(3.4, geom.cell * 0.13), 0, Math.PI * 2);
    ctx.fill();
  }
}

function slideLanding(state, dx, dy) {
  let { x, y } = state.player;
  let cells = 0;
  while (canGo(state.maze, x, y, dx, dy)) {
    x += dx; y += dy; cells += 1;
    if (state.floor.lifts.some((l) => (l.a.x === x && l.a.y === y) || (l.b.x === x && l.b.y === y))) break;
  }
  return { x, y, cells };
}

function drawFallLineAndLandings(ctx, geom, state) {
  // Tools you can read in a still frame: the teal fall line is the exact
  // Space drop, the ring is where the wall catches you, and the Q / E
  // rings preview both gravity rotations before you spend a turn.
  if (state.won) return;
  const s = geom.cell;
  const centre = (c) => [geom.ox + (c.x + 0.5) * s, geom.oy + (c.y + 0.5) * s];
  const g = state.gravity;
  const landing = slideLanding(state, g.x, g.y);
  if (landing.cells > 0) {
    const [x1, y1] = centre(state.player);
    const [x2, y2] = centre(landing);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.92)';
    ctx.lineWidth = Math.max(7, s * 0.26);
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = TEAL;
    ctx.lineWidth = Math.max(3.4, s * 0.13);
    ctx.setLineDash([s * 0.34, s * 0.18]);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.setLineDash([]);
    // Chevrons pointing the way you will fall.
    ctx.fillStyle = TEAL;
    for (let i = 1; i <= landing.cells; i++) {
      const cx = x1 + g.x * s * i, cy = y1 + g.y * s * i;
      const a = Math.atan2(g.y, g.x);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(s * 0.18, 0);
      ctx.lineTo(-s * 0.1, -s * 0.16);
      ctx.lineTo(-s * 0.1, s * 0.16);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(x2, y2, s * 0.4, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  const previews = [
    ['Q', -g.y, g.x],
    ['E', g.y, -g.x],
  ];
  for (const [label, dx, dy] of previews) {
    const spot = slideLanding(state, dx, dy);
    if (spot.cells === 0) continue;
    const [cx, cy] = centre(spot);
    ctx.save();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.arc(cx, cy, s * 0.36, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = NAVY;
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(8, s * 0.21), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.max(9, s * 0.26)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy + Math.max(3, s * 0.09));
    ctx.restore();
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
  ctx.fillStyle = '#2dd4bf';
  ctx.beginPath(); ctx.arc(cx, cy, s * 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0b3d3a';
  ctx.strokeStyle = '#0b3d3a';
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
  drawCellLabel(ctx, cx, py, s, 'EXIT', '#2dd4bf');
}

function drawPickups(ctx, geom, state, time) {
  for (const cog of state.floor.cogs) {
    if (state.cogsTaken.has(key(cog.x, cog.y))) continue;
    const { px, py, s } = cellRect(geom, cog.x, cog.y);
    ctx.fillStyle = NAVY;
    ctx.beginPath(); ctx.arc(px + s / 2, py + s / 2, s * 0.34, 0, Math.PI * 2); ctx.fill();
    drawGear(ctx, px + s / 2, py + s / 2, s * 0.29, 8, time / 700 + cog.x, '#f2b33d', NAVY);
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
    ctx.fillStyle = NAVY;
    ctx.beginPath(); ctx.arc(cx, cy, s * 0.47, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 2.6; ctx.stroke();
    drawGear(ctx, cx, cy, s * 0.4, 9, -time / 520, '#ffd75e', NAVY);
    drawCellLabel(ctx, cx, py, s, 'KEY', '#ffd75e');
  }
}

function drawPendulums(ctx, geom, state, time) {
  for (const p of state.floor.pendulums) {
    const { px, py, s } = cellRect(geom, p.x, p.y);
    const cx = px + s / 2, cy = py + s / 2;
    const active = (state.tick + p.phase) % 3 === 0;
    const warn = (state.tick + p.phase) % 3 === 2;
    ctx.fillStyle = active ? 'rgba(217,48,31,.42)' : warn ? 'rgba(255,140,40,.34)' : 'rgba(217,72,31,.15)';
    ctx.fillRect(px + 2, py + 2, s - 4, s - 4);
    const swing = Math.sin(time / 360 + p.phase * 2.1) * 0.85;
    ctx.save();
    ctx.translate(cx, py + 3);
    ctx.rotate(swing);
    ctx.strokeStyle = active ? '#b91c1c' : '#7c4a12';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, s * 0.72); ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, s * 0.78, s * 0.2, 0, Math.PI * 2);
    ctx.fillStyle = active ? '#dc2626' : '#9a6214';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
    if (warn) {
      ctx.fillStyle = '#b91c1c';
      ctx.font = `bold ${Math.max(11, s * 0.36)}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.fillText('!', cx, cy + s * 0.12);
    }
  }
}

function drawLifts(ctx, geom, state, time) {
  // Counterweight cages: brass cage, cable to the ceiling, and a big
  // letter — the two cages with the same letter are one lift. Drawn
  // large enough that the shortcut reads in a thumbnail, not just in
  // the rules text.
  for (const lift of state.floor.lifts) {
    for (const c of [lift.a, lift.b]) {
      const { px, py, s } = cellRect(geom, c.x, c.y);
      const cx = px + s / 2;
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(cx, py); ctx.lineTo(cx, py + s * 0.16); ctx.stroke();
      ctx.fillStyle = '#f2b33d';
      ctx.strokeStyle = '#7c4a12';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(px + s * 0.14, py + s * 0.14, s * 0.72, s * 0.78, s * 0.12);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = NAVY;
      ctx.beginPath();
      ctx.roundRect(px + s * 0.24, py + s * 0.24, s * 0.52, s * 0.58, s * 0.08);
      ctx.fill();
      ctx.strokeStyle = 'rgba(242,179,61,.85)';
      ctx.lineWidth = 1.8;
      for (const f of [0.37, 0.5, 0.63]) {
        ctx.beginPath(); ctx.moveTo(px + s * f, py + s * 0.24); ctx.lineTo(px + s * f, py + s * 0.82); ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.max(13, s * 0.4)}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.fillText(lift.label, cx, py + s * 0.68);
      const bob = Math.sin(time / 500 + c.x) * 1.5;
      ctx.fillStyle = '#2dd4bf';
      ctx.beginPath();
      ctx.moveTo(cx, py + s * 0.05 + bob);
      ctx.lineTo(cx - s * 0.1, py + s * 0.15 + bob);
      ctx.lineTo(cx + s * 0.1, py + s * 0.15 + bob);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawHint(ctx, geom, state) {
  if (!state.hintPath || state.hintPath.length < 2) return;
  ctx.save();
  ctx.strokeStyle = '#0e7490';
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
  // A white halo ring first: the keeper must be findable at a glance,
  // even when the whole board is shrunk to a contact-sheet thumbnail.
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(cx, cy, s * 0.46, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(cx, cy, s * 0.48, 0, Math.PI * 2); ctx.stroke();
  // Cloaked keeper with a lantern, facing the way gravity pulls.
  const face = state.gravity;
  ctx.fillStyle = '#5b2a86';
  ctx.strokeStyle = '#2e1065';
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
  // YOU pill: the player must be named, not just findable, at thumbnail size.
  ctx.font = `bold ${Math.max(12, s * 0.34)}px Georgia, serif`;
  const yw = ctx.measureText('YOU').width + 12;
  const yy = Math.max(py + 2, cy - s * 0.78);
  ctx.fillStyle = '#5b2a86'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(cx - yw / 2, yy, yw, Math.max(16, s * 0.42), 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  ctx.fillText('YOU', cx, yy + Math.max(12, s * 0.32));
}


export function drawBoard(canvas, state, time) {
  const ctx = canvas.getContext('2d');
  const geom = boardGeometry(canvas, state.maze);
  drawBackdrop(ctx, canvas, time);
  drawFloor(ctx, geom, state);
  drawPendulums(ctx, geom, state, time);
  drawWalls(ctx, geom, state);
  drawBrassThread(ctx, geom, state);
  drawHint(ctx, geom, state);
  drawLifts(ctx, geom, state, time);
  drawPickups(ctx, geom, state, time);
  drawExit(ctx, geom, state, time);
  drawFallLineAndLandings(ctx, geom, state);
  drawKeeper(ctx, geom, state, time);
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
  ctx.fillStyle = '#0b1826';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const cell = Math.min(canvas.width / maze.cols, canvas.height / maze.rows);
  const ox = (canvas.width - cell * maze.cols) / 2;
  const oy = (canvas.height - cell * maze.rows) / 2;
  for (let x = 0; x < maze.cols; x++) {
    for (let y = 0; y < maze.rows; y++) {
      if (!visited.has(key(x, y))) continue;
      ctx.fillStyle = '#e2cd9e';
      ctx.fillRect(ox + x * cell + 0.5, oy + y * cell + 0.5, cell - 1, cell - 1);
    }
  }
  const dot = (c, color, r = 0.34) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (c.x + 0.5) * cell, oy + (c.y + 0.5) * cell, Math.max(2.4, cell * r), 0, Math.PI * 2);
    ctx.fill();
  };
  if (state.trail && state.trail.length > 1) {
    ctx.strokeStyle = CORAL;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    let pen = false;
    for (const c of state.trail) {
      if (!c) { pen = false; continue; }
      const x = ox + (c.x + 0.5) * cell, y = oy + (c.y + 0.5) * cell;
      if (!pen) { ctx.moveTo(x, y); pen = true; } else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (const cog of state.floor.cogs) {
    if (!state.cogsTaken.has(key(cog.x, cog.y))) dot(cog, BRASS, 0.2);
  }
  if (!state.hasKey) dot(state.floor.keyCell, '#ffd75e', 0.38);
  dot(state.floor.exit, '#2dd4bf', 0.46);
  dot(state.player, '#a855f7', 0.5);
  dot(state.player, '#ffffff', 0.28);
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
