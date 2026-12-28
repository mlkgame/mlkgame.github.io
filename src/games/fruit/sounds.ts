import { Clip, filter, RATE } from '../../engine/synth';
import { type Phrase, speak } from '../../engine/voice';
import { bazaar } from './music';

/** Seconds of one breath of the sleeping seller. */
export const BREATH = 4.4;

const D4 = 293.66;
/** The scale of the music, so that every fruit plays a note that belongs to it. */
const SCALE = [0, 4, 5, 7, 8, 10];

/** How many times faster the `note` clip plays for fruit `step`: one note up per fruit, until it would get shrill. */
export function pitchOf(step: number) {
  const i = Math.min(12, step - 1);
  return 2 ** (Math.floor(i / SCALE.length) + SCALE[i % SCALE.length]! / 12);
}

const shout = (parts: [at: number, length: number, vowel: 'a' | 'e' | 'i' | 'o', from: number, to: number][], seed: number, height: number) => {
  const last = parts.at(-1)!;
  const phrase: Phrase = {
    mood: 'groan',
    seconds: last[0] + last[1],
    syllables: parts.map(([at, length, vowel, from, to], i) => ({ at, length, open: 1, onset: i ? 'stop' : 'hiss', vowel, pitch: [from, to] })),
  };
  return speak(new Clip(phrase.seconds + 0.25, seed), phrase, height).finish(0.8, 2.6);
};

const bells = (clip: Clip, notes: number[], every: number, volume: number, at = 0) => {
  notes.forEach((n, i) => {
    const freq = D4 * 2 ** (n / 12);
    clip.strike({ at: at + i * every, modes: [freq * 2, freq * 5.52], volume, decay: 0.3 });
    clip.pluck({ at: at + i * every, freq, volume: volume * 1.6, decay: 0.5 });
  });
  return clip;
};

const drum = (clip: Clip, at: number, volume: number, low = 80) =>
  clip.tone({ at, freq: low * 2.4, to: low, slide: 0.03, volume, decay: 0.16 }).noise({ at, pass: 'low', freq: 1600, volume: volume * 0.6, decay: 0.02 });

const wood = (clip: Clip, at: number, volume: number) =>
  clip.strike({ at, modes: [310, 540, 890, 1340], volume, decay: 0.05 }).noise({ at, pass: 'band', freq: 1300, q: 0.9, volume, decay: 0.025 });

export type SoundName =
  | 'music' | 'night' | 'snore' | 'click' | 'hover' | 'chest' | 'reveal' | 'note' | 'fly' | 'plop' | 'bonus' | 'squeak' | 'scream' | 'thief' | 'steps' | 'spill' | 'win' | 'thunder';

