// Generated arena sound: granite rumble, brush swish, collision crack, crowd swell.
// Everything is synthesised with WebAudio — no audio files, no network.
export class ArenaAudio {
  constructor() { this.ctx = null; this.muted = false; this.rumbleGain = null; this.brushGain = null; }
  ensureContext() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return this.ctx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(this.ctx.destination);
    this.startStoneRumble(); this.startBrushSwish();
    return this.ctx;
  }
  noiseBuffer() {
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }
  startStoneRumble() {
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer(); src.loop = true;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 240;
    this.rumbleGain = this.ctx.createGain(); this.rumbleGain.gain.value = 0;
    src.connect(filter).connect(this.rumbleGain).connect(this.master); src.start();
  }
  startBrushSwish() {
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer(); src.loop = true;
    src.playbackRate.value = 0.7;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass';
    filter.frequency.value = 2600; filter.Q.value = 0.8;
    this.brushGain = this.ctx.createGain(); this.brushGain.gain.value = 0;
    src.connect(filter).connect(this.brushGain).connect(this.master); src.start();
  }
  setStoneSpeed(speed, sweeping) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.rumbleGain.gain.setTargetAtTime(Math.min(0.16, speed * 0.035), t, 0.08);
    this.brushGain.gain.setTargetAtTime(sweeping * 0.11, t, 0.05);
  }
  graniteCrack(impact = 1) {
    if (!this.ensureContext()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(); osc.type = 'triangle';
    osc.frequency.setValueAtTime(1900 + impact * 500, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.09);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(Math.min(0.5, 0.18 + impact * 0.16), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain).connect(this.master); osc.start(t); osc.stop(t + 0.18);
  }
  crowdSwell(big = false) {
    if (!this.ensureContext()) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer(); src.loop = true;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 900;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(big ? 0.22 : 0.1, t + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (big ? 2.4 : 1.3));
    src.connect(filter).connect(gain).connect(this.master); src.start(t); src.stop(t + 2.6);
  }
  releaseClick() { this.graniteCrack(0.25); }
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
    return this.muted;
  }
}
