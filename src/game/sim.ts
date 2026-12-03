export type Mode = 'battle' | 'storm' | 'treasure';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type Side = 'port' | 'starboard';
export type Action = Side | 'boost' | 'repair';
export type Point = { x: number; z: number };
export interface Input {
  sail: number;
  turn: number;
  target: Point | null;
  actions: Action[];
}
export interface Ship extends Point {
  id: number;
  name: string;
  bot: boolean;
  heading: number;
  speed: number;
  hp: number;
  score: number;
  kills: number;
  chests: number;
  down: number;
  shield: number;
  port: number;
  starboard: number;
  boost: number;
  repair: number;
  boosting: number;
}
export interface Shot extends Point {
  id: number;
  owner: number;
  vx: number;
  vz: number;
  life: number;
}
export interface Loot extends Point {
  id: number;
  kind: 'chest' | 'supply';
  wait: number;
}
export interface GameEvent extends Point {
  id: number;
  kind: 'fire' | 'hit' | 'splash' | 'sink' | 'loot' | 'repair' | 'boost';
  ship: number;
  angle: number;
}
export interface Game {
  mode: Mode;
  difficulty: Difficulty;
  time: number;
  seed: number;
  next: number;
  ships: Ship[];
  shots: Shot[];
  loot: Loot[];
  events: GameEvent[];
  finished: boolean;
}
export const DURATION = 180,
  DT = 1 / 30,
  RADIUS = 87,
  SPEED = 10;
