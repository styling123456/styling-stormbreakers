import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import WebSocket from 'ws';
import { createApp } from '../server/http';
import type { Game } from '../src/game/sim';
test('private room seats six, restores bots on departure, and matchmaking pools public seats', async () => {
  const app = createApp();
  app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  const url = 'ws://127.0.0.1:' + (app.address() as AddressInfo).port + '/ws',
    sockets: WebSocket[] = [];
  async function join(play: string, code = '') {
    const ws = new WebSocket(url);
    sockets.push(ws);
    await once(ws, 'open');
    const reply = once(ws, 'message');
    ws.send(
      JSON.stringify({
        type: 'join',
        play,
        code,
        mode: 'battle',
        difficulty: 'normal',
        name: 'Crew ' + sockets.length,
      }),
    );
    const [raw] = await reply;
    return { ws, data: JSON.parse(raw.toString()) };
  }
  function snapshot(ws: WebSocket, pred: (g: Game) => boolean): Promise<Game> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        ws.off('message', on);
        reject(Error('snapshot timeout'));
      }, 3000);
      const on = (raw: Buffer) => {
        const m = JSON.parse(raw.toString());
        if (m.type === 'state' && pred(m.game)) {
          clearTimeout(timer);
          ws.off('message', on);
          resolve(m.game);
        }
      };
      ws.on('message', on);
    });
  }
  try {
    const owner = await join('create');
    const code = owner.data.code;
    assert.match(code, /^[A-Z2-9]{6}$/);
    const guests = [];
    for (let i = 1; i < 6; i++) guests.push(await join('join', code));
    assert.equal(guests[4].data.game.ships.filter((s: { bot: boolean }) => !s.bot).length, 6);
    assert.equal((await join('join', code)).data.reason, 'full');
    const restored = snapshot(owner.ws, (g) => g.ships[1].bot);
    guests[0].ws.close();
    await restored;
    const newCrew = await join('join', code);
    assert.equal(newCrew.data.id, 1);
    const a = await join('match'),
      b = await join('match');
    assert.notEqual(a.data.code, code);
    assert.equal(a.data.code, b.data.code);
    assert.notEqual(a.data.id, b.data.id);
    const observed = snapshot(
      owner.ws,
      (g) => g.ships[1].port > 2 && g.shots.some((s) => s.owner === 1),
    );
    newCrew.ws.send(
      JSON.stringify({
        type: 'input',
        seq: 1,
        input: { sail: 1, turn: 0, target: null, actions: ['port'] },
      }),
    );
    assert.equal((await observed).ships[1].speed, 10);
  } finally {
    for (const ws of sockets) ws.terminate();
    await new Promise<void>((r) => app.close(() => r()));
  }
});
