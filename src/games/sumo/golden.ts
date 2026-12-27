import { Container, Sprite, Text, type Texture } from 'pixi.js';
import { aura, rays, sweep } from '../../engine/textures';
import { HOUSE_WIDTH } from './config';

/** Seconds from one glint to the next, and how long one takes to cross the house. */
const EVERY = 2.4;
const CROSS = 0.85;
/** How far the golden rim reaches. */
const RIM = 90;

/** Every golden house shines with the same drawings. */
const drawings = new Map<string, Texture>();
const drawn = (name: string, draw: () => Texture) => {
  const texture = drawings.get(name) ?? draw();
  drawings.set(name, texture);
  return texture;
};

const gold = (fontSize: number) => ({
  fontFamily: 'Bungee',
  fontSize,
  fill: '#ffd83d',
  stroke: { color: '#7a1204', width: Math.round(fontSize / 5), join: 'round' as const },
});

/** What sets the golden house apart: turning rays behind it, a glint across it and the sign. */
export class GoldenLight {
  readonly behind = new Container();
  readonly over = new Container();
  private rays: Sprite;
  private halo: Sprite;
  private aura: Sprite;
  private warmth: Sprite;
  private glint: Sprite;
  private sign: Text;
  private time = 0;
  private landed = false;

  constructor(texture: Texture, height: number, spot: Texture) {
    this.halo = new Sprite({ texture: spot, anchor: 0.5, y: -height * 0.52, tint: 0xffc23a, blendMode: 'add' });
    this.halo.scale.set(6.4, 5);
    this.rays = new Sprite({ texture: drawn('rays', rays), anchor: 0.5, y: -height * 0.52, scale: 2.3, tint: 0xffd257, blendMode: 'add' });
    // A golden rim that follows the outline of the house.
    this.aura = new Sprite({ texture: drawn('aura', () => aura(texture.source.resource as ImageBitmap, HOUSE_WIDTH, height, RIM)), anchor: 0.5, y: -height / 2 });
    this.aura.setSize(HOUSE_WIDTH + RIM * 2, height + RIM * 2);
    this.behind.addChild(this.halo, this.rays, this.aura);

    this.warmth = this.over.addChild(new Sprite({ texture, anchor: { x: 0.5, y: 1 }, tint: 0xffb02a, blendMode: 'add' }));
    this.warmth.setSize(HOUSE_WIDTH, height);

    // The glint shows only where the house is painted.
    const shape = new Sprite({ texture, anchor: { x: 0.5, y: 1 } });
    shape.setSize(HOUSE_WIDTH, height);
    this.glint = new Sprite({ texture: drawn('sweep', sweep), anchor: 0.5, y: -height / 2, rotation: 0.35, alpha: 0.85 });
    this.glint.setSize(120, height * 1.7);
    this.over.addChild(shape, this.glint);
    this.glint.mask = shape;

    this.sign = this.over.addChild(new Text({ text: 'x2', anchor: 0.5, resolution: 2, x: 205, y: -height + 26, rotation: 0.16, style: gold(74) }));
  }

  /** On the tower it goes on shining, only softer, and the sign has done its work. */
  settle() {
    this.landed = true;
    this.sign.visible = false;
  }

  /** Returns true on the frame a glint sets off. */
  update(dt: number, still: boolean) {
    const before = Math.floor(this.time / EVERY);
    this.time += dt;
    const { time } = this;
    const power = this.landed ? 0.45 : 1;
    const at = (time % EVERY) / CROSS;
    this.glint.visible = !still && at < 1;
    this.glint.x = (at * 1.5 - 0.75) * HOUSE_WIDTH * 1.25;
    this.rays.rotation = time * 0.22;
    this.rays.alpha = power * (still ? 0.7 : 0.72 + 0.14 * Math.sin(time * 2.1));
    this.halo.alpha = power * (still ? 0.6 : 0.6 + 0.14 * Math.sin(time * 3.2));
    const pulse = still ? 0.7 : 0.5 + 0.5 * Math.sin(time * 3.2);
    this.aura.alpha = (this.landed ? 0.6 : 0.78) + 0.22 * pulse;
    this.warmth.alpha = (this.landed ? 0.08 : 0.16) + 0.14 * pulse;
    this.sign.scale.set(still ? 1 : 1 + 0.09 * Math.sin(time * 5));
    return !still && Math.floor(time / EVERY) > before;
  }
}

/** The big announcement when a golden house has landed. */
export class BonusBanner extends Container {
  readonly light: Sprite;
  readonly words = new Container();

  constructor(spot: Texture) {
    super();
    this.light = new Sprite({ texture: drawn('rays', rays), anchor: 0.5, scale: 3.8, tint: 0xffcf4a, blendMode: 'add' });
    const shade = new Sprite({ texture: spot, anchor: 0.5, tint: 0x2a0800, alpha: 0.75 });
    shade.scale.set(5.6, 3.4);
    this.words.addChild(
      new Text({ text: 'GOLDEN HOUSE', anchor: 0.5, resolution: 2, y: -92, style: { ...gold(44), fill: '#fff6d8' } }),
      new Text({ text: 'x2', anchor: 0.5, resolution: 2, y: 22, style: gold(170) }),
    );
    this.addChild(shade, this.light, this.words);
    this.visible = false;
  }
}
