import { babble, type Phrase } from '../../engine/voice';

/** Everything the wrestler can say. The worker draws the voice from it, and his lips follow it. */
export const SPEECH: Phrase[] = [
  babble('grumble', 11),
  babble('grumble', 27),
  babble('grumble', 64),
  babble('ask', 5),
  babble('ask', 38),
  babble('boast', 9),
  babble('boast', 52),
  babble('boast', 71),
  babble('wonder', 14),
  babble('wonder', 33),
];

const one = (mood: Phrase['mood'], length: number, from: number, to: number): Phrase => ({
  mood,
  seconds: length + 0.02,
  syllables: [{ at: 0.02, length, open: 1, onset: 'none', vowel: 'o', pitch: [from, to] }],
});

/** A house has landed on his hands. */
export const GROAN = one('groan', 0.34, 1.35, 0.8);

/** He holds his laughter for so many seconds. */
export const LAUGH_AT = 0.62;

/** Five deep chuckles, in time with his belly in `laugh()`. */
export const CHUCKLE = { count: 5, every: 0.24 };
export const LAUGH: Phrase = {
  mood: 'laugh',
  seconds: CHUCKLE.count * CHUCKLE.every,
  syllables: Array.from({ length: CHUCKLE.count }, (_, i) => ({
    at: i * CHUCKLE.every + 0.01, length: 0.15, open: 1, onset: 'hiss' as const, vowel: 'o' as const, pitch: [1.35 - i * 0.07, 1.1 - i * 0.07] as [number, number],
  })),
};