export const islands = [
  { x: -43, z: 31, r: 8.5 },
  { x: 35, z: 20, r: 6.5 },
  { x: 54, z: -26, r: 9 },
  { x: -38, z: -34, r: 6 },
  { x: 1, z: 60, r: 7 },
];
export const callSigns = ['Meridian', 'Kestrel', 'Marlin', 'Osprey', 'Vesper', 'Albatross'];
export const colors = ['#e9b75b', '#cd6754', '#7d9ec6', '#aa87bf', '#77ac8f', '#cd9663'];
export const idle = (): Input => ({ sail: 0, turn: 0, target: null, actions: [] });
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
export const angleTo = (a: Point, b: Point) => Math.atan2(a.x - b.x, b.z - a.z);
export const angleDiff = (v: number) => Math.atan2(Math.sin(v), Math.cos(v));
const forward = (angle: number) => ({ x: -Math.sin(angle), z: Math.cos(angle) });
function random(g: Game) {
  g.seed = (Math.imul(1664525, g.seed) + 1013904223) >>> 0;
  return g.seed / 4294967296;
}
function berth(id: number) {
  const a = (id * Math.PI) / 3,
    x = Math.sin(a) * 34,
    z = -Math.cos(a) * 34;
  return { x, z, heading: angleTo({ x, z }, { x: 0, z: 0 }) };
}
export function createGame(
  mode: Mode,
  difficulty: Difficulty,
  seed = Math.floor(Math.random() * 2 ** 32),
): Game {
  const g: Game = {
    mode,
    difficulty,
    seed,
    time: 0,
    next: 1,
    ships: [],
    shots: [],
    loot: [],
    events: [],
    finished: false,
  };
  g.ships = callSigns.map((name, id) => ({
    id,
    name,
    bot: true,
    ...berth(id),
    speed: 0,
    hp: 100,
    score: 0,
    kills: 0,
    chests: 0,
    down: 0,
    shield: 2,
    port: 0,
    starboard: 0,
    boost: 0,
    repair: 0,
    boosting: 0,
  }));
  const count = mode === 'treasure' ? 10 : 5;
  for (let i = 0; i < count; i++) {
    const kind = i < count - 2 ? 'chest' : 'supply';
    g.loot.push({ id: i, kind, wait: 0, ...(i === 0 ? { x: 0, z: -17 } : freeWater(g)) });
  }
  return g;
}
function freeWater(g: Game): Point {
  for (let i = 0; i < 36; i++) {
    const a = random(g) * 2 * Math.PI,
      r = 8 + 57 * Math.sqrt(random(g));
    const p = { x: Math.sin(a) * r, z: Math.cos(a) * r };
    if (
      islands.every((k) => dist(k, p) > k.r + 5) &&
      g.loot.every((k) => dist(k, p) > 7) &&
      g.ships.every((s) => dist(s, p) > 7)
    )
      return p;
  }
  return { x: 0, z: 0 };
}
export function stormZone(t: number) {
  return {
    x: 13 * Math.sin(t / 24),
    z: 11 * Math.sin(t / 32),
    r: 68 - 39 * Math.min(1, t / DURATION),
  };
}
function event(g: Game, kind: GameEvent['kind'], p: Point, ship: number, angle = 0) {
  g.events.push({ id: g.next++, kind, x: p.x, z: p.z, ship, angle });
}
function separate(s: Point, obstacle: Point, min: number) {
  const dx = s.x - obstacle.x,
    dz = s.z - obstacle.z,
    d = Math.hypot(dx, dz);
  if (d < min) {
    if (d < 0.0001) {
      s.x = obstacle.x + min;
      return;
    }
    s.x = obstacle.x + (dx / d) * min;
    s.z = obstacle.z + (dz / d) * min;
  }
}
// Shared by the authority and client-side prediction. Dragging specifies a destination, never a position.
export function moveShip(s: Ship, input: Input, dt: number, others: Ship[]) {
  if (s.down > 0) return;
  const max = s.boosting > 0 ? SPEED * 1.9 : SPEED;
  if (input.target) {
    const d = dist(s, input.target);
    s.speed = Math.min(max, d / dt);
    if (d > 0.025) s.heading = angleTo(s, input.target);
  } else {
    s.heading = angleDiff(s.heading + input.turn * 1.65 * dt);
    s.speed = input.sail * max * (input.sail < 0 ? 0.52 : 1);
  }
  const dir = forward(s.heading);
  s.x += dir.x * s.speed * dt;
  s.z += dir.z * s.speed * dt;
  for (const k of islands) separate(s, k, k.r + 2.4);
  for (const k of others) if (k.id !== s.id && !k.down) separate(s, k, 4.8);
  const radius = Math.hypot(s.x, s.z);
  if (radius > RADIUS) {
    s.x *= RADIUS / radius;
    s.z *= RADIUS / radius;
  }
}
function act(g: Game, s: Ship, action: Action) {
  if (s[action] > 0.00001 || s.down) return;
  if (action === 'repair') {
    if (s.hp >= 100) return;
    s.hp = Math.min(100, s.hp + 38);
    s.repair = 16;
    event(g, 'repair', s, s.id);
    return;
  }
  if (action === 'boost') {
    s.boost = 12;
    s.boosting = 2;
    event(g, 'boost', s, s.id);
    return;
  }
  s[action] = 3;
  const angle = s.heading + ((action === 'port' ? -1 : 1) * Math.PI) / 2;
  const f = forward(s.heading),
    d = forward(angle);
  const p = { x: s.x + d.x * 2.1, z: s.z + d.z * 2.1 };
  event(g, 'fire', p, s.id, angle);
  for (const n of [-1, 0, 1]) {
    const v = forward(angle + n * 0.027);
    g.shots.push({
      id: g.next++,
      owner: s.id,
      x: p.x + f.x * n * 1.8,
      z: p.z + f.z * n * 1.8,
      vx: v.x * 43,
      vz: v.z * 43,
      life: 1.38,
    });
  }
}
function damage(g: Game, s: Ship, amount: number, owner = -1) {
  if (s.down || s.shield > 0) return;
  s.hp = Math.max(0, s.hp - amount);
  if (s.hp > 0) return;
  s.down = 5;
  s.speed = 0;
  s.boosting = 0;
  if (owner >= 0 && owner !== s.id) {
    g.ships[owner].score += 100;
    g.ships[owner].kills++;
  }
  event(g, 'sink', s, s.id);
}
function botInput(g: Game, s: Ship): Input {
  const input = idle();
  const threat = g.ships
    .filter((k) => k.id !== s.id && !k.down)
    .sort((a, b) => dist(a, s) - dist(b, s))[0];
  if (!threat) return input;
  const range = dist(s, threat),
    bearing = angleTo(s, threat),
    diff = angleDiff(bearing - s.heading);
  const tolerance = g.difficulty === 'easy' ? 0.29 : g.difficulty === 'hard' ? 0.13 : 0.2;
  const cadence = g.difficulty === 'easy' ? 3.5 : g.difficulty === 'hard' ? 0.45 : 1.4;
  if (
    range < 51 &&
    Math.abs(Math.abs(diff) - Math.PI / 2) < tolerance &&
    (g.time + s.id * 0.51) % cadence < 0.26
  )
    input.actions.push(diff < 0 ? 'port' : 'starboard');
  if (s.hp < 53) input.actions.push('repair');
  let desired = range > 33 ? bearing : bearing + ((diff >= 0 ? -1 : 1) * Math.PI) / 2;
  const prize = g.loot
    .filter((k) => !k.wait && (s.hp < 55 || k.kind === 'chest'))
    .sort((a, b) => dist(a, s) - dist(b, s))[0];
  if (prize && dist(s, prize) < (g.mode === 'treasure' ? 65 : 13)) desired = angleTo(s, prize);
  if (g.mode === 'storm' && dist(s, stormZone(g.time)) > stormZone(g.time).r - 4)
    desired = angleTo(s, stormZone(g.time));
  const dir = forward(desired),
    ahead = { x: s.x + dir.x * 7, z: s.z + dir.z * 7 };
  for (const k of islands)
    if (dist(ahead, k) < k.r + 4) desired = angleTo(s, k) + (s.id % 2 ? 1 : -1) * 1.35;
  input.turn = clamp(angleDiff(desired - s.heading) * 2.5, -1, 1);
  input.sail = range > 35 || g.mode === 'treasure' ? 0.85 : 0.49;
  if (range > 60 && !s.boost && g.difficulty !== 'easy') input.actions.push('boost');
  return input;
}
export function step(g: Game, inputs: ReadonlyMap<number, Input>, dt = DT) {
  if (g.finished) return;
  g.time = Math.min(DURATION, g.time + dt);
  const zone = stormZone(g.time);
  for (const s of g.ships) {
    if (s.down) {
      s.down = Math.max(0, s.down - dt);
      if (s.down < 0.00001) {
        Object.assign(s, berth(s.id), {
          down: 0,
          hp: 100,
          shield: 2,
          speed: 0,
          port: 0,
          starboard: 0,
          boost: 0,
          repair: 0,
        });
      }
      continue;
    }
    for (const k of ['port', 'starboard', 'boost', 'repair', 'boosting', 'shield'] as const)
      s[k] = Math.max(0, s[k] - dt);
    const input = s.bot ? botInput(g, s) : (inputs.get(s.id) ?? idle());
    for (const action of input.actions) act(g, s, action);
    moveShip(s, input, dt, g.ships);
    if (g.mode === 'storm' && dist(s, zone) > zone.r) damage(g, s, dt * 7);
    if (s.down) continue;
    for (const k of g.loot)
      if (!k.wait && dist(s, k) < 4.5) {
        if (k.kind === 'chest') {
          s.score += 35;
          s.chests++;
        } else {
          s.hp = Math.min(100, s.hp + 30);
          s.port = s.starboard = s.repair = s.boost = 0;
        }
        k.wait = g.mode === 'treasure' ? 6 : 12;
        event(g, 'loot', k, s.id);
      }
  }
  for (const shot of g.shots) {
    shot.x += shot.vx * dt;
    shot.z += shot.vz * dt;
    shot.life -= dt;
    const victim = g.ships.find((s) => s.id !== shot.owner && !s.down && dist(s, shot) < 2.9);
    if (victim) {
      damage(g, victim, 22, shot.owner);
      event(g, 'hit', shot, victim.id);
      shot.life = 0;
    } else if (shot.life <= 0 || islands.some((k) => dist(k, shot) < k.r)) {
      event(g, 'splash', shot, shot.owner);
      shot.life = 0;
    }
  }
  g.shots = g.shots.filter((s) => s.life > 0);
  for (const k of g.loot)
    if (k.wait) {
      k.wait = Math.max(0, k.wait - dt);
      if (!k.wait) Object.assign(k, freeWater(g));
    }
  if (g.events.length > 72) g.events.splice(0, g.events.length - 72);
  if (g.time > DURATION - 1e-7) {
    g.time = DURATION;
    g.finished = true;
  }
}
export function ranking(g: Game) {
  return [...g.ships].sort((a, b) => b.score - a.score || a.id - b.id);
}
