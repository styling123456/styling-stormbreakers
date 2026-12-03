import { useEffect, useRef, useState } from 'react';
import {
  Anchor,
  Clock3,
  Copy,
  Flag,
  Gauge,
  Menu,
  Radio,
  RotateCcw,
  ShieldPlus,
  ShipWheel,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BattleView } from '../game/view';
import { DURATION, dist, ranking, stormZone, type Action, type Point } from '../game/sim';
import type { Session } from '../game/session';
import { sound } from '../game/audio';
import { Guide, Modal } from './Panels';
import { Minimap } from './Minimap';
import { touchDevice, modeInfo, type Prefs, type Tr } from './prefs';
type MenuState = 'none' | 'menu' | 'guide';
const keysToActions: Record<string, Action> = {
  KeyQ: 'port',
  KeyE: 'starboard',
  Space: 'boost',
  KeyR: 'repair',
};
const allowed = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Escape', ...Object.keys(keysToActions)]);
function Cannon({ left }: { left: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <g transform={left ? 'translate(24,0) scale(-1,1)' : undefined}>
        <path d="M3 18h12l3 2H2zm5-6 11-7 2 4-11 6zM18.5 5.5l2 4" />
        <circle cx="8" cy="16" r="3.3" />
        <path d="m14 13 2 5" />
      </g>
    </svg>
  );
}
function timeText(time: number) {
  const n = Math.ceil(Math.max(0, DURATION - time));
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
}
export function Battle({
  s,
  p,
  t,
  change,
  leave,
  replay,
}: {
  s: Session;
  p: Prefs;
  t: Tr;
  change: (v: Partial<Prefs>) => void;
  leave: () => void;
  replay: () => void;
}) {
  const host = useRef<HTMLDivElement>(null),
    menuRef = useRef<MenuState>('none'),
    clearControl = useRef(() => {}),
    langRef = useRef(p.lang);
  const [menu, setMenu] = useState<MenuState>('none'),
    [, tick] = useState(0),
    [copied, setCopied] = useState(false),
    [graphicsError, setGraphicsError] = useState(false);
  const [hint, setHint] = useState(true);
  langRef.current = p.lang;
  function showMenu(value: MenuState) {
    const isOpen = value !== 'none';
    menuRef.current = value;
    setMenu(value);
    clearControl.current();
    s.paused = !s.online && isOpen;
    sound.sailing(!s.paused);
  }
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let view: BattleView;
    try {
      view = new BattleView(el, s.game, p.low);
    } catch {
      setGraphicsError(true);
      return;
    }
    const held = new Set<string>();
    let drag: number | null = null,
      offset: Point = { x: 0, z: 0 };
    function clear() {
      held.clear();
      if (drag !== null && el!.hasPointerCapture(drag)) el!.releasePointerCapture(drag);
      drag = null;
      view.dragLocked = false;
      s.clear();
    }
    clearControl.current = clear;
    function key(e: KeyboardEvent, down: boolean) {
      if (!allowed.has(e.code) || e.altKey || e.metaKey || e.ctrlKey) return;
      if (s.game.finished || menuRef.current !== 'none') return;
      e.preventDefault();
      if (e.code === 'Escape') {
        if (down && !e.repeat) showMenu('menu');
        return;
      }
      if (down) held.add(e.code);
      else held.delete(e.code);
      s.input.sail = Number(held.has('KeyW')) - Number(held.has('KeyS'));
      s.input.turn = Number(held.has('KeyD')) - Number(held.has('KeyA'));
      if (down && !e.repeat && keysToActions[e.code]) s.input.actions.push(keysToActions[e.code]);
    }
    function start(e: PointerEvent) {
      if (
        drag !== null ||
        s.game.finished ||
        s.game.ships[s.id].down ||
        menuRef.current !== 'none' ||
        !view.touchesOwnShip(e.clientX, e.clientY, s.id)
      )
        return;
      const at = view.ground(e.clientX, e.clientY);
      if (!at) return;
      e.preventDefault();
      const me = s.game.ships[s.id];
      offset = { x: at.x - me.x, z: at.z - me.z };
      drag = e.pointerId;
      view.dragLocked = true;
      el!.setPointerCapture(drag);
      s.input.target = { x: me.x, z: me.z };
    }
    function move(e: PointerEvent) {
      if (e.pointerId !== drag) return;
      e.preventDefault();
      const at = view.ground(e.clientX, e.clientY);
      if (at) s.input.target = { x: at.x - offset.x, z: at.z - offset.z };
    }
    function stop(e: PointerEvent) {
      if (e.pointerId !== drag) return;
      drag = null;
      view.dragLocked = false;
      s.input.target = null;
      s.input.sail = 0;
      s.input.turn = 0;
      if (el!.hasPointerCapture(e.pointerId)) el!.releasePointerCapture(e.pointerId);
    }
    const down = (e: KeyboardEvent) => key(e, true),
      up = (e: KeyboardEvent) => key(e, false);
    const blur = () => {
      clear();
      if (!s.online && !s.game.finished && menuRef.current === 'none') showMenu('menu');
    };
    const visible = () => {
      if (document.hidden) blur();
    };
    el.addEventListener('pointerdown', start);
    el.addEventListener('pointermove', move);
    for (const evt of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      el.addEventListener(evt, stop);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', visible);
    let frame = 0,
      last = performance.now(),
      hud = 0,
      paint = -1000,
      finished = false;
    function draw(now: number) {
      const dt = (now - last) / 1000;
      last = now;
      s.update(dt);
      if (now - paint >= (p.low ? 1000 / 30 : 1000 / 55) - 1) {
        view.render(s.game, s.id, langRef.current);
        paint = now;
      }
      if (now - hud > 70) {
        hud = now;
        tick((n) => n + 1);
      }
      if (s.game.finished && !finished) {
        finished = true;
        clear();
        menuRef.current = 'none';
        setMenu('none');
        sound.sailing(false);
      }
      frame = requestAnimationFrame(draw);
    }
    sound.sailing(true);
    frame = requestAnimationFrame(draw);
    const timer = window.setTimeout(() => setHint(false), 6500);
    return () => {
      clearTimeout(timer);
      clear();
      clearControl.current = () => {};
      cancelAnimationFrame(frame);
      sound.sailing(false);
      view.dispose();
      el.removeEventListener('pointerdown', start);
      el.removeEventListener('pointermove', move);
      for (const evt of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
        el.removeEventListener(evt, stop);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [s, p.low]);
  const me = s.game.ships[s.id],
    g = s.game,
    order = ranking(g),
    winners = order.filter((k) => k.score === order[0].score),
    rank = 1 + order.filter((k) => k.score > me.score).length;
  const buttons: [Action, string, string, React.ReactNode][] = [
    ['port', t('左舷炮', 'Port'), 'Q', <Cannon left />],
    ['starboard', t('右舷炮', 'Starboard'), 'E', <Cannon left={false} />],
    ['boost', t('冲刺', 'Sprint'), 'Space', <Gauge />],
    ['repair', t('修复', 'Repair'), 'R', <ShieldPlus />],
  ];
  const active = !g.finished && menu === 'none' && !s.disconnected && !me.down;
  function action(a: Action) {
    if (active) s.input.actions.push(a);
  }
  const humans = g.ships.filter((k) => !k.bot).length;
  const storm = g.mode === 'storm' && dist(me, stormZone(g.time)) > stormZone(g.time).r;
  return (
    <main
      className="battle"
      data-testid="battle"
      data-self={s.id}
      data-online={s.online}
      data-time={g.time.toFixed(2)}
      data-x={me.x.toFixed(3)}
      data-z={me.z.toFixed(3)}
      data-speed={me.speed.toFixed(2)}
      data-humans={humans}
      data-heading={me.heading.toFixed(3)}
    >
      <div ref={host} className="sea-view" aria-label={t('海战水域', 'Battle waters')} />
      <div className="battle-top">
        <button
          className="menu-toggle"
          aria-label={t('对局菜单', 'Battle menu')}
          onClick={() => showMenu('menu')}
        >
          <Menu />
        </button>
        <div className="hud-panel player-box">
          <div className="player-line">
            <ShipWheel size={16} />
            {me.name}
          </div>
          <div className="health-wrap">
            <span className="health">
              <i style={{ width: me.hp + '%' }} />
            </span>
            <span className="hp-label" data-testid="hp">
              {Math.ceil(me.hp)} HP
            </span>
          </div>
        </div>
        <div className="hud-panel hud-centre">
          <div className="hud-clock">
            <Clock3 size={16} />
            <span data-testid="clock">{timeText(g.time)}</span>
          </div>
          <div className="hud-score">
            <Trophy size={16} />
            <span data-testid="score">{me.score}</span>
          </div>
        </div>
        <div className="map-wrap">
          <Minimap g={g} id={s.id} label={t('海域小地图', 'Sea chart')} />
          {s.online && (
            <button
              className="room-badge"
              data-testid="room-code"
              title={t('复制房间码', 'Copy room code')}
              onClick={() => {
                navigator.clipboard
                  ?.writeText(s.code)
                  .then(() => {
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1400);
                  })
                  .catch(() => {});
              }}
            >
              {copied ? t('已复制', 'Copied') : s.code}
              <Copy size={11} />
            </button>
          )}
        </div>
      </div>
      <div className="battle-bottom">
        <div className="battle-meta">
          <span>
            <Flag size={12} />
            {modeInfo[g.mode][p.lang]}
          </span>
          <span data-testid="crew">
            <Users size={12} />
            {s.online
              ? t(
                  humans + ' 真人 · ' + (6 - humans) + ' 电脑',
                  humans + ' human · ' + (6 - humans) + ' bots',
                )
              : t('人机练习', 'Bot practice')}
          </span>
        </div>
        <div className="battle-buttons">
          {buttons.map(([key, title, hot, icon]) => (
            <button
              key={key}
              data-action={key}
              data-cooldown={me[key].toFixed(2)}
              className="act-btn"
              aria-label={title}
              disabled={!active}
              onPointerDown={(e) => {
                e.preventDefault();
                action(key);
              }}
              onClick={(e) => {
                if (e.detail === 0) action(key);
              }}
            >
              {icon}
              <span className="act-title">{title}</span>
              <kbd>{hot}</kbd>
              {me[key] > 0.02 && <span className="cooling">{Math.ceil(me[key])}s</span>}
            </button>
          ))}
        </div>
      </div>
      {!g.finished &&
        menu === 'none' &&
        (me.down > 0 ? (
          <div className="battle-notice">
            {t('船只沉没 · 重生倒计时 ', 'Ship sunk · Respawn in ')}
            {Math.ceil(me.down)}s
          </div>
        ) : storm ? (
          <div className="battle-notice">
            {t('船体受损，驶回风眼！', 'Hull taking damage. Return to the eye!')}
          </div>
        ) : hint ? (
          <div className="battle-notice practice-hint">
            {touchDevice
              ? t(
                  '按住自己的船拖动 · 点左右舷炮开火',
                  'Hold and drag your ship · Tap a broadside to fire',
                )
              : t('WASD 掌舵 · Q / E 发射侧舷炮', 'WASD to sail · Q / E fire broadsides')}
          </div>
        ) : null)}
      {menu === 'menu' && !g.finished && (
        <Modal
          title={s.online ? t('对局菜单', 'Battle menu') : t('单机已暂停', 'Practice paused')}
          icon={<Anchor />}
          close={() => showMenu('none')}
        >
          <div className="pause-content">
            <p>
              {s.online
                ? t(
                    '联机对局仍在继续，计时和其他舰船不会暂停。',
                    'The online match is live. The clock and other ships keep moving.',
                  )
                : t(
                    '计时、舰船、炮弹和技能冷却均已暂停。',
                    'The clock, ships, cannonballs and cooldowns are paused.',
                  )}
            </p>
            <button className="gold-btn" onClick={() => showMenu('none')}>
              <ShipWheel size={17} />
              {t('继续航行', 'Resume sailing')}
            </button>
            <button className="outline-btn" onClick={() => showMenu('guide')}>
              {t('航海指南', 'Sailing guide')}
            </button>
            <button className="outline-btn" onClick={() => change({ muted: !p.muted })}>
              {p.muted ? <VolumeX size={14} /> : <Volume2 size={14} />}{' '}
              {p.muted ? t('开启声音', 'Unmute') : t('静音', 'Mute')}
            </button>
            <button className="text-btn" onClick={leave}>
              <X size={15} />
              {t('返回港口', 'Return to harbor')}
            </button>
          </div>
        </Modal>
      )}
      {menu === 'guide' && !g.finished && <Guide t={t} close={() => showMenu('menu')} />}
      {g.finished && (
        <div className="end-scrim">
          <section
            className="results"
            role="dialog"
            aria-modal="true"
            aria-label={t('战斗结算', 'Round results')}
          >
            <div className="result-head">
              <Trophy />
              <h2>{t('战斗结算', 'Round results')}</h2>
            </div>
            <p className="result-title">
              {winners.length > 1
                ? t('最高分并列', 'Tied for first')
                : t(winners[0].name + ' 赢得胜利', winners[0].name + ' wins')}
            </p>
            <p className="result-sub">
              {t('你的名次', 'Your place')} #{rank} · {me.kills} {t('击沉', 'sunk')} · {me.chests}{' '}
              {t('宝箱', 'chests')}
            </p>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>{t('舰长', 'Captain')}</th>
                  <th>{t('积分', 'Score')}</th>
                </tr>
              </thead>
              <tbody>
                {order.map((v) => (
                  <tr className={v.id === me.id ? 'me' : ''} key={v.id}>
                    <td>{1 + order.filter((k) => k.score > v.score).length}</td>
                    <td>
                      {v.name}
                      {v.id === me.id ? ' ★' : ''}
                    </td>
                    <td>{v.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="result-actions">
              {!s.online && (
                <button className="gold-btn" onClick={replay}>
                  <RotateCcw size={16} />
                  {t('再战一局', 'Play again')}
                </button>
              )}
              <button className="outline-btn" onClick={leave}>
                {t('返回港口', 'Return to harbor')}
              </button>
            </div>
          </section>
        </div>
      )}
      {((s.disconnected && !g.finished) || graphicsError) && (
        <Modal
          title={
            graphicsError
              ? t('无法启动三维画面', '3D rendering unavailable')
              : t('联机连接已断开', 'Connection lost')
          }
          icon={<Radio />}
          close={leave}
        >
          <div className="pause-content">
            <p>
              {graphicsError
                ? t(
                    '请开启浏览器的硬件加速，再重新进入海域。',
                    'Enable browser hardware acceleration and enter the arena again.',
                  )
                : t(
                    '服务器已将船只交给电脑。你可以回港后重新加入。',
                    'A bot has taken the helm. Return to the harbor to join again.',
                  )}
            </p>
            <button className="gold-btn" onClick={leave}>
              {t('返回港口', 'Return to harbor')}
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}