export const SOUNDS: Record<SoundName, () => Clip> = {
  click: () => new Clip(0.12, 3).strike({ modes: [1180, 1960, 3100], volume: 0.7, decay: 0.014 }).noise({ pass: 'band', freq: 2600, volume: 0.4, decay: 0.004 }).finish(0.5),

  /** The latch of a chest under the cursor. */
  hover: () => new Clip(0.2, 5).strike({ modes: [2100, 3300], volume: 0.4, decay: 0.02 }).strike({ at: 0.05, modes: [1500, 2600], volume: 0.3, decay: 0.02 }).finish(0.25),

  /** The latch, the hinges that creak, and the lid against the wall. */
  chest: () => {
    const clip = new Clip(0.95, 7);
    clip.strike({ modes: [1240, 2130, 3370], volume: 0.4, decay: 0.03 });
    for (let t = 0; t < 0.34; t += 1 / (34 + 90 * t)) {
      const up = 1 + 0.9 * t;
      clip.strike({ at: 0.06 + t, modes: [520, 1010, 1690, 2400].map((f) => f * up), volume: 0.3 * Math.sin((Math.PI * (t + 0.02)) / 0.38), decay: 0.011 });
    }
    return wood(clip, 0.42, 1).finish(0.6);
  },

  /** Light bursts out of the chest. */
  reveal: () => {
    const clip = new Clip(1.6, 11);
    clip.noise({ pass: 'band', freq: 900, to: 4200, slide: 0.16, q: 0.9, volume: 0.9, attack: 0.16, decay: 0.12 });
    for (let i = 0; i < 16; i++) clip.tone({ at: 0.12 + clip.between(0, 0.6), freq: 2349 * 2 ** (SCALE[Math.floor(clip.random() * 6)]! / 12), volume: clip.between(0.05, 0.14), decay: 0.07 });
    return clip.finish(0.42);
  },

  note: () => bells(new Clip(1.8, 13), [0, 7, 12], 0.06, 0.4).finish(0.5, 1),

  fly: () => new Clip(0.6, 17).noise({ pass: 'band', freq: 600, to: 2400, slide: 0.2, q: 1.2, volume: 1, attack: 0.2, decay: 0.07 }).finish(0.35),

  /** A fruit on other fruit, in wicker. */
  plop: () => {
    const clip = new Clip(0.5, 19);
    clip.tone({ freq: 240, to: 120, slide: 0.04, volume: 0.9, attack: 0.002, decay: 0.06 });
    for (let i = 0; i < 9; i++) clip.noise({ at: clip.between(0, 0.12), pass: 'band', freq: clip.between(900, 2600), q: 2, volume: 0.35, decay: 0.008 });
    return clip.finish(0.6);
  },

  bonus: () => {
    const clip = new Clip(3.2, 23);
    drum(clip, 0, 0.9);
    drum(clip, 0.44, 0.6, 100);
    drum(clip, 0.86, 0.9);
    bells(clip, [0, 4, 7, 12, 16], 0.07, 0.4, 0.05);
    bells(clip, [12, 16, 19, 24, 28], 0.07, 0.4, 0.5);
    for (let i = 0; i < 46; i++) {
      const at = 0.85 + clip.between(0, 1.2);
      clip.tone({ at, freq: 2349 * 2 ** ((SCALE[Math.floor(clip.random() * 6)]! + (i % 2) * 12) / 12), volume: 0.1 * (2.2 - at), decay: 0.08 });
    }
    return clip.finish(0.8);
  },

  /** The rat. */
  squeak: () => {
    const clip = new Clip(0.9, 29);
    for (const [at, up] of [[0, 1], [0.13, 1.15], [0.24, 1.05], [0.44, 1.25]] as const) {
      clip.tone({ at, freq: 1700 * up, to: 3100 * up, slide: 0.03, volume: 0.8, attack: 0.008, decay: 0.04 });
      clip.tone({ at, freq: 3500 * up, to: 6100 * up, slide: 0.03, volume: 0.25, attack: 0.008, decay: 0.03 });
    }
    return clip.noise({ pass: 'low', freq: 500, to: 90, slide: 0.2, volume: 1.4, decay: 0.2 }).finish(0.6);
  },

  /** The thief has been bitten. */
  scream: () => shout([[0.01, 0.75, 'a', 2.9, 3.4], [0.8, 0.22, 'a', 3.3, 2.2]], 31, 135),

  /** The seller: two angry barks. */
  thief: () => shout([[0.01, 0.24, 'e', 1.9, 1.5], [0.34, 0.5, 'i', 2.3, 1.4]], 37, 112),

  steps: () => {
    const clip = new Clip(1.7, 41);
    for (let i = 0; i < 11; i++) drum(clip, i * 0.135, 0.8 * (1 - i * 0.07), 110);
    return clip.finish(0.4);
  },

  /** The basket tips over. */
  spill: () => {
    const clip = new Clip(1.3, 43);
    for (let i = 0; i < 13; i++) {
      const at = clip.between(0, 0.8);
      clip.tone({ at, freq: clip.between(180, 300), to: 100, slide: 0.03, volume: 0.6 * (1.1 - at), decay: 0.05 });
    }
    return wood(clip, 0, 0.6).finish(0.5);
  },

  win: () => {
    const clip = new Clip(3.2, 47);
    bells(clip, [0, 4, 7, 12, 16, 19], 0.075, 0.42);
    for (const n of [0, 7, 12, 16, 24]) clip.pluck({ at: 0.6, freq: D4 * 2 ** (n / 12), volume: 0.55, decay: 0.75 });
    drum(clip, 0, 0.5);
    drum(clip, 0.6, 0.8);
    // Coins.
    for (let i = 0; i < 34; i++) {
      const f = clip.between(2700, 4600);
      clip.strike({ at: 0.5 + clip.between(0, 1.3), modes: [f, f * 1.58], volume: clip.between(0.04, 0.12), decay: 0.05 });
    }
    return clip.finish(0.75);
  },

  /** Far away, behind the castle. */
  thunder: () => {
    const clip = new Clip(5.5, 53);
    for (const [at, volume, decay] of [[0, 1, 0.5], [0.5, 1.2, 0.8], [1.3, 0.8, 1]] as const) clip.noise({ at, pass: 'low', freq: 190, to: 70, slide: 0.8, q: 0.8, volume, attack: 0.12, decay });
    return clip.finish(0.6);
  },

  /** In through the nose, with a rattle, and out through the moustache. */
  snore: () => {
    const clip = new Clip(3.7, 59);
    const nose = [filter('band', 3), filter('band', 5), filter('low', 0.8)] as const;
    const lips = filter('band', 7);
    let phase = 0;
    for (let i = 0; i < clip.data.length; i++) {
      const t = i / RATE;
      const air = clip.random() * 2 - 1;
      const swell = t < 1.5 ? Math.sin((Math.PI * t) / 1.5) ** 0.8 : 0;
      phase = (phase + (27 + 9 * (t / 1.5) + 2 * Math.sin(t * 40)) / RATE) % 1;
      const rattle = Math.exp(-phase * 5.5);
      const out = t > 1.95 && t < 3.55 ? Math.sin((Math.PI * (t - 1.95)) / 1.6) : 0;
      clip.data[i] = swell * rattle * (nose[0](air, 480) * 1.6 + nose[1](air, 1150) * 0.7 + nose[2](air, 230) * 1.5) + out * out * (lips(air, 760 - 130 * (t - 2)) * 0.75 + air * 0.02);
    }
    return clip.finish(0.55, 1.6);
  },

  /** Wind between the houses, and crickets. */
  night: () => {
    const clip = new Clip(15, 61);
    const wind = filter('band', 0.8);
    for (let i = 0; i < clip.data.length; i++) {
      const t = i / RATE;
      const gust = 0.5 + 0.3 * Math.sin(t * 0.84) + 0.2 * Math.sin(t * 2.1 + 1);
      clip.data[i] = wind(clip.random() * 2 - 1, 170 + 240 * gust) * gust * 1.4;
    }
    for (const [from, pitch, every] of [[0.4, 4300, 1.35], [0.9, 3850, 1.9]] as const) {
      for (let at = from; at < clip.seconds - 0.3; at += every * clip.between(0.85, 1.2)) {
        for (let k = 0; k < 4; k++) clip.tone({ at: at + k * 0.045, freq: pitch, volume: 0.07, attack: 0.008, decay: 0.012 });
      }
    }
    return clip.loop(1.5, 0.5);
  },

  music: bazaar,
};
