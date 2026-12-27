/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { HOUSES, LAYERS, nextHouse } from '../src/games/sumo/config';

/** The game finds pictures by their file names alone, whatever folder they are in. */
const files = Object.keys(import.meta.glob('../art/**/*.png'));
const nameOf = (file: string) => file.split('/').at(-1)!.replace(/(\{.*)?\.png$/, '');

describe('art', () => {
  it('has no two pictures with the same name', () => {
    const names = files.map(nameOf);
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });

  it('always has a house for the crane, also when a golden one follows another', () => {
    expect(nextHouse(true, 'golden').kind).toBe('golden');
    for (const { name } of HOUSES) {
      for (const roll of [0, 0.29, 0.3, 0.999]) {
        const next = nextHouse(false, name, () => roll);
        expect(next.kind).not.toBe('golden');
        expect(next.name).not.toBe(name);
      }
    }
  });

  it('has a picture for every house, and none that would pass for a layer of the yard', () => {
    const houses = files.filter((f) => f.includes('/houses/')).map(nameOf);
    expect(houses.sort()).toEqual(HOUSES.map((h) => `house_${h.name}`).sort());
    expect(houses.filter((n) => LAYERS.some((l) => l.name === n))).toEqual([]);
  });
});
