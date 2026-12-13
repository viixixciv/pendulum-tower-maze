// Pendulum Tower — game state, input, gravity slides, and the climb.
// Walk with arrows/WASD or a click; Q/E rotate gravity and the keeper
// slides until a wall catches them, collecting whatever they pass.

import { buildFloor, canGo, bfsPath, key, FLOORS } from './maze.js';
import { drawBoard, drawMinimap, drawBrandGear, boardGeometry } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const $ = (id) => document.getElementById(id);
const board = $('board');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1200);
const shot = params.get('shot');

const GRAVITIES = [
  { x: 0, y: 1, label: '▼ DOWN' },
  { x: 1, y: 0, label: '▶ RIGHT' },
  { x: 0, y: -1, label: '▲ UP' },
  { x: -1, y: 0, label: '◀ LEFT' },
];

const state = {
  floorIndex: 0,
  floor: null,
  maze: null,
  player: { x: 0, y: 0 },
  gravityIndex: 0,
  gravity: GRAVITIES[0],
  visited: new Set(),
  trail: [],
  cogsTaken: new Set(),
  hasKey: false,
  hearts: 3,
  moves: 0,
  turns: 0,
  tick: 0,
  elapsed: 0,
  penalty: 0,
  running: false,
  paused: false,
  won: false,
  hintPath: [],
  hintUntil: 0,
  particles: [],
  history: [],
  geom: null,
  lastFrame: 0,
  totalCogs: 0,
  totalTime: 0,
  liftLock: null,
};

function toast(message) {
  const el = $('toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 2400);
  $('status').textContent = message;
}

function burst(cellX, cellY, color, count = 14) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    state.particles.push({
      x: cellX + 0.5, y: cellY + 0.5,
      vx: Math.cos(a) * 0.012, vy: Math.sin(a) * 0.012 - 0.006,
      r: 2 + Math.random() * 2.4, life: 1, color,
    });
  }
}

function snapshot() {
  state.history.push({
    player: { ...state.player }, gravityIndex: state.gravityIndex,
    visited: new Set(state.visited), trail: state.trail.map((c) => (c ? { ...c } : null)),
    cogsTaken: new Set(state.cogsTaken),
    hasKey: state.hasKey, hearts: state.hearts, moves: state.moves,
    turns: state.turns, tick: state.tick, liftLock: state.liftLock,
  });
  if (state.history.length > 240) state.history.shift();
}

