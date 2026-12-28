/** Draws sounds sample by sample, so the games ship no audio files. Times are in seconds, pitches in hertz. */
export const RATE = 44100;

interface Hit {
  at?: number;
  volume: number;
  /** Time in which the sound drops to about a third. */
  decay: number;
  attack?: number;
}

interface Tone extends Hit {
  freq: number;
  /** The pitch slides here, covering most of the way in `slide` seconds. */
  to?: number;
  slide?: number;
}

interface Noise extends Hit {
  pass: 'low' | 'band';
  freq: number;
  to?: number;
  slide?: number;
  /** Above 1 rings, below 1 is broad. */
  q?: number;
}

const SEMITONES: Record<string, number> = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };

/** The frequency of a note such as "A4" or "C#5". */
export function pitch(note: string) {
  const [, letter, sharp, octave] = /^([A-G])(#?)(\d)$/.exec(note)!;
  return 440 * 2 ** ((SEMITONES[letter!]! + (sharp ? 1 : 0)) / 12 + Number(octave) - 4);
}

/** The same numbers every time, so a sound that was checked is the sound that plays. */
export function dice(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A filter whose pitch can move while it runs. */
export function filter(pass: 'low' | 'band', q: number) {
  let low = 0;
  let band = 0;
  return (input: number, freq: number) => {
    const g = Math.tan((Math.PI * Math.min(freq, RATE * 0.45)) / RATE);
    const high = (input - low - (g + 1 / q) * band) / (1 + g * (g + 1 / q));
    const mid = g * high + band;
    band = g * high + mid;
    const bottom = g * mid + low;
    low = g * mid + bottom;
    return pass === 'low' ? bottom : mid / q;
  };
}

export class Clip {
  readonly data: Float32Array<ArrayBuffer>;
  readonly random: () => number;

  /** Only `half` makes clips of another rate; everything here draws at RATE. */
  constructor(readonly seconds: number, seed = 1, readonly rate = RATE) {
    this.data = new Float32Array(Math.round(seconds * rate));
    this.random = dice(seed);
  }

  between(min: number, max: number) {
    return min + this.random() * (max - min);
  }

  /** Adds `sample(time since the start of the hit)`, shaped by its attack and decay. */
  private add({ at = 0, volume, decay, attack = 0.001 }: Hit, sample: (t: number) => number) {
    const from = Math.round(at * RATE);
    const to = Math.min(this.data.length, from + Math.ceil((attack + decay * 8) * RATE));
    for (let i = from; i < to; i++) {
      const t = (i - from) / RATE;
      const shape = t < attack ? t / attack : Math.exp((attack - t) / decay);
      this.data[i]! += volume * shape * sample(t);
    }
    return this;
  }

  tone(o: Tone) {
    const { freq, to = freq, slide = 0.03 } = o;
    let phase = 0;
    return this.add(o, (t) => {
      phase += (2 * Math.PI * (to + (freq - to) * Math.exp(-t / slide))) / RATE;
      return Math.sin(phase);
    });
  }

  noise(o: Noise) {
    const { pass, freq, to = freq, slide = 0.1, q = 0.7 } = o;
    const run = filter(pass, q);
    return this.add(o, (t) => run(this.random() * 2 - 1, to + (freq - to) * Math.exp(-t / slide)));
  }

  /** Several clean tones at once: what wood, metal and clay do when struck. */
  strike(o: Hit & { modes: number[] }) {
    o.modes.forEach((freq, i) => this.tone({ ...o, freq, volume: o.volume / (1 + i * 0.6), decay: o.decay / (1 + i * 0.45) }));
    return this;
  }

  /** A plucked string: a short burst of noise that goes round and round and grows softer. */
  pluck({ at = 0, freq, volume, decay }: Hit & { freq: number }) {
    const period = RATE / freq;
    const size = Math.floor(period - 0.5);
    const tune = period - 0.5 - size;
    const keep = Math.exp(-1 / (freq * decay));
    const string = Float32Array.from({ length: size + 1 }, () => this.random() * 2 - 1);
    // Plucked away from the middle, and with a fingertip rather than a needle.
    let soft = 0;
    for (let i = 0; i <= size; i++) string[i] = soft += (string[i]! - soft) * 0.55;
    const mean = string.reduce((a, b) => a + b, 0) / string.length;
    string.forEach((v, i) => (string[i] = v - mean));
    const from = Math.round(at * RATE);
    const to = Math.min(this.data.length, from + Math.ceil(decay * 7 * RATE));
    let last = 0;
    let read = 0;
    for (let i = from; i < to; i++) {
      const now = string[read]! * tune + string[(read + 1) % (size + 1)]! * (1 - tune);
      string[read] = keep * 0.5 * (now + last);
      last = now;
      read = (read + 1) % (size + 1);
      this.data[i]! += volume * now;
    }
    return this;
  }

  /** A bamboo flute: it starts a little flat, the breath hisses along, and long notes begin to tremble. */
  blow({ at = 0, freq, length, volume }: { at?: number; freq: number; length: number; volume: number }) {
    const breath = filter('band', 3);
    const from = Math.round(at * RATE);
    const to = Math.min(this.data.length, from + Math.round((length + 0.35) * RATE));
    let phase = 0;
    for (let i = from; i < to; i++) {
      const t = (i - from) / RATE;
      const tremble = Math.min(1, Math.max(0, (t - 0.35) / 0.7)) * Math.sin(2 * Math.PI * 4.7 * t);
      phase += (2 * Math.PI * freq * (1 - 0.035 * Math.exp(-t / 0.05) + 0.006 * tremble)) / RATE;
      const air = Math.min(1, t / 0.09) * (1 + 0.18 * tremble) * (t < length ? 1 - (0.35 * t) / length : 0.65 * Math.exp((length - t) / 0.07));
      const body = Math.sin(phase) + 0.28 * air * Math.sin(2 * phase) + 0.12 * air * air * Math.sin(3 * phase);
      const hiss = breath(this.random() * 2 - 1, freq * 2.02) * (0.22 + 0.7 * Math.exp(-t / 0.05));
      this.data[i]! += volume * air * (body + hiss);
    }
    return this;
  }

  /** Rounds off the loudest peaks, sets the level and closes the end without a click. */
  finish(peak: number, warmth = 1.4) {
    const { data } = this;
    const top = data.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-9);
    const fade = Math.min(data.length, Math.round(0.03 * RATE));
    for (let i = 0; i < data.length; i++) {
      const end = Math.min(1, (data.length - 1 - i) / fade);
      data[i] = (peak * end * Math.tanh((data[i]! / top) * warmth)) / Math.tanh(warmth);
    }
    return this;
  }

  /** Lays the last `seconds` over the start, so the clip can go round without a seam. */
  loop(seconds: number, peak: number) {
    const { data } = this;
    const lap = Math.round(seconds * RATE);
    const length = data.length - lap;
    const out = new Clip(length / RATE);
    for (let i = 0; i < length; i++) {
      const t = Math.min(1, i / lap);
      out.data[i] = data[i]! * Math.sqrt(t) + (i < lap ? data[length + i]! * Math.sqrt(1 - t) : 0);
    }
    const top = out.data.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-9);
    for (let i = 0; i < length; i++) out.data[i]! *= peak / top;
    return out;
  }

  /** Lays everything after `seconds` over the start: a tune that goes round while its last notes still ring. */
  fold(seconds: number, peak: number) {
    const length = Math.round(seconds * RATE);
    const out = new Clip(seconds);
    out.data.set(this.data.subarray(0, length));
    for (let i = length; i < this.data.length; i++) out.data[(i - length) % length]! += this.data[i]!;
    const top = out.data.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-9);
    for (let i = 0; i < length; i++) out.data[i]! *= peak / top;
    return out;
  }

  /** Half the samples and half the memory, for long soft clips that go round. */
  half() {
    const { data } = this;
    const { length } = data;
    const out = new Clip(this.seconds, 1, RATE / 2);
    const v = (i: number) => data[(i + length) % length]!;
    // What the lower rate cannot hold is filtered out first, or it would come back as false notes.
    for (let i = 0; i < out.data.length; i++) {
      const at = i * 2;
      out.data[i] = 0.5 * v(at) + 0.28125 * (v(at - 1) + v(at + 1)) - 0.03125 * (v(at - 3) + v(at + 3));
    }
    return out;
  }
}
