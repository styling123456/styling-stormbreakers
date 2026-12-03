import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, DT, idle, islands, moveShip, step, type Input } from '../src/game/sim';
import { practice } from '../src/game/session';
const commands = new Map<number, Input>();
function quiet() {
  const g = createGame('battle', 'normal', 41);
  for (const s of g.ships) {
    s.bot = false;
    s.shield = 0;
  }
  return g;
}
test('broadsides reload independently for three seconds; five-second respawn retains score', () => {
  const g = quiet(),
    [a, b] = g.ships;
  Object.assign(a, { x: 0, z: 0, heading: 0 });
  Object.assign(b, { x: 15, z: 0, hp: 35, score: 35 });
  const i = idle();
  i.actions = ['port'];
  step(g, new Map([[0, i]]));
  assert.equal(a.port, 3);
  assert.equal(a.starboard, 0);
  i.actions = ['port', 'starboard'];
  step(g, new Map([[0, i]]));
  assert.equal(a.starboard, 3);
  assert.equal(g.shots.length, 6);
  while (!b.down && g.time < 2) step(g, commands);
  assert.equal(b.down, 5);
  assert.equal(a.score, 100);
  for (let n = 0; n < 149; n++) step(g, commands);
  assert.ok(b.down > 0);
  step(g, commands);
  assert.equal(b.down, 0);
  assert.equal(b.hp, 100);
  assert.equal(b.score, 35);
  assert.equal(a.port, 0);
});
test('drag is speed-limited, collides with islands and brakes on release', () => {
  const g = quiet(),
    s = g.ships[0],
    k = islands[0];
  Object.assign(s, { x: k.x - 16, z: k.z });
  const input = idle();
  input.target = { x: k.x + 35, z: k.z };
  const start = s.x;
  moveShip(s, input, DT, g.ships);
  assert.ok(s.x > start && s.x - start <= 10 * DT + 0.001);
  for (let n = 0; n < 90; n++) moveShip(s, input, DT, g.ships);
  assert.ok(s.x <= k.x - k.r - 2.39);
  const held = s.x;
  moveShip(s, idle(), DT, g.ships);
  assert.equal(s.x, held);
  assert.equal(s.speed, 0);
});
test('treasure, supply, sprint, repair and storm use the shared rules', () => {
  const g = quiet(),
    s = g.ships[0];
  s.x = g.loot[0].x;
  s.z = g.loot[0].z;
  step(g, commands);
  assert.equal(s.score, 35);
  s.hp = 40;
  const i = idle();
  i.actions = ['repair', 'boost'];
  step(g, new Map([[0, i]]));
  assert.equal(s.hp, 78);
  assert.equal(s.boost, 12);
  const barrel = g.loot.find((k) => k.kind === 'supply')!;
  s.x = barrel.x;
  s.z = barrel.z;
  step(g, commands);
  assert.equal(s.hp, 100);
  assert.equal(s.repair, 0);
  assert.equal(s.boost, 0);
  g.mode = 'storm';
  s.x = 80;
  s.z = 0;
  step(g, commands);
  assert.ok(s.hp < 100);
});
test('solo pause freezes the entire state; all modes finish at 180 seconds', () => {
  const s = practice({
    mode: 'battle',
    play: 'practice',
    difficulty: 'normal',
    name: 'Captain',
    code: '',
  });
  s.paused = true;
  const before = JSON.stringify(s.game);
  s.update(0.2);
  assert.equal(JSON.stringify(s.game), before);
  for (const mode of ['battle', 'storm', 'treasure'] as const) {
    const g = createGame(mode, 'normal', 32);
    for (let n = 0; n < 5400; n++) step(g, commands);
    assert.equal(g.finished, true);
    assert.equal(g.time, 180);
    assert.ok(g.ships.some((s) => s.score > 0));
    const ended = JSON.stringify(g);
    step(g, commands);
    assert.equal(JSON.stringify(g), ended);
  }
});
