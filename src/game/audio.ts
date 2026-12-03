import type { GameEvent } from './sim';
class OceanAudio {
  private ctx?: AudioContext;
  private master?: GainNode;
  private bed?: GainNode;
  private noise?: AudioBuffer;
  private volume = 0.55;
  private muted = false;
  private underway = false;
  set(volume: number, muted: boolean) {
    this.volume = volume;
    this.muted = muted;
    this.levels();
  }
  unlock() {
    if (!this.ctx) {
      const C =
        window.AudioContext ||
        (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!C) return;
      const c = (this.ctx = new C()),
        gain = (this.master = c.createGain());
      gain.connect(c.destination);
      this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
      const data = this.noise.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        last = (last + Math.random() * 0.34 - 0.17) / 1.025;
        data[i] = last;
      }
      const surf = c.createBufferSource(),
        filter = c.createBiquadFilter();
      surf.buffer = this.noise;
      surf.loop = true;
      filter.type = 'lowpass';
      filter.frequency.value = 780;
      const bed = (this.bed = c.createGain());
      bed.gain.value = 0;
      surf.connect(filter).connect(bed).connect(gain);
      surf.start();
      const tide = c.createOscillator(),
        mod = c.createGain();
      tide.frequency.value = 0.135;
      mod.gain.value = 270;
      tide.connect(mod).connect(filter.frequency);
      tide.start();
      this.levels();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
  }
  sailing(on: boolean) {
    this.underway = on;
    this.levels();
  }
  private levels() {
    if (this.ctx && this.master && this.bed) {
      const t = this.ctx.currentTime;
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume * 0.72, t, 0.04);
      this.bed.gain.setTargetAtTime(this.underway ? 0.12 : 0, t, 0.16);
    }
  }
  effect(kind: GameEvent['kind'], intensity: number) {
    const c = this.ctx;
    if (!c || !this.master || this.muted || !this.underway || c.state !== 'running') return;
    const now = c.currentTime,
      heavy = kind === 'sink' || kind === 'fire' || kind === 'hit';
    const len = kind === 'sink' ? 1.25 : kind === 'fire' ? 0.45 : kind === 'hit' ? 0.36 : 0.24;
    const gain = c.createGain();
    gain.connect(this.master);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(
      Math.max(0.002, intensity * (heavy ? 0.57 : 0.22)),
      now + 0.012,
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, now + len);
    if (heavy || kind === 'splash' || kind === 'boost') {
      const src = c.createBufferSource(),
        f = c.createBiquadFilter();
      src.buffer = this.noise!;
      f.type = 'lowpass';
      f.frequency.setValueAtTime(kind === 'splash' ? 2500 : 1700, now);
      f.frequency.exponentialRampToValueAtTime(90, now + len);
      src.connect(f).connect(gain);
      src.start(now, Math.random());
      src.stop(now + len);
      src.onended = () => {
        src.disconnect();
        f.disconnect();
      };
    }
    if (kind !== 'splash' && kind !== 'boost') {
      const osc = c.createOscillator();
      osc.type = heavy ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(
        heavy ? (kind === 'fire' ? 125 : 90) : kind === 'loot' ? 580 : 340,
        now,
      );
      osc.frequency.exponentialRampToValueAtTime(heavy ? 32 : 880, now + len);
      osc.connect(gain);
      osc.start();
      osc.stop(now + len);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
    }
  }
}
export const sound = new OceanAudio();