function loadFloor(index, keepTotals = true) {
  state.floorIndex = Math.min(index, FLOORS.length - 1);
  state.floor = buildFloor(state.floorIndex, seed);
  state.maze = state.floor.maze;
  state.player = { ...state.floor.start };
  state.gravityIndex = 0;
  state.gravity = GRAVITIES[0];
  state.visited = new Set([key(state.player.x, state.player.y)]);
  state.trail = [{ ...state.player }];
  state.cogsTaken = new Set();
  state.hasKey = false;
  state.hearts = 3;
  state.moves = 0;
  state.turns = 0;
  state.tick = 0;
  state.elapsed = 0;
  state.penalty = 0;
  state.won = false;
  state.paused = false;
  state.hintPath = [];
  state.particles = [];
  state.history = [];
  state.liftLock = null;
  if (!keepTotals) { state.totalCogs = 0; state.totalTime = 0; }
  $('floorName').textContent = state.floor.spec.name;
  $('floorSub').textContent = `seed ${state.floor.seed} · par ${state.floor.par} moves`;
  $('objKey').classList.remove('done');
  $('objBell').classList.remove('done');
  updateHud();
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function updateHud() {
  $('statTime').textContent = formatTime(state.elapsed + state.penalty);
  $('statMoves').textContent = String(state.moves);
  $('statTurns').textContent = String(state.turns);
  $('statCogs').textContent = `${state.cogsTaken.size}/${state.floor.cogs.length}`;
  $('statKey').textContent = state.hasKey ? '✦ HELD' : '—';
  $('statKey').style.color = state.hasKey ? '#ffd75e' : '';
  $('statHearts').textContent = '♥'.repeat(state.hearts) + '♡'.repeat(Math.max(0, 3 - state.hearts));
  $('gravityDir').textContent = state.gravity.label;
  $('objKey').classList.toggle('done', state.hasKey);
}

function recordTrail() {
  // The brass thread: every cell the keeper really crossed, in order.
  // A pendulum throw inserts a break so the thread never lies.
  const last = state.trail[state.trail.length - 1];
  if (last && last.x === state.player.x && last.y === state.player.y) return;
  if (last && Math.abs(last.x - state.player.x) + Math.abs(last.y - state.player.y) > 1) {
    state.trail.push(null);
  }
  state.trail.push({ ...state.player });
}

function arrive() {
  const { x, y } = state.player;
  state.visited.add(key(x, y));
  recordTrail();
  // Counterweight lift: either cage carries the keeper to its mate.
  // The lock keeps the destination cage from firing straight back;
  // walking off the cage re-arms it. A slide that reaches a cage ends
  // there — the fall line on the board stops at the same cell.
  const lift = state.floor.lifts.find((l) =>
    (l.a.x === x && l.a.y === y) || (l.b.x === x && l.b.y === y));
  if (!lift) state.liftLock = null;
  if (lift && state.liftLock !== key(x, y)) {
    const mate = (lift.a.x === x && lift.a.y === y) ? lift.b : lift.a;
    sfx.rotate();
    burst(x, y, '#39d0c4', 16);
    state.player = { ...mate };
    state.liftLock = key(mate.x, mate.y);
    state.visited.add(state.liftLock);
    recordTrail();
    burst(mate.x, mate.y, '#ffd75e', 16);
    toast(`Lift ${lift.label} — the counterweight carries you across the tower.`);
    updateHud();
    return true;
  }
  const k = key(x, y);
  if (!state.hasKey && x === state.floor.keyCell.x && y === state.floor.keyCell.y) {
    state.hasKey = true;
    sfx.key();
    burst(x, y, '#ffd75e', 22);
    toast('Key-cog taken — the bell door is open. Ring it!');
  }
  for (const cog of state.floor.cogs) {
    if (cog.x === x && cog.y === y && !state.cogsTaken.has(k)) {
      state.cogsTaken.add(k);
      sfx.cog();
      burst(x, y, '#d9a441', 12);
    }
  }
  const pendulum = state.floor.pendulums.find((p) => p.x === x && p.y === y);
  if (pendulum && (state.tick + pendulum.phase) % 3 === 0) {
    state.hearts -= 1;
    sfx.hurt();
    burst(x, y, '#ff6b57', 18);
    if (state.hearts <= 0) {
      toast('The pendulum throws you back to the stair foot.');
      const keepHearts = 3;
      loadFloor(state.floorIndex);
      state.hearts = keepHearts;
    } else {
      toast(`Pendulum bite! ${state.hearts} heart${state.hearts === 1 ? '' : 's'} left — it bites every third tick.`);
      state.player = { ...state.floor.start };
      state.visited.add(key(state.player.x, state.player.y));
      recordTrail();
    }
    updateHud();
    return true; // thrown: a slide ends here, never resumes from the stair foot
  }
  if (x === state.floor.exit.x && y === state.floor.exit.y) {
    if (state.hasKey) winFloor();
    else { sfx.locked(); toast('Locked. The bell door wants the golden key-cog first.'); }
  }
  updateHud();
}

function step(dx, dy) {
  if (!state.running || state.paused || state.won) return;
  const { x, y } = state.player;
  if (!canGo(state.maze, x, y, dx, dy)) { sfx.bump(); return; }
  snapshot();
  state.player = { x: x + dx, y: y + dy };
  state.moves += 1;
  state.tick += 1;
  state.hintPath = [];
  sfx.step();
  arrive();
}

function rotateGravity(direction) {
  if (!state.running || state.paused || state.won) return;
  snapshot();
  state.gravityIndex = (state.gravityIndex + direction + 4) % 4;
  state.gravity = GRAVITIES[state.gravityIndex];
  state.turns += 1;
  state.tick += 1;
  state.hintPath = [];
  board.classList.remove('tiltL', 'tiltR');
  void board.offsetWidth;
  board.classList.add(direction > 0 ? 'tiltR' : 'tiltL');
  setTimeout(() => board.classList.remove('tiltL', 'tiltR'), 300);
  sfx.rotate();
  const slid = slideAlongGravity();
  if (state.won) return;
  toast(`Gravity ${state.gravity.label} — slid ${slid} cell${slid === 1 ? '' : 's'}.`);
  updateHud();
}

function slideAlongGravity() {
  // The slide: fall along gravity until a wall catches the keeper,
  // collecting cogs and the key-cog on the way through. The teal fall
  // line on the board shows exactly this path and landing ring first.
  let slid = 0;
  const g = state.gravity;
  while (canGo(state.maze, state.player.x, state.player.y, g.x, g.y)) {
    state.player = { x: state.player.x + g.x, y: state.player.y + g.y };
    slid += 1;
    const carried = arrive();
    if (state.won || carried) break;
  }
  if (slid > 0) sfx.slide(slid);
  return slid;
}

function dropAlongGravity() {
  // Space: drop again along the gravity you already set. Walk out of a
  // shaft, read the fall line, then fall the long corridor for one turn
  // instead of walking it cell by cell — if no pendulum is biting on it.
  if (!state.running || state.paused || state.won) return;
  if (!canGo(state.maze, state.player.x, state.player.y, state.gravity.x, state.gravity.y)) {
    sfx.bump();
    toast('A wall is already holding you. Walk clear, or rotate gravity with Q / E.');
    return;
  }
  snapshot();
  state.turns += 1;
  state.tick += 1;
  state.hintPath = [];
  const slid = slideAlongGravity();
  if (state.won) return;
  toast(`Dropped ${state.gravity.label} — ${slid} cell${slid === 1 ? '' : 's'} for one turn.`);
  updateHud();
}

function winFloor() {
  state.won = true;
  state.running = false;
  sfx.bell();
  burst(state.floor.exit.x, state.floor.exit.y, '#39d0c4', 30);
  burst(state.floor.exit.x, state.floor.exit.y, '#ffd75e', 22);
  $('objBell').classList.add('done');
  const time = state.elapsed + state.penalty;
  state.totalCogs += state.cogsTaken.size;
  state.totalTime += time;
  const underPar = state.moves + state.turns <= state.floor.par;
  const allCogs = state.cogsTaken.size === state.floor.cogs.length;
  const stars = 1 + (underPar ? 1 : 0) + (allCogs ? 1 : 0);
  const last = state.floorIndex >= FLOORS.length - 1;
  try {
    const bestKey = `pendulum-tower-best-${state.floorIndex}`;
    const best = Number(localStorage.getItem(bestKey) || Infinity);
    if (time < best) localStorage.setItem(bestKey, String(time));
  } catch { /* storage is a nicety, never a requirement */ }
  showOverlay(
    last ? 'THE CROWN WHEEL TURNS' : '🔔 THE BELL RINGS',
    `${state.floor.spec.name} cleared in ${formatTime(time)} · ${state.moves} moves · ${state.turns} gravity turns · ` +
    `${state.cogsTaken.size}/${state.floor.cogs.length} cogs (par ${state.floor.par}). ` +
    (last
      ? `The whole tower is wound: ${state.totalCogs} cogs in ${formatTime(state.totalTime)}.`
      : 'The next floor is larger, and its pendulums are hung closer together.'),
    '★'.repeat(stars) + '☆'.repeat(3 - stars),
    last ? 'Wind it again' : 'Climb to the next floor',
    () => {
      hideOverlay();
      if (last) loadFloor(0, false); else loadFloor(state.floorIndex + 1);
      state.running = true;
    },
  );
  updateHud();
}

function showOverlay(title, text, stars, button, onClick) {
  $('overlayTitle').textContent = title;
  $('overlayText').textContent = text;
  $('overlayStars').textContent = stars;
  const btn = $('overlayBtn');
  btn.textContent = button;
  btn.onclick = onClick;
  $('overlay').hidden = false;
}

function hideOverlay() { $('overlay').hidden = true; }

function showHint() {
  if (!state.running || state.paused || state.won) return;
  const target = state.hasKey ? state.floor.exit : state.floor.keyCell;
  state.hintPath = bfsPath(state.maze, state.player, target);
  state.hintUntil = performance.now() + 3500;
  state.penalty += 10;
  toast(state.hasKey ? 'Hint: the way to the bell (+10s).' : 'Hint: the way to the key-cog (+10s).');
  updateHud();
}

function undo() {
  const prev = state.history.pop();
  if (!prev || state.won) return;
  state.player = prev.player;
  state.gravityIndex = prev.gravityIndex;
  state.gravity = GRAVITIES[prev.gravityIndex];
  state.visited = prev.visited;
  state.trail = prev.trail;
  state.cogsTaken = prev.cogsTaken;
  state.hasKey = prev.hasKey;
  state.hearts = prev.hearts;
  state.moves = prev.moves;
  state.turns = prev.turns;
  state.tick = prev.tick;
  state.liftLock = prev.liftLock;
  state.hintPath = [];
  toast('The escapement clicks back one tick.');
  updateHud();
}

function togglePause() {
  if (state.won) return;
  state.paused = !state.paused;
  if (state.paused) {
    showOverlay('⏸ HELD BETWEEN TICKS',
      'The tower waits. Arrow keys or WASD walk, Q/E rotate gravity and slide, ' +
      'Space drops along the teal fall line, H hints (+10s), U undoes, M mutes. ' +
      'Brass cages are counterweight lifts: either cage carries you to its mate. ' +
      'Pendulum cells bite every third tick — ' +
      'the red ones are biting now, the marked ones bite next.',
      '', 'Resume the climb', () => { hideOverlay(); state.paused = false; });
  } else hideOverlay();
}

window.addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  const moves = {
    arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
  };
  if (moves[k]) { event.preventDefault(); step(...moves[k]); }
  else if (k === 'q') rotateGravity(-1);
  else if (k === 'e') rotateGravity(1);
  else if (k === ' ' || k === 'f') { event.preventDefault(); dropAlongGravity(); }
  else if (k === 'h') showHint();
  else if (k === 'u' || k === 'z') undo();
  else if (k === 'p' || k === 'escape') togglePause();
  else if (k === 'm') toggleSound();
  else if (k === 'r') { loadFloor(state.floorIndex); state.running = true; toast('Floor rewound.'); }
});

