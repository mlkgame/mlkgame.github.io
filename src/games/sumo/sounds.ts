import { Clip, filter, RATE } from '../../engine/synth';
import { type Phrase, speak } from '../../engine/voice';
import { garden } from './music';
import { GROAN, LAUGH, SPEECH } from './speech';

/** A big drum: the skin's pitch drops right after the hit. Small speakers only play its upper tones, so those are strong. */
const drum = (clip: Clip, at: number, volume: number, low = 72) =>
  clip
    .tone({ at, freq: low * 2.5, to: low, slide: 0.028, volume, decay: 0.3 })
    .tone({ at, freq: low * 3.4, to: low * 1.59, slide: 0.02, volume: volume * 0.6, decay: 0.16 })
    .tone({ at, freq: low * 4, to: low * 2.9, slide: 0.02, volume: volume * 0.5, decay: 0.12 })
    .noise({ at, pass: 'low', freq: 2200, volume: volume * 0.7, decay: 0.018 });

const wood = (clip: Clip, at: number, volume: number, size = 1) =>
  clip
    .strike({ at, modes: [410, 690, 1130, 1720].map((f) => f / size), volume: volume * 0.5, decay: 0.045 * size })
    .noise({ at, pass: 'band', freq: 1900 / size, q: 0.9, volume, decay: 0.022 * size });

const tile = (clip: Clip, at: number, volume: number) => {
  const pitch = clip.between(1500, 3400);
  return clip.strike({ at, modes: [pitch, pitch * 1.47, pitch * 2.09], volume, decay: clip.between(0.012, 0.035) });
};

/** D major without its half steps: every note goes with every other. */
const SCALE = [0, 2, 4, 7, 9];
export const TOP_NOTE = 12;
const D4 = 293.66;

/** How many times faster the `note` clip plays for floor `step`: one note up per floor, until it would get shrill. */
export function pitchOf(step: number) {
  const i = Math.min(TOP_NOTE, step - 1);
  return 2 ** (Math.floor(i / 5) + SCALE[i % 5]! / 12);
}

/** A man of his size speaks low. */
const VOICE = 104;
const say = (phrase: Phrase, seed: number) => speak(new Clip(phrase.seconds + 0.12, seed), phrase, VOICE).finish(0.6, 1.6);

export type SoundName = `talk${number}` | 'groan' | 'laugh' | 'music' | 'click' | 'release' | 'land' | 'note' | 'crash' | 'win' | 'pop' | 'stomp' | 'crane' | 'golden' | 'bonus' | 'teeter' | 'phew' | 'yard' | 'storm';

