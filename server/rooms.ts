import { randomInt } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import type { Server as HttpServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import {
  callSigns,
  createGame,
  DT,
  idle,
  RADIUS,
  step,
  type Action,
  type Difficulty,
  type Game,
  type Input,
  type Mode,
} from '../src/game/sim';
const modes: Mode[] = ['battle', 'storm', 'treasure'],
  difficulties: Difficulty[] = ['easy', 'normal', 'hard'];
const actions: Action[] = ['port', 'starboard', 'boost', 'repair'];
type Seat = { sock: WebSocket; id: number; input: Input; seq: number; ack: number; seen: number };
type Room = {
  code: string;
  public: boolean;
  game: Game;
  seats: Map<number, Seat>;
  lastEvent: number;
  emptySince: number;
  finishedAt: number;
};
function number(n: unknown, bound: number) {
  return typeof n === 'number' && Number.isFinite(n) ? Math.max(-bound, Math.min(bound, n)) : 0;
}
function wire(obj: unknown) {
  return JSON.stringify(obj, (_, v) =>
    typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1000) / 1000 : v,
  );
}
function send(ws: WebSocket, obj: unknown) {
  if (ws.readyState === WebSocket.OPEN) ws.send(wire(obj));
}
export function attachRooms(http: HttpServer) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096, perMessageDeflate: false });
  const rooms = new Map<string, Room>();
  function makeRoom(mode: Mode, difficulty: Difficulty, isPublic: boolean) {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code: string;
    do {
      code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('');
    } while (rooms.has(code));
    const room: Room = {
      code,
      public: isPublic,
      game: createGame(mode, difficulty),
      seats: new Map(),
      lastEvent: 0,
      emptySince: 0,
      finishedAt: 0,
    };
    rooms.set(code, room);
    return room;
  }
  http.on('upgrade', (req, socket, head) => {
    if (req.url?.split('?')[0] !== '/ws') return;
    const origin = req.headers.origin;
    if (origin) {
      try {
        if (
          new URL(origin).host !== req.headers.host &&
          new URL(origin).host !== req.headers['x-forwarded-host']
        ) {
          socket.destroy();
          return;
        }
      } catch {
        socket.destroy();
        return;
      }
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws));
  });
  wss.on('connection', (sock) => {
    let room: Room | undefined,
      seat: Seat | undefined,
      alive = true;
    const timer = setInterval(() => {
      if (!alive) {
        sock.terminate();
        return;
      }
      alive = false;
      sock.ping();
    }, 25000);
    const joinTimer = setTimeout(() => {
      if (!seat) sock.close(1008);
    }, 12000);
    sock.on('pong', () => {
      alive = true;
    });
    sock.on('error', () => {});
    sock.on('message', (body, binary) => {
      if (binary) return;
      let msg;
      try {
        msg = JSON.parse(body.toString());
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'join' && !seat) {
        const mode = modes.includes(msg.mode) ? msg.mode : 'battle',
          difficulty = difficulties.includes(msg.difficulty) ? msg.difficulty : 'normal';
        if (msg.play === 'join') {
          room = rooms.get(String(msg.code).toUpperCase());
          if (!room || room.game.finished) {
            send(sock, { type: 'error', reason: 'unknown_room' });
            return;
          }
        } else if (msg.play === 'match') {
          room = [...rooms.values()].find(
            (r) =>
              r.public &&
              !r.game.finished &&
              r.game.mode === mode &&
              r.game.difficulty === difficulty &&
              r.seats.size < 6 &&
              r.game.time < 160,
          );
          room ??= makeRoom(mode, difficulty, true);
        } else if (msg.play === 'create') room = makeRoom(mode, difficulty, false);
        else return;
        const boat = room.game.ships.find((b) => b.bot);
        if (!boat) {
          send(sock, { type: 'error', reason: 'full' });
          return;
        }
        boat.bot = false;
        boat.name =
          String(msg.name || 'Captain')
            .trim()
            .slice(0, 18) || 'Captain';
        seat = { sock, id: boat.id, input: idle(), seq: 0, ack: 0, seen: performance.now() };
        room.seats.set(boat.id, seat);
        room.emptySince = 0;
        clearTimeout(joinTimer);
        send(sock, {
          type: 'welcome',
          game: { ...room.game, events: [] },
          id: boat.id,
          code: room.code,
        });
        return;
      }
      if (
        msg.type === 'input' &&
        seat &&
        room &&
        !room.game.finished &&
        Number.isSafeInteger(msg.seq) &&
        msg.seq > seat.seq
      ) {
        seat.seq = msg.seq;
        seat.seen = performance.now();
        const v = msg.input;
        if (!v || typeof v !== 'object') return;
        seat.input.sail = number(v.sail, 1);
        seat.input.turn = number(v.turn, 1);
        seat.input.target =
          v.target && Number.isFinite(v.target.x) && Number.isFinite(v.target.z)
            ? { x: number(v.target.x, RADIUS * 2), z: number(v.target.z, RADIUS * 2) }
            : null;
        if (Array.isArray(v.actions))
          for (const a of actions)
            if (v.actions.includes(a) && !seat.input.actions.includes(a))
              seat.input.actions.push(a);
      }
    });
    sock.on('close', () => {
      clearInterval(timer);
      clearTimeout(joinTimer);
      if (!room || !seat) return;
      room.seats.delete(seat.id);
      const boat = room.game.ships[seat.id];
      if (!room.game.finished) {
        boat.bot = true;
        boat.name = callSigns[seat.id];
      }
      if (!room.seats.size) room.emptySince = performance.now();
    });
  });
  let last = performance.now(),
    bank = 0,
    ticks = 0;
  const loop = setInterval(() => {
    const now = performance.now();
    bank += Math.min(1, (now - last) / 1000);
    last = now;
    while (bank >= DT) {
      bank -= DT;
      ticks++;
      for (const room of rooms.values()) {
        const g = room.game;
        if (
          (room.emptySince && now - room.emptySince > 45000) ||
          (room.finishedAt && now - room.finishedAt > 180000)
        ) {
          for (const seat of room.seats.values()) seat.sock.close(1000);
          rooms.delete(room.code);
          continue;
        }
        if (g.finished) continue;
        const inputs = new Map<number, Input>();
        for (const s of room.seats.values()) {
          if (now - s.seen > 450) s.input = idle();
          s.ack = s.seq;
          inputs.set(s.id, s.input);
        }
        step(g, inputs);
        for (const s of room.seats.values()) s.input.actions = [];
        if (ticks % 2 || g.finished) {
          const events = g.events.filter((e) => e.id > room.lastEvent);
          room.lastEvent = events.at(-1)?.id ?? room.lastEvent;
          const packet = wire({
            type: 'state',
            game: { ...g, events },
            ack: g.ships.map((s) => room.seats.get(s.id)?.ack ?? 0),
          });
          for (const s of room.seats.values())
            if (s.sock.readyState === WebSocket.OPEN && s.sock.bufferedAmount < 150000)
              s.sock.send(packet);
          if (g.finished) room.finishedAt = now;
        }
      }
    }
  }, 1000 / 30);
  http.on('close', () => {
    clearInterval(loop);
    for (const s of wss.clients) s.terminate();
    wss.close();
  });
}
