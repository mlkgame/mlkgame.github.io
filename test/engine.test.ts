import { describe, expect, it } from 'vitest';
import { drawCrash, ladder, RTP } from '../src/engine/math';
import { CrashRound } from '../src/engine/round';
import { BONUS, DIFFICULTIES } from '../src/games/sumo/config';

const always = () => 0;
const never = () => 0.999999;

describe.each(DIFFICULTIES)('$label', (difficulty) => {
  const steps = ladder(difficulty);

  it('has a rising ladder that starts above x1', () => {
    expect(steps).toHaveLength(difficulty.steps);
    expect(steps[0]).toBeGreaterThan(1);
    steps.slice(1).forEach((m, i) => expect(m).toBeGreaterThan(steps[i]!));
  });

  it('returns the RTP on every floor, never more', () => {
    steps.forEach((m, i) => {
      const back = m * difficulty.land ** (i + 1);
      expect(back).toBeLessThanOrEqual(RTP + 1e-9);
      expect(back).toBeGreaterThan(RTP - 0.01);
    });
  });

  it('returns no more with golden houses, and still rises on every floor', () => {
    const golden = ladder(difficulty, BONUS);
    golden.forEach((m, i) => {
      if (i) expect(m).toBeGreaterThan(golden[i - 1]!);
      // Any of the drops after the first may have doubled it.
      const back = m * difficulty.land ** (i + 1) * (1 + BONUS.chance * (BONUS.times - 1)) ** i;
      expect(back).toBeLessThanOrEqual(RTP + 1e-9);
      expect(back).toBeGreaterThan(RTP - 0.01);
    });
  });

  it('cannot be beaten by a player who waits for a golden house on the crane', () => {
    // The best a player can do from the top floor down, seeing what hangs above. In units of the bet.
    const golden = ladder(difficulty, BONUS);
    const { land } = difficulty;
    let plain = golden.at(-1)!;
    for (let i = golden.length - 2; i >= 0; i--) {
      const stop = golden[i]!;
      plain = (1 - BONUS.chance) * Math.max(stop, land * plain) + BONUS.chance * Math.max(stop, land * plain * BONUS.times);
    }
    expect(land * plain).toBeLessThan(1);
  });

  it('crashes as often as the odds say', () => {
    const rounds = 200_000;
    let survived = 0;
    for (let i = 0; i < rounds; i++) if (drawCrash(difficulty, Math.random) > 3) survived++;
    expect(survived / rounds).toBeCloseTo(difficulty.land ** 3, 1);
  });
});

describe('CrashRound', () => {
  const start = (random: () => number) => new CrashRound(10_000, 1000, DIFFICULTIES[1]!, random);

  it('takes the bet once and pays the reached multiplier', () => {
    const round = start(always);
    round.drop();
    expect(round.balance).toBe(9000);
    round.settle();
    round.drop();
    round.settle();
    expect(round.balance).toBe(9000);
    const result = round.cashOut();
    expect(result.payout).toBe(Math.round(1000 * ladder(DIFFICULTIES[1]!)[1]!));
    expect(round.balance).toBe(9000 + result.payout);
    expect(round.phase).toBe('idle');
  });

  it('loses the bet when the drop fails', () => {
    const round = start(never);
    expect(round.drop().landed).toBe(false);
    expect(round.settle()).toMatchObject({ payout: 0 });
    expect(round.balance).toBe(9000);
  });

  it('cashes out by itself at the top', () => {
    const round = start(always);
    let result = null;
    for (let i = 0; i < DIFFICULTIES[1]!.steps; i++) {
      round.drop();
      result = round.settle();
    }
    expect(result?.multiplier).toBe(ladder(DIFFICULTIES[1]!).at(-1));
    expect(round.phase).toBe('idle');
  });

  it('doubles the ladder when a golden house lands, for this round only', () => {
    // 0.5 lands every drop and never draws a golden house by itself.
    const round = new CrashRound(10_000, 1000, DIFFICULTIES[1]!, () => 0.5, BONUS);
    const plain = round.multipliers;
    round.forceGoldenAt = 2;
    expect(round.drop()).toMatchObject({ golden: false, goldenNext: true });
    round.settle();
    expect(round.golden).toBe(true);
    expect(round.drop()).toMatchObject({ golden: true, goldenNext: false });
    round.settle();
    expect(round.multiplier).toBeCloseTo(plain[1]! * 2, 5);
    expect(round.cashOut().payout).toBe(Math.round(1000 * plain[1]! * 2));
    expect(round.multipliers).toEqual(plain);
  });

  it('pays nothing when the golden house falls', () => {
    const round = new CrashRound(10_000, 1000, DIFFICULTIES[1]!, () => 0.5, BONUS);
    round.forceGoldenAt = 2;
    round.drop(2);
    round.settle();
    expect(round.drop()).toMatchObject({ golden: true, landed: false });
    expect(round.settle()).toMatchObject({ payout: 0 });
    expect(round.boost).toBe(1);
  });

  it('refuses moves out of turn', () => {
    const round = start(always);
    expect(() => round.cashOut()).toThrow();
    round.drop();
    expect(() => round.drop()).toThrow();
    expect(() => round.cashOut()).toThrow();
    const poor = new CrashRound(500, 1000, DIFFICULTIES[1]!);
    expect(poor.canDrop).toBe(false);
  });
});
