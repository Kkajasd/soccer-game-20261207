// Backyard Cup — all sound is synthesised with WebAudio, no audio files.
// Whistles, boot thumps and a crowd that swells when a goal goes in.

export class SoundBoard {
  constructor() {
    this.context = null;
    this.muted = false;
    this.crowdGain = null;
    this.crowdLevel = 0.05;
  }

  // Browsers only allow audio after a gesture; call from the first key/click.
  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.context = new AudioContext();
      this.startCrowdBed();
    } catch {
      this.context = null;
    }
  }

  // A low looped noise bed that reads as a distant crowd; its gain follows excitement.
  startCrowdBed() {
    if (!this.context) return;
    const length = this.context.sampleRate * 2;
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // brown-ish, softer than white noise
      data[i] = last * 3.0;
    }
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.6;
    this.crowdGain = this.context.createGain();
    this.crowdGain.gain.value = this.muted ? 0 : this.crowdLevel;
    source.connect(filter).connect(this.crowdGain).connect(this.context.destination);
    source.start();
  }

  setCrowdExcitement(level) {
    this.crowdLevel = level;
    if (this.crowdGain && !this.muted) {
      this.crowdGain.gain.setTargetAtTime(level, this.context.currentTime, 0.4);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.crowdGain) {
      this.crowdGain.gain.value = this.muted ? 0 : this.crowdLevel;
    }
    return this.muted;
  }

  // Short filtered thump for a kick, pass or trap.
  thump(strength = 1) {
    if (!this.context || this.muted) return;
    const t = this.context.currentTime;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.09);
    gain.gain.setValueAtTime(0.35 * strength, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain).connect(this.context.destination);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  // Two-tone pea whistle: one blast for kick-off, three for full time.
  whistle(blasts = 1) {
    if (!this.context || this.muted) return;
    const t0 = this.context.currentTime;
    for (let b = 0; b < blasts; b++) {
      const t = t0 + b * 0.32;
      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2350, t);
      osc.frequency.setValueAtTime(2650, t + 0.08);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
      gain.gain.setValueAtTime(0.12, t + 0.2);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(gain).connect(this.context.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    }
  }

  // A rising cheer: the crowd bed swells and a noise burst rides over it.
  cheer() {
    if (!this.context || this.muted) return;
    this.setCrowdExcitement(0.22);
    window.setTimeout(() => this.setCrowdExcitement(0.05), 2600);
    const t = this.context.currentTime;
    const length = this.context.sampleRate * 1.4;
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.4;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
    source.connect(filter).connect(gain).connect(this.context.destination);
    source.start(t);
  }
}
