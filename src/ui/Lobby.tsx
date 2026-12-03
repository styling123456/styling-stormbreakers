import { useEffect, useRef, useState } from 'react';
import {
  Anchor,
  BookOpen,
  Check,
  ChevronDown,
  CircleHelp,
  Clock3,
  Flag,
  Globe2,
  Keyboard,
  Radio,
  Sailboat,
  Settings2,
  ShipWheel,
  Swords,
  Users,
  Volume2,
  VolumeX,
  Waves,
  UserRound,
  X,
} from 'lucide-react';
import { harbor } from '../art/stage';
import type { Options, PlayType } from '../game/session';
import type { Mode } from '../game/sim';
import { BrandMark, CompassArt, ModeArt } from './Art';
import { Guide, Settings } from './Panels';
import { modeInfo, type Prefs, type Tr } from './prefs';
function Harbor({ low }: { low: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!host.current) return;
    try {
      return harbor(host.current, low);
    } catch (e) {
      console.warn('Harbor preview', e);
    }
  }, [low]);
  return <div className="harbor" ref={host} aria-hidden="true" />;
}
export function Lobby({
  p,
  t,
  change,
  onLaunch,
  busy,
  cancel,
  error,
}: {
  p: Prefs;
  t: Tr;
  change: (x: Partial<Prefs>) => void;
  onLaunch: (o: Options) => void;
  busy: boolean;
  cancel: () => void;
  error: string;
}) {
  const [panel, setPanel] = useState<'guide' | 'settings' | null>(null),
    [play, setPlay] = useState<PlayType>('practice'),
    [code, setCode] = useState('');
  const modes: Mode[] = ['battle', 'storm', 'treasure'];
  const playTitles = {
    practice: t('人机练习', 'Bot practice'),
    match: t('自动匹配', 'Quick match'),
    create: t('创建房间', 'Create room'),
    join: t('房间码加入', 'Join by code'),
  };
  return (
    <div className="lobby">
      <header className="topbar">
        <div className="bar-inner">
          <a
            href="#"
            className="brand"
            aria-label="Styling Stormbreakers"
            onClick={(e) => {
              e.preventDefault();
              setPanel(null);
              window.scrollTo(0, 0);
            }}
          >
            <BrandMark />
            <span>
              <strong>STYLING</strong>
              <small>STORMBREAKERS</small>
            </span>
          </a>
          <nav className="main-nav" aria-label={t('主导航', 'Navigation')}>
            <button className={!panel ? 'active' : ''} onClick={() => setPanel(null)}>
              <Anchor />
              {t('港口大厅', 'Harbor')}
            </button>
            <button className={panel === 'guide' ? 'active' : ''} onClick={() => setPanel('guide')}>
              <BookOpen />
              {t('航海指南', 'Sailing guide')}
            </button>
            <button
              className={panel === 'settings' ? 'active' : ''}
              onClick={() => setPanel('settings')}
            >
              <Settings2 />
              {t('设置', 'Settings')}
            </button>
          </nav>
          <div className="top-actions">
            <button
              className="icon-btn sound-toggle"
              aria-label={p.muted ? t('开启声音', 'Unmute') : t('静音', 'Mute')}
              title={t('切换声音', 'Toggle sound')}
              onClick={() => change({ muted: !p.muted })}
            >
              {p.muted ? <VolumeX /> : <Volume2 />}
            </button>
            <button
              className="lang-switch"
              aria-label={t('Switch to English', '切换到中文')}
              onClick={() => change({ lang: p.lang === 'zh' ? 'en' : 'zh' })}
            >
              <Globe2 />
              <b className={p.lang === 'zh' ? 'chosen' : ''}>中</b>
              <i>/</i>
              <b className={p.lang === 'en' ? 'chosen' : ''}>EN</b>
            </button>
            <button
              className="icon-btn mobile-settings"
              aria-label={t('设置', 'Settings')}
              onClick={() => setPanel('settings')}
            >
              <Settings2 />
            </button>
          </div>
        </div>
      </header>
      <main>
        <section className="hero">
          <Harbor low={p.low} />
          <div className="hero-shade" />
          <div className="hero-inner">
            <div className="hero-copy">
              <div className="genre">
                <span />
                {t('帆船海战竞技场', 'SAILING COMBAT ARENA')}
              </div>
              <h1 className={p.lang === 'en' ? 'english' : ''}>{t('破风者', 'Stormbreakers')}</h1>
              <div className="hero-sub">{t('STYLING STORMBREAKERS', 'STYLING · 破风者')}</div>
              <p>
                {t(
                  '执掌三桅战舰，在群岛之间展开一场海上对决。',
                  'Take the helm of a three-masted warship and battle across the archipelago.',
                )}
              </p>
              <div className="hero-facts">
                <span>
                  <Clock3 />
                  {t('3 分钟对局', '3-minute rounds')}
                </span>
                <i />
                <span>
                  <Users />
                  {t('最多 6 人同场', 'Up to 6 captains')}
                </span>
              </div>
            </div>
          </div>
          <div className="chart-mark">
            <CompassArt />
          </div>
          <div className="map-name">
            <Waves size={14} />
            {t('破风群岛', 'Stormbreak Archipelago')}
          </div>
        </section>
        <div className="port-grid">
          <div className="operations">
            <div className="section-heading">
              <span className="heading-icon">
                <Swords />
              </span>
              <h2>{t('选择海战模式', 'Choose a game mode')}</h2>
            </div>
            <div className="mode-grid" role="group" aria-label={t('海战模式', 'Game mode')}>
              {modes.map((m) => (
                <button
                  key={m}
                  className={'mode-card ' + (m === p.mode ? 'selected' : '')}
                  data-mode={m}
                  aria-pressed={p.mode === m}
                  onClick={() => change({ mode: m })}
                >
                  <div className="mode-image">
                    <ModeArt mode={m} />
                    {p.mode === m && (
                      <span className="selection">
                        <Check size={12} strokeWidth={3} />
                      </span>
                    )}
                  </div>
                  <div className="mode-copy">
                    <h3>{modeInfo[m][p.lang]}</h3>
                    <p>{modeInfo[m].desc[p.lang === 'zh' ? 0 : 1]}</p>
                  </div>
                </button>
              ))}
            </div>
            <div className="quick-guide">
              <div className="guide-top">
                <h3>
                  <Keyboard />
                  {t('操舰速览', 'Helm controls')}
                </h3>
                <button onClick={() => setPanel('guide')}>
                  {t('完整指南', 'Full guide')}
                  <BookOpen size={14} />
                </button>
              </div>
              <div className="quick-keys">
                <span>
                  <kbd>WASD</kbd>
                  {t('航行', 'Sail')}
                </span>
                <span>
                  <kbd>Q / E</kbd>
                  {t('侧舷炮', 'Broadsides')}
                </span>
                <span>
                  <kbd>Space</kbd>
                  {t('冲刺', 'Sprint')}
                </span>
                <span>
                  <kbd>R</kbd>
                  {t('修复', 'Repair')}
                </span>
              </div>
              <p className="touch-guide">
                <ShipWheel size={15} />
                {t(
                  '按住船身拖动航行，另一根手指点炮钮。',
                  'Hold and drag your ship. Tap a cannon with your other finger.',
                )}
              </p>
            </div>
          </div>
          <form
            className="launch-panel"
            onSubmit={(e) => {
              e.preventDefault();
              if (!busy)
                onLaunch({
                  mode: p.mode,
                  difficulty: p.difficulty,
                  name: p.name.trim() || t('舰长', 'Captain'),
                  code,
                  play,
                });
            }}
          >
            <div className="section-heading">
              <span className="heading-icon">
                <ShipWheel />
              </span>
              <h2>{t('出航准备', 'Prepare to sail')}</h2>
            </div>
            <label htmlFor="nickname">{t('舰长昵称', 'Captain name')}</label>
            <div className="field">
              <UserRound />
              <input
                id="nickname"
                maxLength={18}
                autoComplete="nickname"
                value={p.name}
                placeholder={t('输入你的昵称', 'Enter your name')}
                onChange={(e) => change({ name: e.target.value })}
              />
            </div>
            <label htmlFor="play-type">{t('对局方式', 'Play with')}</label>
            <div className="field">
              <Radio />
              <select
                id="play-type"
                value={play}
                onChange={(e) => setPlay(e.target.value as PlayType)}
              >
                {Object.entries(playTitles).map(([v, title]) => (
                  <option value={v} key={v}>
                    {title}
                  </option>
                ))}
              </select>
              <ChevronDown className="select-chev" />
            </div>
            {play === 'join' && (
              <>
                <label htmlFor="room-code">{t('六位房间码', 'Six-character room code')}</label>
                <div className="field">
                  <Flag />
                  <input
                    id="room-code"
                    value={code}
                    maxLength={6}
                    required
                    pattern="[A-Za-z0-9]{6}"
                    autoComplete="off"
                    autoCapitalize="characters"
                    placeholder="A2BC3D"
                    onChange={(e) =>
                      setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                    }
                  />
                </div>
              </>
            )}
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <button className="gold-btn launch" disabled={busy}>
              <Sailboat size={21} />
              {busy ? t('正在连接海域…', 'Connecting…') : t('扬帆出航', 'Set sail')}
            </button>
            {busy && (
              <button type="button" className="text-btn" onClick={cancel}>
                <X size={15} />
                {t('取消连接', 'Cancel connection')}
              </button>
            )}
          </form>
        </div>
      </main>
      <footer>
        <span>
          <Anchor size={14} />
          Styling Stormbreakers
        </span>
        <button onClick={() => setPanel('guide')}>
          <CircleHelp size={14} />
          {t('游戏帮助', 'Game help')}
        </button>
      </footer>
      {panel === 'guide' && <Guide t={t} close={() => setPanel(null)} />}
      {panel === 'settings' && (
        <Settings t={t} p={p} change={change} close={() => setPanel(null)} />
      )}
    </div>
  );
}
