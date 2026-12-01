/**
 * Procedural sound effects with the Web Audio API: continuous motor/flywheel/intake beds
 * driven by robot state, plus one-shot cues. No audio files needed.
 */
export type Cue = 'shot' | 'intake' | 'score' | 'bigScore' | 'amplify' | 'buzzer' | 'beep' | 'start' | 'climb' | 'fail' | 'feed' | 'endgame';

export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private noise!: AudioBuffer;
  private drive?: { osc: OscillatorNode; sub: OscillatorNode; gain: GainNode; filter: BiquadFilterNode };
  private fly?: { osc: OscillatorNode; gain: GainNode };
  private roll?: { osc: OscillatorNode; gain: GainNode };
  private volume = 0.6;

  constructor() {
    const unlock = () => this.ensure();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }

  setVolume(v: number) {
    this.volume = v;
    if (this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  private ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // Drive motors: sawtooth whine + square sub through a lowpass
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.value = 0;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const sub = ctx.createOscillator();
    sub.type = 'square';
    osc.connect(filter);
    sub.connect(filter);
    filter.connect(g).connect(this.master);
    osc.start();
    sub.start();
    this.drive = { osc, sub, gain: g, filter };

    const mk = (type: OscillatorType) => {
      const o = ctx.createOscillator();
      o.type = type;
      const gg = ctx.createGain();
      gg.gain.value = 0;
      o.connect(gg).connect(this.master);
      o.start();
      return { osc: o, gain: gg };
    };
    this.fly = mk('sawtooth');
    this.roll = mk('triangle');
  }

  /** Continuous sounds from robot state (call every frame). */
  update(s: { speed: number; maxSpeed: number; omega: number; flywheel: number; intake: boolean; active: boolean }) {
    const c = this.ctx;
    if (!c || !this.drive || !this.fly || !this.roll) return;
    const t = c.currentTime;
    const load = Math.min(1, s.speed / s.maxSpeed + Math.abs(s.omega) * 0.06);
    const on = s.active ? 1 : 0;
    this.drive.osc.frequency.setTargetAtTime(70 + load * 260, t, 0.05);
    this.drive.sub.frequency.setTargetAtTime(35 + load * 120, t, 0.05);
    this.drive.filter.frequency.setTargetAtTime(500 + load * 1400, t, 0.05);
    this.drive.gain.gain.setTargetAtTime(on * (0.006 + load * 0.05), t, 0.06);
    this.fly.osc.frequency.setTargetAtTime(120 + s.flywheel * 520, t, 0.08);
    this.fly.gain.gain.setTargetAtTime(on * s.flywheel * 0.035, t, 0.1);
    this.roll.osc.frequency.setTargetAtTime(150, t, 0.05);
    this.roll.gain.gain.setTargetAtTime(on * (s.intake ? 0.05 : 0), t, 0.04);
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, at = 0, slideTo?: number) {
    const c = this.ctx!;
    const t = c.currentTime + at;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private burst(dur: number, freq: number, q: number, vol: number, at = 0) {
    const c = this.ctx!;
    const t = c.currentTime + at;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  play(cue: Cue) {
    if (!this.ctx) return;
    switch (cue) {
      case 'shot':
        this.burst(0.22, 900, 0.8, 0.5);
        this.tone(160, 0.18, 'sine', 0.35, 0, 60);
        break;
      case 'intake':
        this.tone(220, 0.09, 'square', 0.08, 0, 440);
        this.burst(0.08, 2500, 2, 0.15);
        break;
      case 'feed':
        this.burst(0.12, 600, 1, 0.2);
        break;
      case 'score':
        this.tone(880, 0.14, 'triangle', 0.18);
        this.tone(1320, 0.22, 'triangle', 0.16, 0.08);
        break;
      case 'bigScore':
        this.tone(660, 0.12, 'triangle', 0.2);
        this.tone(990, 0.12, 'triangle', 0.2, 0.08);
        this.tone(1320, 0.3, 'triangle', 0.2, 0.16);
        break;
      case 'amplify':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.2, 'square', 0.06, i * 0.07));
        break;
      case 'beep':
        this.tone(740, 0.14, 'square', 0.08);
        break;
      case 'start':
        this.tone(1480, 0.5, 'square', 0.08);
        break;
      case 'buzzer':
        this.tone(190, 1.1, 'sawtooth', 0.18);
        this.tone(196, 1.1, 'sawtooth', 0.12);
        break;
      case 'endgame':
        [0, 0.18, 0.36].forEach((t) => this.tone(1046, 0.12, 'square', 0.07, t));
        break;
      case 'climb':
        this.tone(90, 1.2, 'sawtooth', 0.05, 0, 180);
        break;
      case 'fail':
        this.tone(180, 0.15, 'square', 0.06, 0, 120);
        break;
    }
  }
}
