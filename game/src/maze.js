// Seeded maze generation, shortest paths, and the tower's floor plan.
// Everything here is pure and deterministic: the same seed always winds
// the same tower, which the screenshots and the par scores rely on.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const FLOORS = [
  { name: 'Floor I · The Winding Stair', cols: 15, rows: 11, cogs: 6,  pendulums: 2, braid: 0.30 },
  { name: 'Floor II · The Gear Gallery', cols: 17, rows: 11, cogs: 7,  pendulums: 3, braid: 0.30 },
  { name: 'Floor III · The Escapement',   cols: 19, rows: 13, cogs: 8,  pendulums: 4, braid: 0.30 },
  { name: 'Floor IV · The Counterweight', cols: 21, rows: 13, cogs: 9,  pendulums: 5, braid: 0.30 },
  { name: 'Floor V · The Pendulum Loft',  cols: 23, rows: 15, cogs: 10, pendulums: 6, braid: 0.34 },
  { name: 'Floor VI · The Mainspring',    cols: 25, rows: 15, cogs: 11, pendulums: 7, braid: 0.34 },
  { name: 'Floor VII · The Bell Chamber', cols: 25, rows: 17, cogs: 12, pendulums: 8, braid: 0.36 },
  { name: 'Floor VIII · The Crown Wheel', cols: 27, rows: 17, cogs: 14, pendulums: 10, braid: 0.36 },
];

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const key = (x, y) => x + ',' + y;

// Recursive-backtracker maze on a cell grid; walls[x][y] is a bitmask
// 1=north 2=east 4=south 8=west. A braid pass knocks extra walls down so
// gravity slides have loops to play with instead of one forced route.
export function generateMaze(cols, rows, seed, braid) {
  const rng = makeRng(seed);
  const walls = Array.from({ length: cols }, () => new Array(rows).fill(15));
  const seen = Array.from({ length: cols }, () => new Array(rows).fill(false));
  const stack = [[0, 0]];
  seen[0][0] = true;
  const bit = (dx, dy) => (dy === -1 ? 1 : dx === 1 ? 2 : dy === 1 ? 4 : 8);
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = DIRS.filter(([dx, dy]) => {
      const nx = x + dx, ny = y + dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[nx][ny];
    });
    if (!options.length) { stack.pop(); continue; }
    const [dx, dy] = options[Math.floor(rng() * options.length)];
    walls[x][y] &= ~bit(dx, dy);
    walls[x + dx][y + dy] &= ~bit(-dx, -dy);
    seen[x + dx][y + dy] = true;
    stack.push([x + dx, y + dy]);
  }
  const knock = Math.floor(cols * rows * braid);
  for (let i = 0; i < knock; i++) {
    const x = Math.floor(rng() * cols), y = Math.floor(rng() * rows);
    const [dx, dy] = DIRS[Math.floor(rng() * 4)];
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    walls[x][y] &= ~bit(dx, dy);
    walls[nx][ny] &= ~bit(-dx, -dy);
  }
  return { cols, rows, walls, rng };
}

export function canGo(maze, x, y, dx, dy) {
  const bit = dy === -1 ? 1 : dx === 1 ? 2 : dy === 1 ? 4 : 8;
  return (maze.walls[x][y] & bit) === 0;
}

export function bfsPath(maze, from, to) {
  const prev = new Map([[key(from.x, from.y), null]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) break;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
      if (!canGo(maze, cur.x, cur.y, dx, dy) || prev.has(key(nx, ny))) continue;
      prev.set(key(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  if (!prev.has(key(to.x, to.y))) return [];
  const path = [];
  let cur = to;
  while (cur) { path.push(cur); cur = prev.get(key(cur.x, cur.y)); }
  return path.reverse();
}

export function bfsDistances(maze, from) {
  const dist = new Map([[key(from.x, from.y), 0]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
      if (!canGo(maze, cur.x, cur.y, dx, dy) || dist.has(key(nx, ny))) continue;
      dist.set(key(nx, ny), dist.get(key(cur.x, cur.y)) + 1);
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

// Lay out one floor: start bottom-left, bell door at the farthest cell,
// key-cog far from both, cogs and pendulum cells scattered off the
// shortest route so detours pay and shortcuts bite.
export function buildFloor(floorIndex, seed) {
  const spec = FLOORS[Math.min(floorIndex, FLOORS.length - 1)];
  const maze = generateMaze(spec.cols, spec.rows, seed + floorIndex * 7919, spec.braid);
  const rng = maze.rng;
  const start = { x: 0, y: spec.rows - 1 };
  const dist = bfsDistances(maze, start);
  let exit = start, best = -1;
  for (const [k, d] of dist) {
    if (d > best) { best = d; const [x, y] = k.split(',').map(Number); exit = { x, y }; }
  }
  const fromExit = bfsDistances(maze, exit);
  let keyCell = start, keyScore = -1;
  for (const [k, d] of dist) {
    const score = Math.min(d, fromExit.get(k) || 0);
    if (score > keyScore) { keyScore = score; const [x, y] = k.split(',').map(Number); keyCell = { x, y }; }
  }
  const route = new Set(bfsPath(maze, start, keyCell).concat(bfsPath(maze, keyCell, exit)).map((c) => key(c.x, c.y)));
  const taken = new Set([key(start.x, start.y), key(exit.x, exit.y), key(keyCell.x, keyCell.y)]);
  const scatter = (count, preferOffRoute) => {
    const cells = [];
    let guard = 0;
    while (cells.length < count && guard++ < 4000) {
      const x = Math.floor(rng() * spec.cols), y = Math.floor(rng() * spec.rows);
      const k = key(x, y);
      if (taken.has(k)) continue;
      if (preferOffRoute && route.has(k) && (preferOffRoute === 'strict' || rng() < 0.8)) continue;
      if ((dist.get(k) || 0) < 4) continue;
      taken.add(k);
      cells.push({ x, y });
    }
    return cells;
  };
  const cogs = scatter(spec.cogs, true);
  const pendulums = scatter(spec.pendulums, false).map((c, i) => ({ ...c, phase: i % 3 }));
  // Counterweight lifts: cages hung from one cable, so stepping into
  // either cage carries the keeper to its mate. They are shortcuts and
  // traps at once — a fall line that crosses a cage ends there, because
  // the cable, not the wall, decides where that fall finishes. The
  // walking maze underneath is untouched, so every floor stays solvable
  // with the lifts ignored and par remains the honest walking par.
  const pairs = floorIndex < 2 ? 1 : 2;
  const cages = scatter(pairs * 2, 'strict');
  // Pair the cages so the shorter cable is as long as possible: a lift
  // whose cages sit side by side is decoration, not a route tool.
  const span = (u, v) => Math.abs(u.x - v.x) + Math.abs(u.y - v.y);
  let grouping = cages.length >= 4 ? [[0, 1], [2, 3]] : [[0, 1]];
  if (cages.length >= 4) {
    for (const option of [[[0, 2], [1, 3]], [[0, 3], [1, 2]]]) {
      const worst = (g) => Math.min(...g.map(([i, j]) => span(cages[i], cages[j])));
      if (worst(option) > worst(grouping)) grouping = option;
    }
  }
  const lifts = grouping.filter(([i, j]) => cages[i] && cages[j])
    .map(([i, j], n) => ({ label: 'AB'[n], a: cages[i], b: cages[j] }));
  const par = bfsPath(maze, start, keyCell).length + bfsPath(maze, keyCell, exit).length;
  return { spec, maze, start, exit, keyCell, cogs, pendulums, lifts, par, seed: seed + floorIndex * 7919 };
}
