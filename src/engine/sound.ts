/** Synthesised stand-ins until the real sound files arrive. */
export class Sound {
  enabled = true;
  private ctx?: AudioContext;

  private get audio() {
    return (this.ctx ??= new AudioContext());
  }

  private tone(from: number, to: number, seconds: number, volume: number, type: OscillatorType = 'sine', delay = 0) {
    const { audio } = this;
    const at = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + seconds);
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + seconds);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + seconds);
  }

  private noise(seconds: number, volume: number, cutoff: number) {
    const { audio } = this;
    const buffer = audio.createBuffer(1, audio.sampleRate * seconds, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();
    source.buffer = buffer;
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start();
  }

  play(name: 'land' | 'crash' | 'win') {
    if (!this.enabled) return;
    if (name === 'land') {
      this.tone(120, 42, 0.28, 0.5);
      this.noise(0.18, 0.25, 900);
    } else if (name === 'crash') {
      this.tone(90, 28, 0.9, 0.6);
      this.noise(1.1, 0.5, 1400);
    } else {
      [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.35, 0.16, 'triangle', i * 0.08));
    }
  }
}