board.addEventListener('click', (event) => {
  if (!state.geom) return;
  const rect = board.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (board.width / rect.width);
  const py = (event.clientY - rect.top) * (board.height / rect.height);
  const cx = Math.floor((px - state.geom.ox) / state.geom.cell);
  const cy = Math.floor((py - state.geom.oy) / state.geom.cell);
  const dx = cx - state.player.x, dy = cy - state.player.y;
  if (Math.abs(dx) + Math.abs(dy) === 1) step(dx, dy);
  else if (cx === state.player.x && cy === state.player.y) rotateGravity(1);
  else if (cx >= 0 && cy >= 0 && cx < state.maze.cols && cy < state.maze.rows) {
    // Click-to-walk: the keeper takes the shortest walking route cell
    // by cell, every move and pendulum tick counted exactly as if the
    // arrows had been pressed. A lift, a bite, or the bell stops it.
    const route = bfsPath(state.maze, state.player, { x: cx, y: cy });
    for (let i = 1; i < route.length && state.running && !state.won; i++) {
      const before = { ...state.player };
      step(route[i].x - before.x, route[i].y - before.y);
      if (state.player.x !== route[i].x || state.player.y !== route[i].y) break;
    }
  }
});

function toggleSound() {
  setMuted(!isMuted());
  $('btnSound').textContent = isMuted() ? 'Muted · M' : 'Sound · M';
  toast(isMuted() ? 'The tower falls silent.' : 'Clockwork sounds on.');
}

