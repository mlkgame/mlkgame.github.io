import { GREEN, type Look, RED } from '../../engine/banner';

/** The letters of the game: thick and round, like those of its logo. */
export const FONT = 'Lilita One';

export const WIN: Look = { ...GREEN, font: FONT };
export const LOSS: Look = { ...RED, font: FONT };

export const letters = (fontSize: number, fill = '#ffe14a', edge = '#4a1504') => ({
  fontFamily: FONT,
  fontSize,
  fill,
  stroke: { color: edge, width: Math.round(fontSize / 6), join: 'round' as const },
});
