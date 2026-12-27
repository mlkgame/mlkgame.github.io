/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { HOUSES, LAYERS } from '../src/games/sumo/config';

/** The game finds pictures by their file names alone, whatever folder they are in. */
const files = Object.keys(import.meta.glob('../art/**/*.png'));
const nameOf = (file: string) => file.split('/').at(-1)!.replace(/(\{.*)?\.png$/, '');

describe('art', () => {
  it('has no two pictures with the same name', () => {
    const names = files.map(nameOf);
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });

  it('has a picture for every house, and none that would pass for a layer of the yard', () => {
    const houses = files.filter((f) => f.includes('/houses/')).map(nameOf);
    expect(houses.sort()).toEqual(HOUSES.map((h) => `house_${h.name}`).sort());
    expect(houses.filter((n) => LAYERS.some((l) => l.name === n))).toEqual([]);
  });
});
