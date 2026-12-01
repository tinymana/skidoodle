/**
 * Placeholder sound effects synthesised with WebAudio (square/triangle waves and
 * filtered noise) for an early-PC feel. 100% original — no samples. To be
 * replaced/augmented by produced audio in Phase 2 (see ASSET_MANIFEST.md).
 */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private scrapeGain: GainNode | null = null;
  private scrapeFilter: BiquadFilterNode | null = null;
  muted = false;

  /** Must be called from a user gesture. Safe to call repeatedly. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);
    this.startScrape();
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.35;
    return this.muted;
  }

  private noiseBuffer(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const d = buf.getChannelData(0);
    let seed = 12345;
    for (let i = 0; i < d.length; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      d[i] = (seed / 0x7fffffff) * 2 - 1;
    }
    return buf;
  }

  private startScrape(): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(2);
    src.loop = true;
    this.scrapeFilter = ctx.createBiquadFilter();
    this.scrapeFilter.type = 'bandpass';
    this.scrapeFilter.frequency.value = 1800;
    this.scrapeFilter.Q.value = 0.8;
    this.scrapeGain = ctx.createGain();
    this.scrapeGain.gain.value = 0;
    src.connect(this.scrapeFilter).connect(this.scrapeGain).connect(this.master!);
    src.start();
  }

  /** Continuous ski scrape; call every frame. speed01 in [0, 1]. */
  setScrape(speed01: number, braking: boolean): void {
    if (!this.ctx || !this.scrapeGain || !this.scrapeFilter) return;
    const t = this.ctx.currentTime;
    const target = braking ? 0.1 + speed01 * 0.35 : speed01 * 0.12;
    this.scrapeGain.gain.setTargetAtTime(target, t, 0.05);
    this.scrapeFilter.frequency.setTargetAtTime(braking ? 900 : 1500 + speed01 * 1500, t, 0.05);
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.3, when = 0, slideTo?: number): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, freq: number, vol = 0.4): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(dur);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  }

  /** Low warning growl as a yeti approaches. */
  growl(): void {
    this.tone(90, 0.7, 'sawtooth', 0.25, 0, 70);
    this.noise(0.6, 300, 0.25);
  }
  /** The yeti got you. */
  roar(): void {
    this.tone(140, 0.5, 'sawtooth', 0.35, 0, 60);
    this.tone(210, 0.4, 'square', 0.2, 0.05, 90);
    this.noise(0.5, 700, 0.4);
  }
  countdown(): void { this.tone(440, 0.15); }
  go(): void { this.tone(880, 0.35); }
  jump(): void { this.tone(300, 0.15, 'square', 0.2, 0, 700); }
  land(): void { this.noise(0.08, 900, 0.3); }
  crash(): void { this.noise(0.35, 600, 0.6); this.tone(160, 0.3, 'triangle', 0.4, 0, 60); }
  wall(): void { this.tone(120, 0.08, 'triangle', 0.4); }
  paintOn(): void { this.tone(660, 0.06, 'square', 0.15); this.tone(990, 0.08, 'square', 0.15, 0.05); }
  paintOff(): void { this.tone(660, 0.06, 'square', 0.15); this.tone(440, 0.08, 'square', 0.15, 0.05); }
  color(): void { this.tone(1200, 0.05, 'square', 0.12); }
  /** Accuracy reached the threshold: the finish gate opens. */
  gateOpen(): void {
    [660, 880, 1320].forEach((f, i) => this.tone(f, 0.1, 'square', 0.18, i * 0.07));
  }
  /** Skied through a paint bucket. */
  splash(): void {
    this.noise(0.18, 2500, 0.25);
    this.tone(500, 0.12, 'square', 0.15, 0, 1100);
  }
  select(): void { this.tone(760, 0.05, 'square', 0.15); }
  finish(): void {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.16, 'square', 0.22, i * 0.11));
  }
  record(): void {
    [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.2, 'square', 0.2, 0.8 + i * 0.12));
  }
  timeup(): void {
    [440, 392, 349, 262].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.3, i * 0.18));
  }
}
