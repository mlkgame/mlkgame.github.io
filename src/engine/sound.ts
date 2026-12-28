/** Where the player's choices are kept. */
const KEYS = { effects: 'mlk-sound', music: 'mlk-music' };

/** The two things a player can turn off. The background noises of a place belong to its effects. */
export type Part = keyof typeof KEYS;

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

const LEVEL = 0.8;

interface Tune<Name> {
  name: Name;
  volume: number;
}

/** Plays drawn sounds. Most browsers stay silent until the first touch or key, and everything starts there. */
export class Sound<Name extends string> {
  private ctx?: AudioContext;
  /** Effects and music go out side by side, so that either can fall silent alone. */
  private out!: Record<Part, GainNode>;
  private room!: ConvolverNode;
  private buffers = new Map<Name, AudioBuffer>();
  private on: Record<Part, boolean>;
  private loops = new Map<Name, GainNode>();
  private touched = false;

  /** `artists` draw the sounds off the main thread. `ambience` lists the sounds that go round in the background, with their volumes; `tune` is the music. */
  constructor(artists: Worker[], private ambience: Partial<Record<Name, number>> = {}, private tune?: Tune<Name>) {
    const effects = remembered('effects') ?? true;
    // There was one switch once: whoever turned it off wanted silence.
    this.on = { effects, music: remembered('music') ?? effects };
    const hang = ({ data: { name, rate, data } }: MessageEvent<Drawn<Name>>) => {
      const buffer = new AudioBuffer({ length: data.length, sampleRate: rate });
      buffer.copyToChannel(data, 0);
      this.buffers.set(name, buffer);
      if (name in this.ambience || name === this.tune?.name) this.surround();
    };
    for (const artist of artists) artist.addEventListener('message', hang);
    // Phones also silence the page after a call or a lock, so every touch checks again.
    for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, () => this.touch(), { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => (document.hidden ? void this.ctx?.suspend() : this.ctx && this.wake()));
    // Some browsers let a page play at once if the player came here from another page of the site.
    this.wake();
  }

  enabled(part: Part) {
    return this.on[part];
  }

  turn(part: Part, on: boolean) {
    this.on[part] = on;
    try {
      // Both, because a choice never made follows the other one.
      for (const each of Object.keys(KEYS) as Part[]) localStorage.setItem(KEYS[each], this.on[each] ? 'on' : 'off');
    } catch {
      // Private windows may refuse; the choice then lasts until the page closes.
    }
    if (this.ctx) this.out[part].gain.setTargetAtTime(on ? LEVEL : 0, this.ctx.currentTime, on ? 0.3 : 0.04);
    if (this.audible) this.wake();
    else void this.ctx?.suspend();
  }

  private get audible() {
    return this.on.effects || this.on.music;
  }

  /** Returns what cuts the sound short. */
  play(name: Name, { volume = 1, rate = 1, delay = 0, echo = 0.16 }: Play = {}) {
    const { ctx } = this;
    const buffer = this.buffers.get(name);
    // A sleeping page would save the sounds up and play them all at once.
    if (!ctx || !buffer || !this.on.effects || document.hidden || (!this.touched && ctx.state !== 'running')) return;
    const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate });
    const level = new GainNode(ctx, { gain: volume });
    source.connect(level).connect(this.out.effects);
    if (echo) level.connect(new GainNode(ctx, { gain: echo })).connect(this.room);
    source.start(ctx.currentTime + delay);
    return () => {
      level.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      source.stop(ctx.currentTime + 0.2);
    };
  }

  /** The music steps back for `seconds`, so that something louder can be heard. */
  duck(seconds: number) {
    const { ctx } = this;
    const level = this.tune && this.loops.get(this.tune.name)?.gain;
    if (!ctx || !level) return;
    level.cancelScheduledValues(ctx.currentTime);
    level.setTargetAtTime(this.tune!.volume * 0.3, ctx.currentTime, 0.08);
    level.setTargetAtTime(this.tune!.volume, ctx.currentTime + seconds, 0.8);
  }

  private touch() {
    this.touched = true;
    this.wake();
  }

  private wake() {
    if (!this.audible || document.hidden) return;
    if (!this.ctx) {
      this.ctx = this.open();
      this.surround();
    }
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
  }

  private open() {
    const ctx = new AudioContext();
    const gain = (part: Part) => new GainNode(ctx, { gain: this.on[part] ? LEVEL : 0 });
    this.out = { effects: gain('effects'), music: gain('music') };
    this.room = new ConvolverNode(ctx, { buffer: yardEcho(ctx) });
    const limit = new DynamicsCompressorNode(ctx, { threshold: -10, knee: 8, ratio: 6, attack: 0.003, release: 0.2 });
    // The musicians sit further away than everything else, so the yard answers them more.
    this.out.music.connect(new GainNode(ctx, { gain: 0.45 })).connect(this.room);
    this.room.connect(new GainNode(ctx, { gain: LEVEL })).connect(limit);
    for (const part of Object.values(this.out)) part.connect(limit);
    limit.connect(ctx.destination);
    return ctx;
  }

  /** Mixes the background; what cannot play yet joins in later. */
  surround(ambience = this.ambience) {
    this.ambience = ambience;
    const { ctx } = this;
    if (!ctx) return;
    for (const [name, volume] of Object.entries(ambience) as [Name, number][]) {
      (this.loops.get(name) ?? this.round(ctx, name, 'effects'))?.gain.setTargetAtTime(volume, ctx.currentTime, 0.7);
    }
    const { tune } = this;
    if (tune && !this.loops.has(tune.name)) this.round(ctx, tune.name, 'music')?.gain.setTargetAtTime(tune.volume, ctx.currentTime, 0.03);
  }

  /** Starts a sound that goes round, silent at first, if it has been drawn already. */
  private round(ctx: AudioContext, name: Name, part: Part) {
    const buffer = this.buffers.get(name);
    if (!buffer) return;
    const level = new GainNode(ctx, { gain: 0 });
    const source = new AudioBufferSourceNode(ctx, { buffer, loop: true });
    source.connect(level).connect(this.out[part]);
    source.start();
    this.loops.set(name, level);
    return level;
  }
}

/** The choice outlives the visit; undefined if it was never made. */
function remembered(part: Part) {
  try {
    const choice = localStorage.getItem(KEYS[part]);
    return choice === null ? undefined : choice !== 'off';
  } catch {
    return undefined;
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
