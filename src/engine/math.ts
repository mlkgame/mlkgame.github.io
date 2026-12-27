/** Return to player: the share of all bets paid back over many rounds. */
export const RTP = 0.955;

export interface Difficulty {
  id: string;
  label: string;
  /** Floors to the top. */
  steps: number;
  /** Chance that a single drop lands. */
  land: number;
}

export type Random = () => number;

/** Uniform [0, 1) from the browser's cryptographic generator. */
export const secureRandom: Random = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;

/**
 * Multiplier after each landed floor. Surviving n drops has probability land^n, so paying
 * RTP / land^n gives the same expected return whichever floor the player cashes out on.
 */
export function ladder({ steps, land }: Difficulty): number[] {
  return Array.from({ length: steps }, (_, i) => Math.floor((RTP / land ** (i + 1)) * 100 + 1e-9) / 100);
}

/** The drop that will fail, drawn once when the bet is placed. Infinity means the tower reaches the top. */
export function drawCrash({ steps, land }: Difficulty, random: Random = secureRandom): number {
  for (let step = 1; step <= steps; step++) if (random() >= land) return step;
  return Infinity;
}