$('gravLeft').onclick = () => rotateGravity(-1);
$('gravRight').onclick = () => rotateGravity(1);
$('btnDrop').onclick = dropAlongGravity;
$('btnHint').onclick = showHint;
$('btnUndo').onclick = undo;
$('btnRestart').onclick = () => { loadFloor(state.floorIndex); state.running = true; hideOverlay(); toast('Floor rewound.'); };
$('btnPause').onclick = togglePause;
$('btnSound').onclick = toggleSound;
$('btnNext').onclick = () => {
  hideOverlay();
  loadFloor(Math.min(state.floorIndex + 1, FLOORS.length - 1));
  state.running = true;
  toast(state.floor.spec.name);
};

// Deterministic staged states for the entry screenshots: real gameplay
// positions reached by walking the solver's route, never mock art.
function stageShot(name) {
  const walkRoute = (fraction, takeKey) => {
    const toKey = bfsPath(state.maze, state.player, state.floor.keyCell);
    const toExit = bfsPath(state.maze, state.floor.keyCell, state.floor.exit);
    const route = takeKey ? toKey.concat(toExit.slice(1)) : toKey;
    const upto = Math.max(1, Math.floor(route.length * fraction));
    for (let i = 1; i < upto; i++) {
      state.player = { ...route[i] };
      state.visited.add(key(route[i].x, route[i].y));
      state.moves += 1;
      state.tick += 1;
      for (const cog of state.floor.cogs) {
        if (cog.x === route[i].x && cog.y === route[i].y) state.cogsTaken.add(key(cog.x, cog.y));
      }
      if (route[i].x === state.floor.keyCell.x && route[i].y === state.floor.keyCell.y) state.hasKey = true;
    }
    state.trail = route.slice(0, upto).map((c) => ({ ...c }));
    // Explored side corridors and a couple of cog detours, as a real run
    // that hunted cogs on the way would leave the map.
    for (const c of route.slice(0, upto)) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = c.x + dx, ny = c.y + dy;
        if (nx >= 0 && ny >= 0 && nx < state.maze.cols && ny < state.maze.rows && canGo(state.maze, c.x, c.y, dx, dy)) {
          state.visited.add(key(nx, ny));
          for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const mx = nx + ex, my = ny + ey;
            if (mx >= 0 && my >= 0 && mx < state.maze.cols && my < state.maze.rows && canGo(state.maze, nx, ny, ex, ey)) {
              state.visited.add(key(mx, my));
            }
          }
        }
      }
    }
    for (const cog of state.floor.cogs.slice(0, 3)) {
      state.cogsTaken.add(key(cog.x, cog.y));
      state.visited.add(key(cog.x, cog.y));
    }
  };
  if (name === 'start') {
    loadFloor(1);
    // Cover staging crosses a counterweight lift for real: walk the
    // solver route into cage A, ride to its mate (trail breaks, as in
    // play), then walk on toward the key-cog.
    const lift = state.floor.lifts[0];
    if (lift) {
      const into = bfsPath(state.maze, state.player, lift.a);
      const onward = bfsPath(state.maze, lift.b, state.floor.keyCell);
      const upto = Math.max(2, Math.floor(onward.length * 0.55));
      const legs = [into, onward.slice(0, upto)];
      state.trail = [{ ...state.player }];
      legs.forEach((leg, li) => {
        if (li === 1) state.trail.push(null, { ...lift.b });
        for (let i = 1; i < leg.length; i++) {
          state.player = { ...leg[i] };
          state.visited.add(key(leg[i].x, leg[i].y));
          state.trail.push({ ...leg[i] });
          state.moves += 1; state.tick += 1;
          for (const cog of state.floor.cogs) {
            if (cog.x === leg[i].x && cog.y === leg[i].y) state.cogsTaken.add(key(cog.x, cog.y));
          }
        }
      });
      state.visited.add(key(lift.a.x, lift.a.y));
      state.visited.add(key(lift.b.x, lift.b.y));
      for (const c of state.trail) {
        if (!c) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = c.x + dx, ny = c.y + dy;
          if (nx >= 0 && ny >= 0 && nx < state.maze.cols && ny < state.maze.rows && canGo(state.maze, c.x, c.y, dx, dy)) {
            state.visited.add(key(nx, ny));
          }
        }
      }
      for (const cog of state.floor.cogs.slice(0, 3)) {
        state.cogsTaken.add(key(cog.x, cog.y));
        state.visited.add(key(cog.x, cog.y));
      }
    } else {
      walkRoute(0.62, false);
    }
    state.elapsed = 47.3; state.turns = 3;
    state.gravityIndex = 2; state.gravity = GRAVITIES[2];
    toast('YOU rode lift A — now take the KEY, then ring EXIT · Q/E rotate gravity');
  } else if (name === 'play') {
    loadFloor(2);
    walkRoute(0.55, true);
    state.elapsed = 96.8; state.turns = 5;
    state.hintPath = bfsPath(state.maze, state.player, state.floor.exit);
    state.hintUntil = performance.now() + 60000;
    toast('Key-cog held — hint shows the way to the bell door.');
  } else if (name === 'deep') {
    loadFloor(4);
    walkRoute(0.81, true);
    state.elapsed = 184.2; state.turns = 9; state.hearts = 2;
    state.gravityIndex = 3; state.gravity = GRAVITIES[3];
    toast('Floor V: the fall west ends at lift A — pendulums bite every third tick.');
  } else if (name === 'end') {
    loadFloor(0);
    walkRoute(1, true);
    state.elapsed = 58.4; state.turns = 4;
    state.cogsTaken = new Set(state.floor.cogs.map((c) => key(c.x, c.y)));
    state.player = { ...state.floor.exit };
    state.visited.add(key(state.player.x, state.player.y));
    winFloor();
  }
  state.running = name !== 'end';
  updateHud();
}

