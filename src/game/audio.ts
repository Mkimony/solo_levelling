class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  public unlock(): void {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(val: boolean): void {
    this.muted = val;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private getReadyCtx(): AudioContext | null {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  private noiseBuffer(ctx: AudioContext, duration: number): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  public playSwing(comboStep: number): void {
    const ctx = this.getReadyCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.14);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const baseFreq = comboStep === 3 ? 640 : comboStep === 2 ? 840 : comboStep === 1 ? 1150 : 960;
    filter.frequency.setValueAtTime(baseFreq * 1.45, now);
    filter.frequency.exponentialRampToValueAtTime(baseFreq * 0.4, now + 0.12);
    filter.Q.value = 2.0;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(comboStep >= 2 ? 0.18 : 0.12, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  public playHit(crit: boolean, heavy = false): void {
    const ctx = this.getReadyCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = crit ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(crit ? 220 : heavy ? 155 : 122, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + (crit ? 0.15 : 0.09));
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(crit ? 0.22 : heavy ? 0.17 : 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (crit ? 0.16 : 0.1));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);

    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer(ctx, 0.06);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = crit ? 1400 : 1800;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(crit ? 0.13 : 0.06, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    n.connect(hp);
    hp.connect(ng);
    ng.connect(ctx.destination);
    n.start(now);
  }

  public playPlayerHurt(): void {
    const ctx = this.getReadyCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playDodge(): void {
    const ctx = this.getReadyCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.18);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(1500, now);
    f.frequency.exponentialRampToValueAtTime(280, now + 0.17);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    src.connect(f);
    f.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  }

  public playSkill(): void {
    const ctx = this.getReadyCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [320, 480, 680].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      const t = now + i * 0.05;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.42, t + 0.16);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1800;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.085, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  public playNova(): void {
    const ctx = this.getReadyCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.42);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1200, now);
    f.frequency.exponentialRampToValueAtTime(280, now + 0.4);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    osc.connect(f);
    f.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  public playAuthority(): void {
    const ctx = this.getReadyCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(190, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.55);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.28, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    sub.connect(sg);
    sg.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.6);

    const tone = ctx.createOscillator();
    tone.type = 'triangle';
    tone.frequency.setValueAtTime(520, now);
    tone.frequency.exponentialRampToValueAtTime(160, now + 0.35);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.09, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    tone.connect(tg);
    tg.connect(ctx.destination);
    tone.start(now);
    tone.stop(now + 0.4);
  }

  public playCoin(): void {
    const ctx = this.getReadyCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.setValueAtTime(1320, now + 0.045);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playForge(): void {
    const ctx = this.getReadyCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.08);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 2600;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(f);
    f.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playBossTelegraph(): void {
    const ctx = this.getReadyCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.linearRampToValueAtTime(66, now + 0.35);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playBossSlam(): void {
    const ctx = this.getReadyCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.42);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.3, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  public playSystemBlip(): void {
    const ctx = this.getReadyCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(1140, now + 0.06);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.065, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playLevelUp(): void {
    const ctx = this.getReadyCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.6);
    });
  }

  public playArise(success: boolean): void {
    const ctx = this.getReadyCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (success) {
      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(68, now);
      sub.frequency.exponentialRampToValueAtTime(34, now + 1.3);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.001, now);
      sg.gain.linearRampToValueAtTime(0.32, now + 0.12);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
      sub.connect(sg);
      sg.connect(ctx.destination);
      sub.start(now);
      sub.stop(now + 1.45);

      [196, 293.66, 392, 466.16, 587.33].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(420, now);
        f.frequency.exponentialRampToValueAtTime(2200, now + 0.4);
        f.frequency.exponentialRampToValueAtTime(520, now + 1.35);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.055, now + 0.18 + i * 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
        osc.frequency.setValueAtTime(freq, now);
        osc.connect(f);
        f.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 1.45);
      });
    } else {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + 0.35);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.42);
    }
  }
}

export const soundEngine = new SoundEngine();
