export class AudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.humOsc = null;
    this.humGain = null;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 1;
        this.masterGain.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.02);
    }
    if (this.muted) {
      this.stopComboHum();
    }
    return this.muted;
  }

  getOutput() {
    return this.masterGain ?? this.ctx?.destination ?? null;
  }

  playTone(frequency = 440, duration = 0.08, type = "sine", volume = 0.12) {
    if (this.muted || !this.ctx) return;
    const out = this.getOutput();
    if (!out) return;

    const now = this.ctx.currentTime;
    const oscillator = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    oscillator.connect(gain);
    gain.connect(out);

    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  /** Subtle mechanical key click using a short filtered noise burst + crisp transient */
  playKeyClick(isPurge = false) {
    if (this.muted || !this.ctx) return;
    const out = this.getOutput();
    if (!out) return;

    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.018);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(isPurge ? 1600 : 2400, now);
    filter.Q.setValueAtTime(2.2, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(now);

    // Subtle mechanical switch body thock
    this.playTone(isPurge ? 320 : 480, 0.022, "triangle", 0.045);
  }

  /** Harmonic ascending chime when a valid record is restored */
  playRestoreChime(combo = 1) {
    if (this.muted || !this.ctx) return;
    const out = this.getOutput();
    if (!out) return;

    const now = this.ctx.currentTime;
    const base = 523.25 * Math.min(1.5, 1 + Math.max(0, combo - 1) * 0.04); // C5 scaled slightly by combo
    const notes = [base, base * 1.25, base * 1.5];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.045;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.1, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);

      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.19);
    });
  }

  /** Two-pulse dissonant corruption alarm for penalties, hazards, or expired records */
  playCorruptionAlarm() {
    if (this.muted || !this.ctx) return;
    const out = this.getOutput();
    if (!out) return;

    const now = this.ctx.currentTime;
    [0, 0.09].forEach((offset) => {
      const start = now + offset;
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc1.type = "sawtooth";
      osc2.type = "square";
      osc1.frequency.setValueAtTime(190, start);
      osc1.frequency.linearRampToValueAtTime(135, start + 0.08);
      osc2.frequency.setValueAtTime(202, start);
      osc2.frequency.linearRampToValueAtTime(142, start + 0.08);

      gain.gain.setValueAtTime(0.08, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.085);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(out);

      osc1.start(start);
      osc2.start(start);
      osc1.stop(start + 0.09);
      osc2.stop(start + 0.09);
    });
  }

  /** Subtle sustained combo hum that rises in pitch/presence with active combo */
  updateComboHum(combo = 0) {
    if (this.muted || !this.ctx || combo < 2) {
      this.stopComboHum();
      return;
    }
    const out = this.getOutput();
    if (!out) return;

    const now = this.ctx.currentTime;
    if (!this.humOsc) {
      this.humOsc = this.ctx.createOscillator();
      this.humGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(320, now);

      this.humOsc.type = "sawtooth";
      this.humGain.gain.setValueAtTime(0.001, now);

      this.humOsc.connect(filter);
      filter.connect(this.humGain);
      this.humGain.connect(out);
      this.humOsc.start(now);
    }

    const targetFreq = Math.min(220, 82 + combo * 10);
    const targetGain = Math.min(0.045, 0.014 + combo * 0.003);
    this.humOsc.frequency.setTargetAtTime(targetFreq, now, 0.08);
    this.humGain.gain.setTargetAtTime(targetGain, now, 0.08);
  }

  stopComboHum() {
    if (!this.ctx || !this.humOsc || !this.humGain) return;
    const now = this.ctx.currentTime;
    try {
      this.humGain.gain.setTargetAtTime(0.0001, now, 0.04);
      this.humOsc.stop(now + 0.12);
    } catch {
      // Ignore if already stopped
    }
    this.humOsc = null;
    this.humGain = null;
  }
}
