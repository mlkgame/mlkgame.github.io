/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { CROOKED, HOUSE_WIDTH, HOUSES, LAYERS, nextHouse, OVERLAP, OWN_HOUSE, restingPlace, SCENE } from '../src/games/sumo/config';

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

  it('sets houses down crooked, but never far enough to look like a fall', () => {
    for (const x of [-300, -40, 0, 40, 300]) {
      for (const below of [-CROOKED.x, 0, CROOKED.x]) {
        for (const roll of [0, 0.5, 0.999]) {
          const rest = restingPlace(x, below, () => roll);
          expect(Math.abs(rest.x)).toBeLessThanOrEqual(CROOKED.x);
          expect(Math.abs(rest.tilt)).toBeLessThanOrEqual(CROOKED.tilt);
        }
      }
    }
    // Whatever is dropped well enough stays exactly where it was let go.
    for (const x of [-100, 0, 60]) expect(restingPlace(x, 0).x).toBe(x);
    expect(restingPlace(60, 0, () => 0.5).tilt).toBeGreaterThan(0);
  });

  it('has a picture for every house, and none that would pass for a layer of the yard', () => {
    const houses = files.filter((f) => f.includes('/houses/')).map(nameOf);
    expect(houses.sort()).toEqual(HOUSES.map((h) => `house_${h.name}`).sort());
    expect(houses.filter((n) => LAYERS.some((l) => l.name === n))).toEqual([]);
  });

  it('stands the first dropped house on the roof of the one in the hands', () => {
    const own = HOUSES.find((h) => h.name === OWN_HOUSE)!;
    expect(SCENE.handsY - SCENE.towerY).toBe(own.height - OVERLAP);
  });

  it('has a picture for every lantern, and hangs them within the house', () => {
    const lanterns = files.filter((f) => f.includes('/lanterns{tps}/')).map(nameOf);
    const wanted = HOUSES.flatMap(({ name, lanterns = [], front }) => [...lanterns.map((_, i) => `lantern_${name}_${i + 1}`), ...(front ? [`front_${name}`] : [])]);
    expect(lanterns.sort()).toEqual(wanted.sort());
    for (const { height, lanterns = [] } of HOUSES) {
      for (const [x, y, length] of lanterns) {
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(HOUSE_WIDTH);
        expect(y + length).toBeLessThan(height - OVERLAP);
      }
    }
  });
});
