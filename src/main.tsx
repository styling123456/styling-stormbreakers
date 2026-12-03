import { createRoot } from 'react-dom/client';
import { useEffect, useRef, useState } from 'react';
import { practice, type Session, type Options } from './game/session';
import { Battle } from './ui/Battle';
import { Lobby } from './ui/Lobby';
import { touchDevice, getPrefs, type Prefs, type Tr } from './ui/prefs';
import { sound } from './game/audio';
import { connect } from './game/network';
import './style.css';
function App() {
  const [p, setPrefs] = useState(getPrefs),
    [s, set] = useState<Session | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const last = useRef<Options | null>(null),
    pending = useRef<AbortController | null>(null);
  const t: Tr = (zh, en) => (p.lang === 'zh' ? zh : en);
  useEffect(() => {
    document.documentElement.lang = p.lang === 'zh' ? 'zh-CN' : 'en';
    try {
      localStorage.setItem('stormbreakers.preferences', JSON.stringify(p));
    } catch {}
    sound.set(p.volume, p.muted);
  }, [p]);
  function change(v: Partial<Prefs>) {
    setPrefs((prev) => ({ ...prev, ...v }));
    if ('muted' in v || 'volume' in v) sound.unlock();
  }
  function leave() {
    pending.current?.abort();
    s?.dispose();
    set(null);
    setError('');
  }
  async function launch(options: Options) {
    setError('');
    sound.unlock();
    last.current = options;
    if (options.play === 'practice') {
      s?.dispose();
      set(practice(options));
      return;
    }
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    try {
      const joined = await connect(options, controller.signal);
      if (controller.signal.aborted) {
        joined.dispose();
        return;
      }
      set(joined);
    } catch (e) {
      if (controller.signal.aborted) return;
      const reason = e instanceof Error ? e.message : 'offline';
      setError(
        reason === 'unknown_room'
          ? t(
              '房间不存在或对局已结束，请核对房间码。',
              'Room not found or the round has ended. Check the code.',
            )
          : reason === 'full'
            ? t('房间已有六位真人舰长。', 'All six seats are taken.')
            : t(
                '暂时无法连接服务器，请稍后再试。',
                'Could not reach the server. Please try again.',
              ),
      );
    } finally {
      if (pending.current === controller) {
        setBusy(false);
        pending.current = null;
      }
    }
  }
  return s ? (
    <Battle
      key={s.online ? s.code : 'practice'}
      s={s}
      p={p}
      t={t}
      change={change}
      leave={leave}
      replay={() => {
        if (last.current) void launch(last.current);
      }}
    />
  ) : (
    <Lobby
      p={p}
      t={t}
      change={change}
      busy={busy}
      cancel={() => {
        pending.current?.abort();
        setBusy(false);
      }}
      error={error}
      onLaunch={launch}
    />
  );
}
document.documentElement.classList.toggle('touch', touchDevice);
createRoot(document.getElementById('root')!).render(<App />);
