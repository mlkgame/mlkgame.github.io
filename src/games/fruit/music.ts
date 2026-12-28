import { Clip, pitch } from '../../engine/synth';

/** Half a beat, in seconds: a slow walk between the stalls. */
const STEP = 0.29;
const BAR = 8 * STEP;

/**
 * Eight steps to a bar; "-" lets the last note ring. The scale is Hijaz on D: D, E flat, F sharp, G, A, B flat, C.
 * The wide step between its second and third notes is what makes a tune sound of the East.
 */
const OUD = [
  'D4 - D#4 F#4 G4 - F#4 D#4', 'F#4 - D#4 - D4 - - -', 'D4 - F#4 G4 A4 - G4 F#4', 'G4 - F#4 D#4 D4 - - -',
  'A4 - A#4 A4 G4 - F#4 G4', 'A4 - G4 F#4 D#4 - - -', 'F#4 G4 A4 G4 F#4 - D#4 -', 'D4 - - - - - - -',
  'D5 - C5 A#4 A4 - A#4 C5', 'A#4 - A4 - G4 - - -', 'A4 - A#4 A4 G4 F#4 G4 A4', 'F#4 - - D#4 D4 - - -',
  'G4 - A4 A#4 C5 - A#4 A4', 'A#4 A4 G4 F#4 G4 - - -', 'F#4 - G4 F#4 D#4 F#4 D#4 -', 'D4 - - - - - - -',
  '- - - - D5 - C5 A#4', '- - - - A4 - G4 F#4', '- - - - A4 A#4 A4 G4', '- - - - F#4 D#4 D4 -',
  'D4 - D#4 F#4 G4 - A4 -', 'A#4 - A4 G4 F#4 - - -', 'G4 F#4 D#4 - F#4 D#4 D4 -', 'D4 - - - - - - -',
];

/** The low strings: the home note under everything, now and then its neighbours. */
const BASS = [
  'D3 A3', 'D3 F#3', 'D3 A3', 'D3 A3', 'D3 A3', 'C3 D#3', 'D3 F#3', 'D3 A3', 'G2 D3', 'G2 D3', 'D3 A3', 'D3 A3',
  'G2 D3', 'G2 A#2', 'C3 D#3', 'D3 A3', 'G2 D3', 'D3 F#3', 'C3 G3', 'D3 A3', 'D3 A3', 'G2 D3', 'C3 D#3', 'D3 A3',
];

/** A reed flute from the roofs: bar, step, note, length in steps. */
const NEY: [bar: number, step: number, note: string, steps: number][] = [
  [7, 2, 'A4', 2], [7, 4, 'A#4', 1], [7, 5, 'A4', 3],
  [11, 4, 'F#4', 1], [11, 5, 'G4', 3],
  [15, 2, 'D5', 2], [15, 4, 'D#5', 1], [15, 5, 'D5', 3],
  [16, 0, 'F#5', 3], [16, 3, 'D#5', 1], [17, 0, 'D5', 4], [18, 0, 'C5', 3], [18, 3, 'A#4', 1], [19, 0, 'A4', 4],
  [23, 1, 'D5', 1], [23, 2, 'C5', 1], [23, 3, 'A#4', 1], [23, 4, 'A4', 3.6],
];

/** Under a minute of a sleepy night market: an oud, a reed flute and a hand drum that somebody plays with two fingers. */
export function bazaar() {
  const seconds = OUD.length * BAR;
  const clip = new Clip(seconds + 5, 71);
  const human = () => 0.02 + clip.between(-0.012, 0.012);
  // Strings of an oud come in pairs that never quite agree.
  const oud = (at: number, freq: number, volume: number, decay: number) =>
    clip.pluck({ at, freq, volume, decay }).pluck({ at: at + 0.006, freq: freq * 1.004, volume: volume * 0.7, decay: decay * 0.8 });

  OUD.forEach((line, bar) =>
    line.split(' ').forEach((note, step, all) => {
      if (note === '-') return;
      const at = bar * BAR + step * STEP + human();
      const freq = pitch(note);
      oud(at, freq, (step % 4 ? 0.38 : 0.5) * clip.between(0.88, 1.08), 0.42);
      // Long notes are plucked again and again, softer each time.
      if (all[step + 1] === '-' && all[step + 2] === '-' && step < 5) for (let i = 1; i < 5; i++) oud(at + i * STEP * 0.5, freq, 0.2 - i * 0.03, 0.25);
    }),
  );
  BASS.forEach((line, bar) =>
    line.split(' ').forEach((note, i) => clip.pluck({ at: bar * BAR + i * 4 * STEP + human(), freq: pitch(note), volume: 0.5 - i * 0.15, decay: 0.8 })),
  );
  for (const [bar, step, note, steps] of NEY) clip.blow({ at: bar * BAR + step * STEP + human(), freq: pitch(note), length: steps * STEP * 0.94, volume: 0.085 });
  for (let bar = 0; bar < OUD.length; bar++) {
    for (const step of [0, 4]) clip.tone({ at: bar * BAR + step * STEP + human(), freq: 150, to: 88, slide: 0.03, volume: step ? 0.3 : 0.42, attack: 0.003, decay: 0.1 });
    for (const step of [1, 3, 6]) clip.noise({ at: bar * BAR + step * STEP + human(), pass: 'band', freq: 1500, q: 1.4, volume: clip.between(0.12, 0.2), decay: 0.025 });
  }
  return clip.fold(seconds, 0.6).half();
}
