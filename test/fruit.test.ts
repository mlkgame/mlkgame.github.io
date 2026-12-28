/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { ladder, RTP } from '../src/engine/math';
import { CrashRound } from '../src/engine/round';
import { BONUS, BONUS_FRUITS, DIFFICULTIES, FRUITS, pickFruit, SCENE } from '../src/games/fruit/config';
import { BREATH, pitchOf, SOUNDS } from '../src/games/fruit/sounds';

const files = Object.keys(import.meta.glob('../art/fruit*/*.png')).map((f) => f.split('/').at(-1)!.replace(/(\{.*)?\.png$/, ''));

describe.each(DIFFICULTIES)('Fruit Heist, $label', (difficulty) => {
  const steps = ladder(difficulty, BONUS);

  it('has a rising ladder that starts above x1 and never returns more than the RTP', () => {
    expect(steps).toHaveLength(difficulty.steps);
    expect(steps[0]).toBeGreaterThan(1);
    steps.forEach((m, i) => {
      if (i) expect(m).toBeGreaterThan(steps[i - 1]!);
      const back = m * difficulty.land ** (i + 1) * (1 + BONUS.chance * (BONUS.times - 1)) ** i;
      expect(back).toBeLessThanOrEqual(RTP + 1e-9);
      expect(back).toBeGreaterThan(RTP - 0.01);
    });
  });
});

describe('a round of Fruit Heist', () => {
  /** Plays to the third fruit and takes the money. */
  const play = (random: () => number) => {
    const round = new CrashRound(100_000_000_000, 1000, DIFFICULTIES[1]!, random, BONUS);
    let paid = 0;
    let golden = 0;
    const rounds = 150_000;
    for (let i = 0; i < rounds; i++) {
      let landed = true;
      for (let step = 1; landed && step <= 3; step++) {
        const drop = round.drop();
        landed = drop.landed;
        if (landed && drop.golden) golden++;
        round.settle();
      }
      if (landed) paid += round.cashOut().payout;
    }
    return { back: paid / (rounds * 1000), golden };
  };

  it('pays back what the ladder promises when it is really played, super bonuses included', () => {
    const { back, golden } = play(Math.random);
    expect(golden).toBeGreaterThan(1000);
    expect(back).toBeGreaterThan(RTP - 0.035);
    expect(back).toBeLessThan(RTP + 0.025);
  });
});

describe('the pictures of Fruit Heist', () => {
  it('has one for every fruit and lantern', () => {
    for (const { name } of [...FRUITS, ...BONUS_FRUITS]) expect(files).toContain(`fruit_${name}`);
    for (const { name } of SCENE.lanterns) expect(files).toContain(name);
    for (const name of ['rat', 'basket', 'basket_front', 'thief', 'seller', 'chest_mid_lid', 'chest_side_body']) expect(files).toContain(name);
  });

  it('keeps cherries and strawberries for the super bonus', () => {
    for (const roll of [0, 0.4, 0.7, 0.999]) {
      expect(FRUITS).toContain(pickFruit(false, () => roll));
      expect(BONUS_FRUITS).toContain(pickFruit(true, () => roll));
    }
  });
});

describe.each(Object.entries(SOUNDS))('Fruit Heist, sound %s', (name, draw) => {
  const { data } = draw();

  it('is loud enough, never clips and ends without a click', () => {
    const peak = data.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    expect(data.every(Number.isFinite)).toBe(true);
    expect(peak).toBeGreaterThan(0.2);
    expect(peak).toBeLessThanOrEqual(0.95);
    const jump = ['night', 'music'].includes(name) ? Math.abs(data.at(-1)! - data[0]!) : Math.abs(data.at(-1)!);
    expect(jump).toBeLessThan(0.05);
  });
});

it('raises the note with every fruit, and lets a snore end before the next one', () => {
  for (let step = 2; step <= 8; step++) expect(pitchOf(step)).toBeGreaterThan(pitchOf(step - 1));
  expect(SOUNDS.snore().data.length).toBeGreaterThan(0);
  expect(BREATH).toBeGreaterThan(3);
});
