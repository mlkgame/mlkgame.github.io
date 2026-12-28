import { Clip } from '../../engine/synth';

/** Half a beat, in seconds: an easy walk. */
const STEP = 0.31;
const BAR = 8 * STEP;
/** The tune starts here, where the flute and the strings already play together; the bars before it come last. */
const FIRST = 16;

/**
 * Eight steps to a bar; "-" lets the last note ring, "." is a rest. The outer parts use the five notes without half steps that every other sound
 * of the game uses; the second part leans on C# and G, the half steps that make a koto sound like a garden at dusk.
 */
const KOTO = [
  'A4 - B4 - D5 - B4 A4', 'F#4 - - E4 F#4 - - -', 'A4 - B4 - D5 E5 D5 B4', 'A4 - - - - - - -',
  'D5 - E5 - F#5 - E5 D5', 'B4 - - A4 B4 - - -', 'A4 - F#4 - E4 F#4 E4 -', 'D4 - - - - - - -',
  'F#5 - - G5 F#5 - D5 -', 'C#5 - - D5 B4 - - -', 'F#4 - G4 - B4 - C#5 -', 'B4 - - - - - - -',
  'D5 - C#5 - B4 - G4 -', 'F#4 - - G4 F#4 - - -', 'E4 - F#4 - A4 - B4 -', 'A4 - - - - - - -',
  '- - - - A5 - F#5 -', '- - - - - - B4 D5', '- - - - A5 - B5 -', '- - E5 - D5 - B4 -',
  '- - - - F#5 - A5 -', '- - - - - - D5 B4', '- - A4 - - - F#4 -', '- - D5 - A4 - - -',
  'B4 - D5 - F#5 - E5 -', 'D5 - - B4 A4 - - -', 'B4 - A4 - F#4 - E4 -', 'F#4 - - - - - - -',
  'A4 - B4 - D5 - E5 -', 'F#5 - - E5 D5 - - -', 'B4 - A4 - F#4 - A4 -', 'D4 - - - - - - -',
];

/** The low strings, one chord a bar, spread over it. */
const BASS = [
  'D3 A3 D4', 'B2 F#3 D4', 'D3 A3 E4', 'A2 E3 B3', 'D3 A3 D4', 'B2 F#3 D4', 'A2 E3 A3', 'D3 A3 E4',
  'B2 F#3 C#4', 'F#2 C#3 F#3', 'G2 D3 B3', 'B2 F#3 D4', 'G2 D3 B3', 'F#2 C#3 F#3', 'E3 B3 E4', 'A2 E3 B3',
  'D3 A3 D4', 'B2 F#3 D4', 'D3 A3 E4', 'A2 E3 B3', 'D3 A3 D4', 'B2 F#3 D4', 'A2 E3 A3', 'D3 A3 E4',
  'G2 D3 B3', 'D3 A3 D4', 'E3 B3 E4', 'A2 E3 B3', 'D3 A3 D4', 'B2 F#3 D4', 'A2 E3 A3', 'D3 A3 D4',
];

/** The flute answers the strings in the first half, then takes the tune over: bar, step, note, length in steps. */
const FLUTE: [bar: number, step: number, note: string, steps: number][] = [
  [3, 4, 'E5', 1.5], [3, 6, 'F#5', 2], [4, 0, 'A5', 3],
  [7, 4, 'A4', 1.5], [7, 6, 'B4', 1.5],
  [11, 2, 'D5', 2], [11, 4, 'C#5', 1], [11, 5, 'B4', 3],
  [15, 4, 'B4', 2], [15, 6, 'D5', 2],
  [16, 0, 'A4', 2], [16, 2, 'B4', 2], [16, 4, 'D5', 2.6], [16, 7, 'B4', 1], [17, 0, 'A4', 6],
  [18, 0, 'A4', 2], [18, 2, 'B4', 2], [18, 4, 'D5', 1], [18, 5, 'E5', 1], [18, 6, 'F#5', 2], [19, 0, 'E5', 6],
  [20, 0, 'F#5', 3], [20, 3, 'E5', 1], [20, 4, 'D5', 2], [20, 6, 'B4', 2], [21, 0, 'D5', 6],
  [22, 0, 'B4', 2], [22, 2, 'A4', 2], [22, 4, 'F#4', 1.5], [22, 6, 'E4', 1.5], [23, 0, 'D4', 6],
  [27, 2, 'A4', 2], [27, 4, 'B4', 1], [27, 5, 'D5', 3],
  [31, 2, 'F#5', 1], [31, 3, 'E5', 1], [31, 4, 'D5', 3.4],
];