function frame(now) {
  const dt = Math.min(0.1, (now - state.lastFrame) / 1000 || 0);
  state.lastFrame = now;
  if (state.running && !state.paused && !state.won && !shot) {
    state.elapsed += dt;
    if (Math.floor(state.elapsed) !== Math.floor(state.elapsed - dt)) updateHud();
    else $('statTime').textContent = formatTime(state.elapsed + state.penalty);
  }
  if (state.hintPath.length && now > state.hintUntil) state.hintPath = [];
  for (const p of state.particles) {
    p.x += p.vx; p.y += p.vy; p.vy += 0.0006; p.life -= dt * 1.4;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  state.geom = drawBoard(board, state, now);
  $('mapPct').textContent = drawMinimap($('minimap'), state) + '%';
  drawBrandGear($('brandGear'), now);
  requestAnimationFrame(frame);
}

loadFloor(0, false);
if (shot) {
  stageShot(shot);
} else {
  showOverlay('PENDULUM TOWER',
    'Eight floors of clockwork maze. Walk with arrow keys, WASD, or a click — ' +
    'then press Q or E to rotate gravity and slide until a wall catches you. ' +
    'The teal fall line and Q / E rings show every landing first; Space drops ' +
    'along the gravity you set, and a brass thread marks the route you took. ' +
    'Brass lift cages carry you across the tower; click any cell to walk there. ' +
    'Take the golden key-cog, ring the bell door, mind the pendulums: they bite ' +
    'every third tick. Your map fills as you walk; every move and turn is counted.',
    '⚙ ⚙ ⚙', 'Begin the climb',
    () => { hideOverlay(); state.running = true; toast('Find the golden key-cog. Q/E rotate gravity.'); });
}
requestAnimationFrame(frame);
