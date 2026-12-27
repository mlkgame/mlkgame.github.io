import * as PIXI from 'pixi.js';
import { rigbyPixi } from '@rigby2d/pixi-js';

const { loadRigby, RigbySkeleton } = rigbyPixi(PIXI);

/**
 * Loads a character exported from Rigby2D into public/rigs/sumo/ (name.skel, name.atlas, name.png).
 * Rigs skip AssetPack because the .atlas refers to its .png by file name.
 */
export async function loadRig(name: string, animation: string) {
  const base = new URL(`../../rigs/sumo/${name}`, location.href).href;
  return new RigbySkeleton(await loadRigby(`${base}.skel`, `${base}.atlas`), { animation });
}
