import { drawCrash, ladder, secureRandom, type Difficulty, type Random } from './math';

export type Phase = 'idle' | 'dropping' | 'waiting';

export interface Drop {
  step: number;
  landed: boolean;
}

export interface RoundResult {
  difficulty: string;
  bet: number;
  multiplier: number;
  /** 0 when the tower fell. */
  payout: number;
}

/** Rules and money for one player. No rendering here; all amounts are whole cents. */
export class CrashRound {
  phase: Phase = 'idle';
  step = 0;
  history: RoundResult[] = [];
  private crashAt = Infinity;
  private pending: Drop | null = null;

  constructor(
    public balance: number,
    public bet: number,
    public difficulty: Difficulty,
    private random: Random = secureRandom,
  ) {}

  get multipliers() {
    return ladder(this.difficulty);
  }

  get multiplier() {
    return this.step === 0 ? 0 : this.multipliers[this.step - 1]!;
  }

  get payout() {
    return Math.round(this.bet * this.multiplier);
  }

  get canDrop() {
    return this.phase === 'waiting' || (this.phase === 'idle' && this.bet > 0 && this.bet <= this.balance);
  }

  /** Decides the next drop. The first one of a round also takes the bet. */
  drop(forceCrashAt?: number): Drop {
    if (!this.canDrop) throw new Error('Cannot drop now');
    if (this.phase === 'idle') {
      this.balance -= this.bet;
      this.step = 0;
      this.crashAt = forceCrashAt ?? drawCrash(this.difficulty, this.random);
    }
    this.phase = 'dropping';
    const step = this.step + 1;
    this.pending = { step, landed: step !== this.crashAt };
    return this.pending;
  }

  /** Applies the drop once its animation has played. */
  settle(): RoundResult | null {
    if (!this.pending) throw new Error('Nothing to settle');
    const { step, landed } = this.pending;
    this.pending = null;
    if (!landed) return this.finish(0);
    this.step = step;
    this.phase = 'waiting';
    return step === this.difficulty.steps ? this.cashOut() : null;
  }

  cashOut(): RoundResult {
    if (this.phase !== 'waiting') throw new Error('Nothing to cash out');
    return this.finish(this.payout);
  }

  private finish(payout: number): RoundResult {
    const result = { difficulty: this.difficulty.label, bet: this.bet, multiplier: this.multiplier, payout };
    this.balance += payout;
    this.history.unshift(result);
    this.history.length = Math.min(this.history.length, 30);
    this.phase = 'idle';
    this.step = 0;
    return result;
  }
}
