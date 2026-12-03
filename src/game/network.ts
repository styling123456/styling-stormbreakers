import { DT, DURATION, idle, moveShip, type Game, type Input, type Ship } from './sim';
import type { Options, Session } from './session';
function predict(s: Ship, cmd: Input, ships: Ship[]) {
  if (cmd.actions.includes('boost') && s.boost <= 0.001 && !s.down) {
    s.boosting = 2;
    s.boost = 12;
  }
  s.boosting = Math.max(0, s.boosting - DT);
  s.boost = Math.max(0, s.boost - DT);
  moveShip(s, cmd, DT, ships);
}
export function connect(options: Options, signal: AbortSignal): Promise<Session> {
  return new Promise((resolve, reject) => {
    const sock = new WebSocket(
      (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws',
    );
    let session: Session | undefined,
      seq = 0,
      bank = 0,
      serverTime = 0,
      closed = false;
    let pending: { seq: number; input: Input }[] = [];
    const abort = () => {
      closed = true;
      sock.close();
      reject(Error('cancelled'));
    };
    const timeout = window.setTimeout(() => {
      closed = true;
      sock.close();
      reject(Error('timeout'));
    }, 90000);
    const clean = () => {
      clearTimeout(timeout);
      signal.removeEventListener('abort', abort);
    };
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) {
      abort();
      clean();
      return;
    }
    sock.onopen = () => {
      if (!closed) sock.send(JSON.stringify({ type: 'join', ...options }));
    };
    sock.onerror = () => {
      if (!session && !closed) {
        clean();
        reject(Error('offline'));
      }
    };
    sock.onclose = () => {
      clean();
      if (session) session.disconnected = true;
      else if (!closed) reject(Error('offline'));
    };
    sock.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.type === 'error') {
        closed = true;
        clean();
        sock.close();
        reject(Error(msg.reason));
        return;
      }
      if (msg.type === 'welcome' && !session) {
        clean();
        const id = msg.id;
        serverTime = msg.game.time;
        session = {
          game: msg.game,
          id,
          online: true,
          code: msg.code,
          paused: false,
          disconnected: false,
          input: idle(),
          update(dt) {
            if (this.disconnected || this.game.finished || sock.readyState !== WebSocket.OPEN)
              return;
            this.game.time = Math.min(DURATION - 0.001, serverTime + 0.17, this.game.time + dt);
            bank += Math.min(dt, 0.18);
            while (bank >= DT) {
              bank -= DT;
              const cmd: Input = {
                ...this.input,
                target: this.input.target ? { ...this.input.target } : null,
                actions: [...this.input.actions],
              };
              this.input.actions = [];
              const item = { seq: ++seq, input: cmd };
              pending.push(item);
              if (pending.length > 90) pending.shift();
              if (sock.bufferedAmount < 32000)
                sock.send(JSON.stringify({ type: 'input', ...item }));
              predict(this.game.ships[this.id], cmd, this.game.ships);
            }
          },
          clear() {
            this.input = idle();
            if (!this.disconnected && !this.game.finished && sock.readyState === WebSocket.OPEN) {
              const item = { seq: ++seq, input: idle() };
              pending.push(item);
              sock.send(JSON.stringify({ type: 'input', ...item }));
            }
          },
          dispose() {
            closed = true;
            this.clear();
            sock.close(1000, 'Leaving room');
          },
        };
        resolve(session);
        return;
      }
      if (msg.type === 'state' && session) {
        const next = msg.game as Game,
          me = next.ships[session.id],
          ack = msg.ack[session.id] ?? 0;
        pending = pending.filter((c) => c.seq > ack);
        if (!next.finished && !me.down) for (const c of pending) predict(me, c.input, next.ships);
        if (me.down) session.input = idle();
        const previous = session.game;
        next.events = [...previous.events, ...next.events].slice(-80);
        serverTime = next.time;
        session.game = next;
      }
    };
  });
}
