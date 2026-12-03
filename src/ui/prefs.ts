import type { Difficulty, Mode } from '../game/sim';
export type Lang = 'zh' | 'en';
export type Tr = (zh: string, en: string) => string;
export type Prefs = {
  lang: Lang;
  name: string;
  difficulty: Difficulty;
  low: boolean;
  volume: number;
  muted: boolean;
  mode: Mode;
};
export const touchDevice = navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches;
export function getPrefs(): Prefs {
  const defaults: Prefs = {
    lang: 'zh',
    name: '',
    difficulty: 'normal',
    low: touchDevice,
    volume: 0.55,
    muted: false,
    mode: 'battle',
  };
  try {
    const p = JSON.parse(localStorage.getItem('stormbreakers.preferences') || '{}');
    return { ...defaults, ...p };
  } catch {
    return defaults;
  }
}
export const modeInfo = {
  battle: {
    zh: '自由海战',
    en: 'Free Battle',
    desc: ['侧舷交锋，击沉敌舰夺分。', 'Trade broadsides and sink rivals.'],
  },
  storm: {
    zh: '风暴生存',
    en: 'Storm Survival',
    desc: ['驶入风眼，在雷暴中求生。', 'Stay inside the shifting storm eye.'],
  },
  treasure: {
    zh: '宝藏争夺',
    en: 'Treasure Hunt',
    desc: ['追逐宝箱，抢先夺下战利品。', 'Race rival crews to floating chests.'],
  },
} as const;
