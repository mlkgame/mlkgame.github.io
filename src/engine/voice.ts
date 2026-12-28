import { type Clip, dice, filter, RATE } from './synth';

/**
 * A voice that talks without saying anything. It knows the vowels and four ways to start a syllable, all of them blurred,
 * and throws them together by chance: the rhythm and the melody are those of speech, but there are no words to make out.
 */

/** The three resonances of the mouth for every vowel, in hertz, and how wide the lips open. */
const VOWELS = {
  a: { peaks: [720, 1190, 2450], open: 1 },
  o: { peaks: [470, 860, 2350], open: 0.6 },
  e: { peaks: [480, 1720, 2400], open: 0.5 },
  i: { peaks: [310, 2020, 2750], open: 0.15 },
  u: { peaks: [340, 1230, 2250], open: 0 },
  /** The hum that ends a phrase. */
  n: { peaks: [270, 1050, 2200], open: -0.7 },
} as const;
const COMMON: Vowel[] = ['a', 'a', 'a', 'o', 'o', 'o', 'u', 'u', 'i', 'e'];
const ONSETS: Onset[] = ['stop', 'stop', 'hum', 'hum', 'tap', 'tap', 'hiss', 'none'];
/** Any vowel is pulled this far to the middle of the mouth: he mumbles. */
const BLUR = 0.28;
const MIDDLE = [500, 1350, 2400] as const;

type Vowel = keyof typeof VOWELS;
type Onset = 'stop' | 'hum' | 'tap' | 'hiss' | 'none';

export type Mood = 'grumble' | 'ask' | 'boast' | 'wonder' | 'groan' | 'laugh';

export interface Syllable {
  at: number;
  length: number;
  /** For the face: -1 is shut lips, 1 is a wide open mouth. */
  open: number;
  onset: Onset;
  vowel: Vowel;
  /** Times the usual height of the voice, at the start and at the end. */
  pitch: [from: number, to: number];
}

export interface Phrase {
  mood: Mood;
  seconds: number;
  syllables: Syllable[];
}

/** How each mood goes: the number of syllables, their length, the height of the voice and what the last syllable does. */
const MANNERS: Record<'grumble' | 'ask' | 'boast' | 'wonder', { count: [number, number]; beat: number; pitch: number; end: number; hum: number }> = {
  grumble: { count: [6, 9], beat: 0.118, pitch: 0.88, end: 0.72, hum: 0.6 },
  ask: { count: [4, 6], beat: 0.132, pitch: 1.08, end: 1.75, hum: 0 },
  boast: { count: [5, 7], beat: 0.142, pitch: 1.18, end: 0.8, hum: 0.25 },
  wonder: { count: [2, 3], beat: 0.17, pitch: 1.3, end: 1.05, hum: 0 },
};

/** The same seed always gives the same phrase, so the voice and the lips are drawn apart and still agree. */
export function babble(mood: keyof typeof MANNERS, seed: number): Phrase {
  const random = dice(seed);
  const pick = <T>(all: readonly T[]) => all[Math.floor(random() * all.length)]!;
  const { count: [least, most], beat, pitch, end, hum } = MANNERS[mood];
  const count = least + Math.floor(random() * (most - least + 1));
  // Like Japanese, it starts low, goes up at once and drops somewhere on the way.
  const drop = 2 + Math.floor(random() * (count - 2));
  const syllables: Syllable[] = [];
  let at = 0.03;
  let before: Vowel | undefined;
  for (let i = 0; i < count; i++) {
    const last = i === count - 1;
    const vowel = pick(COMMON.filter((v) => v !== before));
    before = vowel;
    // Now and then he catches his breath in the middle.
    if (i > 1 && !last && random() < 0.16) at += beat * 0.8;
    const height = pitch * (i === 0 ? 0.9 : i < drop ? 1.14 : 0.94) * (1 - 0.02 * i);
    const length = beat * (last ? (mood === 'wonder' ? 3.4 : 2.2) : 0.9 + 0.25 * random());
    syllables.push({ at, length, vowel, open: VOWELS[vowel].open, onset: i ? pick(ONSETS) : 'hum', pitch: [height, last ? pitch * end : height * 0.97] });
    at += length;
  }
  if (random() < hum) {
    syllables.push({ at, length: 0.2, vowel: 'n', open: VOWELS.n.open, onset: 'none', pitch: [pitch * end, pitch * end * 0.9] });
    at += 0.2;
  }
  return { mood, seconds: at, syllables };
}

/** Says a phrase in a deep, hoarse voice; `height` is its usual pitch in hertz. */
export function speak(clip: Clip, phrase: Phrase, height: number) {
  const formants = [filter('band', 6), filter('band', 9), filter('band', 10)];
  const throat = filter('low', 0.7);
  const hiss = filter('band', 1.6);
  const { syllables } = phrase;
  const glide = (ms: number) => 1 - Math.exp(-1000 / (ms * RATE));
  const [quick, slow] = [glide(7), glide(20)];
  const peaks: number[] = [...MIDDLE];
  let [voice, noise, tone, phase, pulse, i] = [0, 0, height, 0, 0, 0];
  for (let n = 0; n < clip.data.length; n++) {
    const t = n / RATE;
    while (i < syllables.length - 1 && t >= syllables[i + 1]!.at) i++;
    const { at, length, onset, vowel, pitch } = syllables[i]!;
    const since = t - at;
    const over = since > length || since < 0;
    let loud = over ? 0 : vowel === 'n' ? 0.45 : 1;
    let air = 0;
    let shape: readonly number[] = VOWELS[vowel].peaks;
    if (!over) {
      if (onset === 'stop' && since < 0.05) [loud, air] = [0.06, since > 0.036 ? 0.5 : 0];
      else if (onset === 'hiss' && since < 0.06) [loud, air] = [0, 0.4];
      else if (onset === 'tap' && since < 0.024) loud = 0.25;
      else if (onset === 'hum' && since < 0.055) [loud, shape] = [0.4, VOWELS.n.peaks];
      // The voice sinks a little towards the end of every syllable.
      loud *= 1 - 0.3 * Math.min(1, since / length);
    }
    voice += (loud - voice) * quick;
    noise += (air - noise) * quick;
    shape.forEach((f, k) => (peaks[k]! += (f + (MIDDLE[k]! - f) * BLUR - peaks[k]!) * slow));
    const way = Math.min(1, Math.max(0, since / length));
    tone += (height * (pitch[0] + (pitch[1] - pitch[0]) * way ** 1.5) - tone) * slow;
    phase += (tone * (1 + 0.012 * Math.sin(t * 33) + 0.02 * (clip.random() - 0.5))) / RATE;
    if (phase >= 1) {
      phase -= 1;
      pulse++;
    }
    // The folds open slowly and snap shut; every other time weaker, which is what a hoarse voice does.
    const folds = (phase < 0.6 ? Math.sin((Math.PI * phase) / 1.2) ** 2 : Math.max(0, 1 - (phase - 0.6) / 0.1)) - 0.33;
    const breath = clip.random() * 2 - 1;
    const source = voice * (folds * (pulse % 2 ? 0.72 : 1) + 0.05 * breath);
    const mouth = formants[0]!(source, peaks[0]!) * 1.5 + formants[1]!(source, peaks[1]!) * 1.6 + formants[2]!(source, peaks[2]!) * 1.1;
    clip.data[n]! += mouth + 0.35 * throat(source, 260) + 0.25 * noise * hiss(breath, 2600);
  }
  return clip;
}
