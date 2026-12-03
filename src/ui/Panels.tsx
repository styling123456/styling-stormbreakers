import { useEffect, useRef, type ReactNode } from 'react';
import {
  X,
  BookOpen,
  SlidersHorizontal,
  ShipWheel,
  Crosshair,
  Trophy,
  Volume2,
  Anchor,
  Waves,
  PackageOpen,
} from 'lucide-react';
import type { Prefs, Tr } from './prefs';
export function Modal({
  title,
  icon,
  close,
  children,
}: {
  title: string;
  icon: ReactNode;
  close: () => void;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null),
    closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeRef.current();
      }
      if (e.key === 'Tab') {
        const buttons = box.current?.querySelectorAll<HTMLElement>(
          'button, input, select, [tabindex="0"]',
        );
        if (!buttons?.length) return;
        const first = buttons[0],
          last = buttons[buttons.length - 1];
        if (
          e.shiftKey &&
          (document.activeElement === first || document.activeElement === box.current)
        ) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('keydown', key, true);
      before?.focus();
    };
  }, []);
  return (
    <div
      className="scrim"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={box}
        className="modal"
      >
        <div className="modal-heading">
          {icon}
          <h2>{title}</h2>
          <button className="icon-btn" aria-label="关闭 / Close" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
export function Guide({ t, close }: { t: Tr; close: () => void }) {
  const sections = [
    [
      ShipWheel,
      t('掌舵航行', 'At the helm'),
      t(
        'W 前进，S 倒航，A / D 左右转向。触屏上按住自己的船，再拖向目的地；松手立即停船。',
        'W moves forward, S reverses, and A / D turn. On touchscreens, hold your ship and drag to your destination. Release to stop.',
      ),
    ],
    [
      Crosshair,
      t('侧舷开炮', 'Firing broadsides'),
      t(
        '让船侧对敌舰，Q 发射左舷炮，E 发射右舷炮。每侧独立装填 3 秒。拖船时，另一根手指可以同时点按炮钮。',
        'Turn your side toward a rival. Q fires port and E fires starboard. Each side reloads in 3 seconds. Tap a cannon with a second finger while dragging.',
      ),
    ],
    [
      Waves,
      t('冲刺与修复', 'Sprint and repair'),
      t(
        '空格冲刺 2 秒，冷却 12 秒。R 恢复 38 点船体耐久，冷却 16 秒。风暴模式下，留在小地图的风眼圈内。',
        'Space sprints for 2 seconds on a 12-second cooldown. R restores 38 hull points every 16 seconds. Stay inside the marked eye in Storm Survival.',
      ),
    ],
    [
      PackageOpen,
      t('宝箱与补给', 'Chests and supplies'),
      t(
        '靠近金色宝箱获得 35 分。绿色补给桶可恢复 30 点耐久，并立即重置炮和技能冷却。宝藏模式会出现更多宝箱。',
        'Sail near a gold chest for 35 points. Green supply barrels restore 30 hull and refresh both broadsides and abilities. Treasure Hunt spawns extra chests.',
      ),
    ],
    [
      Trophy,
      t('胜负规则', 'Winning the round'),
      t(
        '每局 3 分钟，击沉敌舰得 100 分。沉船 5 秒后重生，积分保留。时间结束时积分最高者获胜，同分并列。',
        'Rounds last 3 minutes. Sink a rival for 100 points. Respawn after 5 seconds with your score intact. Highest score wins and tied scores share the place.',
      ),
    ],
    [
      Anchor,
      t('集结舰队', 'Sailing together'),
      t(
        '人机练习可随时暂停。自动匹配寻找公开对局，也可创建房间并分享六位房间码。每局六艘船，空位由电脑接管。',
        'Practice can be paused. Matchmaking finds a public game, or create a room and share its six-character code. Bots crew open seats in each six-ship fleet.',
      ),
    ],
  ] as const;
  return (
    <Modal title={t('航海指南', 'Sailing guide')} icon={<BookOpen />} close={close}>
      <div className="guide-list">
        {sections.map(([Icon, title, body]) => (
          <section key={title}>
            <Icon size={20} />
            <div>
              <h3>{title}</h3>
              <p>{body}</p>
            </div>
          </section>
        ))}
      </div>
    </Modal>
  );
}
export function Settings({
  t,
  p,
  change,
  close,
  locked = false,
}: {
  t: Tr;
  p: Prefs;
  change: (x: Partial<Prefs>) => void;
  close: () => void;
  locked?: boolean;
}) {
  return (
    <Modal title={t('游戏设置', 'Settings')} icon={<SlidersHorizontal />} close={close}>
      <div className="settings-body">
        <fieldset disabled={locked}>
          <legend>{t('电脑难度', 'Bot difficulty')}</legend>
          <div className="segment">
            {(['easy', 'normal', 'hard'] as const).map((v, i) => (
              <button
                aria-pressed={p.difficulty === v}
                key={v}
                onClick={() => change({ difficulty: v })}
              >
                {[t('轻松', 'Easy'), t('标准', 'Normal'), t('困难', 'Hard')][i]}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>{t('画面质量', 'Graphics quality')}</legend>
          <div className="segment">
            {[false, true].map((v) => (
              <button aria-pressed={p.low === v} key={String(v)} onClick={() => change({ low: v })}>
                {v ? t('省电', 'Low power') : t('精细', 'High detail')}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>{t('主音量', 'Master volume')}</legend>
          <div className="volume-row">
            <Volume2 size={19} />
            <input
              type="range"
              aria-label={t('音量', 'Volume')}
              min="0"
              max="100"
              value={Math.round(p.volume * 100)}
              onChange={(e) => change({ volume: Number(e.target.value) / 100 })}
            />
            <output>{Math.round(p.volume * 100)}%</output>
          </div>
        </fieldset>
        <label className="check-row">
          <input
            type="checkbox"
            checked={p.muted}
            onChange={(e) => change({ muted: e.target.checked })}
          />
          {t('静音', 'Mute audio')}
        </label>
      </div>
    </Modal>
  );
}
