import {
  createGame,
  DT,
  idle,
  step,
  type Difficulty,
  type Game,
  type Input,
  type Mode,
} from './sim';
export type PlayType = 'practice' | 'match' | 'create' | 'join';
export interface Options {
  mode: Mode;
  difficulty: Difficulty;
  name: string;
  play: PlayType;
  code: string;
}
export interface Session {
  game: Game;
  id: number;
  online: boolean;
  code: string;
  paused: boolean;
  disconnected: boolean;
  input: Input;
  update(dt: number): void;
  clear(): void;
  dispose(): void;
}
export function practice(opts: Options): Session {
  const game = createGame(opts.mode, opts.difficulty);
  Object.assign(game.ships[0], { bot: false, name: opts.name });
  let bank = 0;
  const session: Session = {
    game,
    id: 0,
    online: false,
    code: '',
    paused: false,
    disconnected: false,
    input: idle(),
    update(dt) {
      if (this.paused || game.finished) return;
      bank += Math.min(dt, 0.25);
      while (bank >= DT) {
        step(game, new Map([[0, this.input]]));
        this.input.actions = [];
        bank -= DT;
      }
    },
    clear() {
      this.input = idle();
    },
    dispose() {
      this.clear();
    },
  };
  return session;
}