/** Notes that a finger pulls up from the string below, and the bars where a falling run ends a line. */
const PULLED = new Set(['0:4', '4:4', '8:0', '12:0', '24:4', '29:0']);
const RUNS = [7, 23];
const FALL = ['A5', 'F#5', 'E5', 'D5', 'B4', 'A4', 'F#4'];

const SEMITONES: Record<string, number> = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };

export function pitch(note: string) {
  const [, letter, sharp, octave] = /^([A-G])(#?)(\d)$/.exec(note)!;
  return 440 * 2 ** ((SEMITONES[letter!]! + (sharp ? 1 : 0)) / 12 + Number(octave) - 4);
}

/** More than a minute of a quiet garden: two kotos, a bamboo flute, a bowl bell and the bamboo pipe that tips over into the pond. */
export function garden() {
  const seconds = KOTO.length * BAR;
  const clip = new Clip(seconds + 6, 61);
  // Nobody plays like a clock; and nothing may start before the clip does.
  const human = () => 0.02 + clip.between(-0.012, 0.012);
  const koto = (at: number, freq: number, volume: number, decay: number) =>
    clip.pluck({ at, freq, volume, decay }).pluck({ at: at + 0.004, freq: freq * 2.004, volume: volume * 0.22, decay: decay * 0.5 });

  const start = (bar: number) => ((bar - FIRST + KOTO.length) % KOTO.length) * BAR;

  KOTO.forEach((line, bar) => {
    line.split(' ').forEach((note, step) => {
      if (note === '-' || note === '.') return;
      const at = start(bar) + step * STEP + human();
      const freq = pitch(note);
      const volume = (step % 4 ? 0.42 : 0.55) * clip.between(0.88, 1.08);
      if (PULLED.has(`${bar}:${step}`)) koto(at - 0.015, freq * 2 ** (-2 / 12), volume * 0.6, 0.07);
      koto(at + (PULLED.has(`${bar}:${step}`) ? 0.075 : 0), freq, volume, freq > 600 ? 0.6 : 0.8);
    });
  });
  for (const bar of RUNS) FALL.forEach((note, i) => koto(start(bar) + 4.5 * STEP + i * 0.085, pitch(note) * (bar === 23 ? 2 : 1), 0.2 + i * 0.015, 0.5));

  BASS.forEach((line, bar) => {
    const [low, middle, high] = line.split(' ');
    [low!, middle!, high!, middle!].forEach((note, i) => {
      clip.pluck({ at: start(bar) + i * 2 * STEP + human(), freq: pitch(note), volume: [0.5, 0.28, 0.3, 0.24][i]!, decay: 0.85 });
    });
  });

  for (const [bar, step, note, steps] of FLUTE) {
    const at = start(bar) + step * STEP + human();
    clip.blow({ at, freq: pitch(note), length: steps * STEP * 0.94, volume: 0.12 });
    // A koto carries the tune along with it.
    if (bar >= FIRST && bar < FIRST + 8) koto(at, pitch(note), 0.42, 0.7);
  }
  for (const bar of [0, 8, 16, 24]) {
    clip.strike({ at: start(bar) + 0.02, modes: [1174.7, 1179, 3230], volume: 0.07, attack: 0.004, decay: 1.4 });
  }
  for (const bar of [3, 11, 19, 27]) {
    clip.strike({ at: start(bar) + 2 * STEP, modes: [392, 655, 1040], volume: 0.3, decay: 0.05 });
  }
  return clip.fold(seconds, 0.6).half();
}
