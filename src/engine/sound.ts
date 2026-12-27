const KEY = 'mlk-sound';

/** What the worker sends for every sound it has drawn. */
export interface Drawn<Name extends string> {
  name: Name;
  rate: number;
  data: Float32Array<ArrayBuffer>;
}

interface Play {
  volume?: number;
  /** 2 is an octave up and twice as short. */
  rate?: number;
  delay?: number;
  /** How much of it the room gives back. */
  echo?: number;
}

/** Plays drawn sounds. Browsers stay silent until the first touch or key, so everything starts there. */
export class Sound<Name extends string> {
  private ctx?: AudioContext;
  private out!: GainNode;
  private room!: ConvolverNode;
  private buffers = new Map<Name, AudioBuffer>();
  private on: boolean;

  /** `artist` draws the sounds off the main thread. `ambience` goes round in the background for as long as the sound is on. */
  constructor(artist: Worker, private ambience?: { name: Name; volume: number }) {
    this.on = remembered();
    artist.addEventListener('message', ({ data: { name, rate, data } }: MessageEvent<Drawn<Name>>) => {
      const buffer = new AudioBuffer({ length: data.length, sampleRate: rate });
      buffer.copyToChannel(data, 0);
      this.buffers.set(name, buffer);
      if (name === this.ambience?.name) this.surround();
    });
    // Phones also silence the page after a call or a lock, so every touch checks again.
    for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, () => this.wake(), { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => (document.hidden ? void this.ctx?.suspend() : this.ctx && this.wake()));
  }

  get enabled() {
    return this.on;
  }

  set enabled(on: boolean) {
    this.on = on;
    try {
      localStorage.setItem(KEY, on ? 'on' : 'off');
    } catch {
      // Private windows may refuse; the choice then lasts until the page closes.
    }
    if (on) this.wake();
    else void this.ctx?.suspend();
  }

  play(name: Name, { volume = 1, rate = 1, delay = 0, echo = 0.16 }: Play = {}) {
    const { ctx } = this;
    const buffer = this.buffers.get(name);
    // A sleeping page would save the sounds up and play them all at once.
    if (!ctx || !buffer || !this.on || document.hidden) return;
    const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate });
    const level = new GainNode(ctx, { gain: volume });
    source.connect(level).connect(this.out);
    if (echo) level.connect(new GainNode(ctx, { gain: echo })).connect(this.room);
    source.start(ctx.currentTime + delay);
  }

  private wake() {
    if (!this.on || document.hidden) return;
    if (!this.ctx) {
      this.ctx = this.open();
      this.surround();
    }
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
  }

  private open() {
    const ctx = new AudioContext();
    this.out = new GainNode(ctx, { gain: 0.8 });
    this.room = new ConvolverNode(ctx, { buffer: yardEcho(ctx) });
    const limit = new DynamicsCompressorNode(ctx, { threshold: -10, knee: 8, ratio: 6, attack: 0.003, release: 0.2 });
    this.room.connect(this.out);
    this.out.connect(limit).connect(ctx.destination);
    return ctx;
  }

  /** Fades the ambience in once there is both something to play and somewhere to play it. */
  private surround() {
    const { ctx, ambience } = this;
    const buffer = ambience && this.buffers.get(ambience.name);
    if (!ctx || !buffer) return;
    const source = new AudioBufferSourceNode(ctx, { buffer, loop: true });
    const level = new GainNode(ctx, { gain: 0 });
    level.gain.setValueAtTime(0, ctx.currentTime);
    level.gain.linearRampToValueAtTime(ambience.volume, ctx.currentTime + 2.5);
    source.connect(level).connect(this.out);
    source.start();
  }
}

/** Sound is on until the player turns it off; the choice outlives the visit. */
function remembered() {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

/** Stone walls around an open yard: a short, dark tail, different for each ear. */
function yardEcho(ctx: AudioContext) {
  const buffer = ctx.createBuffer(2, Math.round(ctx.sampleRate * 1.4), ctx.sampleRate);
  for (const side of [0, 1]) {
    const data = buffer.getChannelData(side);
    let soft = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / ctx.sampleRate;
      soft += (Math.random() * 2 - 1 - soft) * (0.5 * Math.exp(-t * 2) + 0.06);
      data[i] = soft * Math.exp(-t / 0.28) * Math.min(1, t / 0.012);
    }
  }
  return buffer;
}