export const SOUNDS: Record<SoundName, () => Clip> = {
  /** Two sticks of hard wood, for the small buttons. */
  click: () => new Clip(0.12, 3).strike({ modes: [1180, 1960, 3100], volume: 0.7, decay: 0.014 }).noise({ pass: 'band', freq: 2600, volume: 0.4, decay: 0.004 }).finish(0.5),

  /** The hook opens and the house rushes down. */
  release: () =>
    new Clip(0.6, 5)
      .strike({ modes: [1240, 2130, 3370, 4710], volume: 0.35, decay: 0.045 })
      .noise({ pass: 'band', freq: 2400, volume: 0.5, decay: 0.01 })
      .noise({ at: 0.03, pass: 'band', freq: 1300, to: 320, slide: 0.2, q: 1.1, volume: 1.5, attack: 0.22, decay: 0.06 })
      .finish(0.5),

  /** A house on a house: a drum, beams and roof tiles. */
  land: () => {
    const clip = new Clip(1.3, 7);
    drum(clip, 0, 1);
    wood(clip, 0.004, 1.1, 1.5);
    wood(clip, 0.045, 0.55, 1.1);
    clip.noise({ pass: 'low', freq: 900, to: 260, slide: 0.12, volume: 0.6, decay: 0.12 });
    for (let i = 0; i < 12; i++) tile(clip, 0.03 + clip.between(0, 0.32) ** 1.2, clip.between(0.04, 0.13));
    return clip.finish(0.85, 1.8);
  },

  /** One koto string; the scene plays it higher with every floor. */
  note: () => new Clip(2.2, 11).pluck({ freq: D4, volume: 1, decay: 0.55 }).pluck({ at: 0.012, freq: D4 * 2.003, volume: 0.25, decay: 0.3 }).finish(0.5, 1),

  /** The tower goes: cracks, falling beams, breaking tiles and a long rumble. */
  crash: () => {
    const clip = new Clip(3, 13);
    drum(clip, 0, 1.1, 58);
    clip
      .noise({ pass: 'low', freq: 3200, to: 420, slide: 0.3, volume: 0.9, decay: 0.3 })
      .noise({ pass: 'low', freq: 150, q: 0.9, volume: 3, attack: 0.08, decay: 0.75 });
    for (let i = 0; i < 26; i++) {
      const at = clip.between(0, 1.15) ** 1.4;
      wood(clip, at, clip.between(0.2, 0.6) * (1 - at * 0.5), clip.between(0.8, 2.2));
    }
    for (let i = 0; i < 60; i++) {
      const at = 0.06 + clip.between(0, 1.35) ** 1.3;
      tile(clip, at, clip.between(0.04, 0.16) * (1 - at * 0.45));
    }
    for (const [at, volume] of [[0.42, 0.6], [0.8, 0.75], [1.12, 0.5]] as const) drum(clip, at, volume, 62);
    return clip.finish(0.9, 1.9);
  },

  /** The prize: a run up the koto, a chord, drums and a temple bell. */
  win: () => {
    const clip = new Clip(3.6, 17);
    [0, 4, 7, 9, 12, 16, 19].forEach((n, i) => clip.pluck({ at: i * 0.075, freq: D4 * 2 ** (n / 12), volume: 0.5 + i * 0.05, decay: 0.5 }));
    for (const n of [0, 7, 12, 16, 24]) clip.pluck({ at: 0.62 + n * 0.0012, freq: D4 * 2 ** (n / 12), volume: 0.55, decay: 0.75 });
    drum(clip, 0, 0.5);
    drum(clip, 0.46, 0.35, 88);
    drum(clip, 0.62, 0.8);
    clip.strike({ at: 0.62, modes: [587.3, 1181, 1762, 2466, 3230], volume: 0.3, decay: 0.95 });
    for (let i = 0; i < 26; i++) {
      const at = 0.66 + clip.between(0, 1.1);
      clip.tone({ at, freq: 2349 * 2 ** (SCALE[Math.floor(clip.random() * 5)]! / 12), volume: 0.08 * (1.8 - at), decay: 0.07 });
    }
    return clip.finish(0.75);
  },

  /** A house turns into sparks. */
  pop: () =>
    new Clip(0.4, 19)
      .tone({ freq: 330, to: 880, slide: 0.05, volume: 0.6, attack: 0.004, decay: 0.06 })
      .noise({ pass: 'band', freq: 3000, to: 6000, slide: 0.1, volume: 0.35, attack: 0.01, decay: 0.07 })
      .finish(0.4),

  /** The wrestler's foot on the podium. */
  stomp: () => drum(new Clip(0.9, 23), 0, 1, 64).noise({ pass: 'low', freq: 500, volume: 0.7, decay: 0.07 }).finish(0.6),

  /** The crane comes back with the next house on its chain. */
  crane: () => {
    const clip = new Clip(0.8, 29);
    for (const at of [0, 0.09, 0.17, 0.31, 0.5]) {
      const pitch = clip.between(1700, 2300);
      clip.strike({ at, modes: [pitch, pitch * 1.52, pitch * 2.31], volume: clip.between(0.2, 0.5), decay: 0.035 });
    }
    return clip.finish(0.35);
  },

  /** A golden house has come up on the crane: a shimmer of small bells. */
  golden: () => {
    const clip = new Clip(2, 37);
    [12, 16, 19, 24, 28, 31, 36].forEach((n, i) => clip.strike({ at: i * 0.07, modes: [1, 2.76, 5.4].map((m) => D4 * 2 ** (n / 12) * m), volume: 0.3 + i * 0.03, decay: 0.32 }));
    return clip.finish(0.45, 1);
  },

  /** It has landed: a gong, drums and a fanfare that climbs twice. */
  bonus: () => {
    const clip = new Clip(3.4, 43);
    drum(clip, 0, 0.9);
    clip.strike({ modes: [146.8, 221, 311, 437, 622, 941], volume: 0.5, attack: 0.02, decay: 0.9 });
    for (const [start, up] of [[0.06, 0], [0.5, 12]] as const) {
      [0, 4, 7, 12, 16].forEach((n, i) => {
        const freq = D4 * 2 ** ((n + up) / 12);
        clip.pluck({ at: start + i * 0.07, freq, volume: 0.6, decay: 0.6 });
        clip.strike({ at: start + i * 0.07, modes: [freq * 2, freq * 5.52], volume: 0.16, decay: 0.28 });
      });
    }
    drum(clip, 0.44, 0.5, 88);
    drum(clip, 0.86, 0.8);
    for (let i = 0; i < 46; i++) {
      const at = 0.85 + clip.between(0, 1.3);
      clip.tone({ at, freq: 2349 * 2 ** ((SCALE[Math.floor(clip.random() * 5)]! + (i % 2) * 12) / 12), volume: 0.1 * (2.3 - at), decay: 0.08 });
    }
    return clip.finish(0.85);
  },

  /** A house hangs over the edge: a knock, timber that creaks longer and longer, and a heartbeat. */
  teeter: () => {
    const clip = new Clip(2.4, 53);
    wood(clip, 0, 1.2, 1.6);
    drum(clip, 0, 0.7);
    for (const [start, length, pitch] of [[0.12, 0.3, 1], [0.55, 0.22, 0.82], [0.88, 0.85, 1.12]] as const) {
      // Wood that slips and catches, faster and faster.
      for (let t = 0; t < length; t += 1 / (26 + 34 * (t / length))) {
        const up = pitch * (1 + 0.35 * (t / length));
        clip.strike({ at: start + t + clip.between(0, 0.004), modes: [430, 910, 1480, 2260].map((f) => f * up), volume: 0.34 * Math.sin((Math.PI * (t + 0.02)) / (length + 0.04)), decay: 0.014 });
      }
    }
    for (const [at, volume] of [[0.5, 0.35], [0.9, 0.45], [1.25, 0.55], [1.55, 0.65]] as const) drum(clip, at, volume, 52);
    return clip.finish(0.65);
  },

  /** It holds: a long breath out and three calm strings. */
  phew: () => {
    const clip = new Clip(1.9, 59);
    clip
      .noise({ pass: 'band', freq: 1900, to: 620, slide: 0.3, q: 1.3, volume: 1.5, attack: 0.09, decay: 0.24 })
      .noise({ pass: 'band', freq: 3600, to: 1500, slide: 0.3, q: 1, volume: 0.5, attack: 0.07, decay: 0.18 });
    [7, 12, 16].forEach((n, i) => clip.pluck({ at: 0.42 + i * 0.11, freq: D4 * 2 ** (n / 12), volume: 0.6, decay: 0.5 }));
    return clip.finish(0.6);
  },

  groan: () => say(GROAN, 83),
  laugh: () => say(LAUGH, 89),
  ...Object.fromEntries(SPEECH.map((phrase, i) => [`talk${i}`, () => say(phrase, 101 + i)])),

  /** The yard at dusk: wind over the walls and the fires in their bowls. */
  yard: () => {
    const clip = new Clip(17, 31);
    const wind = filter('band', 0.8);
    const whistle = filter('band', 5);
    const fire = filter('low', 0.7);
    const { data } = clip;
    for (let i = 0; i < data.length; i++) {
      const t = i / RATE;
      const gust = 0.55 + 0.3 * Math.sin(t * 0.79) + 0.15 * Math.sin(t * 1.97 + 1);
      const air = clip.random() * 2 - 1;
      data[i] = wind(air, 190 + 260 * gust) * gust + whistle(air, 520 + 230 * gust) * 0.35 * gust ** 2 + fire(clip.random() * 2 - 1, 130) * 0.8 * (0.8 + 0.2 * Math.sin(t * 5.3));
    }
    for (let at = 0; at < clip.seconds - 0.1; at += clip.between(0.03, 0.42)) {
      clip.noise({ at, pass: 'band', freq: clip.between(1200, 4200), q: 1.5, volume: 3 * clip.random() ** 3 + 0.15, decay: clip.between(0.002, 0.009) });
    }
    return clip.loop(1.5, 0.5);
  },

  /** The blizzard: wind that howls and whistles around the tower. */
  storm: () => {
    const clip = new Clip(13.5, 47);
    const roar = filter('low', 0.8);
    const howl = filter('band', 9);
    const whistle = filter('band', 14);
    const { data } = clip;
    for (let i = 0; i < data.length; i++) {
      const t = i / RATE;
      const gust = 0.6 + 0.25 * Math.sin(t * 1.05) + 0.15 * Math.sin(t * 2.6 + 2);
      const air = clip.random() * 2 - 1;
      data[i] = roar(air, 220 + 520 * gust) * gust + howl(air, 330 + 210 * gust) * 1.5 * gust + whistle(air, 830 + 420 * gust + 40 * Math.sin(t * 7)) * 0.9 * gust ** 3;
    }
    return clip.loop(1.5, 0.6);
  },

  music: garden,
};
