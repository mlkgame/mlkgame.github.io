import { describe, expect, it } from 'vitest';
import { pitchOf, SOUNDS, TOP_NOTE } from '../src/games/sumo/sounds';
import { SPEECH } from '../src/games/sumo/speech';
import { pitch } from '../src/games/sumo/music';

describe.each(Object.entries(SOUNDS))('sound %s', (name, draw) => {
  const { data } = draw();

  it('is loud enough, never clips and has no broken samples', () => {
    const peak = data.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    expect(data.every(Number.isFinite)).toBe(true);
    expect(peak).toBeGreaterThan(0.2);
    expect(peak).toBeLessThanOrEqual(0.95);
  });

  it('ends without a click', () => {
    // The ambience goes round instead: its end has to meet its start.
    const jump = ['yard', 'storm', 'music'].includes(name) ? Math.abs(data.at(-1)! - data[0]!) : Math.abs(data.at(-1)!);
    expect(jump).toBeLessThan(0.05);
  });
});

it('raises the note with every floor until the top one', () => {
  for (let step = 2; step <= TOP_NOTE + 1; step++) expect(pitchOf(step)).toBeGreaterThan(pitchOf(step - 1));
  expect(pitchOf(24)).toBe(pitchOf(TOP_NOTE + 1));
});

it('reads the notes of the music', () => {
  expect(pitch('A4')).toBe(440);
  expect(pitch('F#5')).toBeCloseTo(739.99, 1);
  expect(pitch('C#4')).toBeCloseTo(277.18, 1);
});

describe('what the wrestler says', () => {
  it('has something for every mood, and syllables that follow one another', () => {
    for (const mood of ['grumble', 'ask', 'boast', 'wonder']) expect(SPEECH.filter((p) => p.mood === mood).length).toBeGreaterThan(1);
    for (const { syllables, seconds } of SPEECH) {
      syllables.forEach((s, i) => expect(s.at + s.length).toBeLessThanOrEqual((syllables[i + 1]?.at ?? seconds) + 1e-9));
    }
  });
});
