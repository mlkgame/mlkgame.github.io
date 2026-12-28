import gsap from 'gsap';
import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import { aura } from '../../engine/textures';
import { CHESTS } from './config';

/** How far the light around a chosen chest reaches. */
const RIM = 46;

/** A chest that stands on `view.position`. Its lid turns on the back edge: it folds flat, then its dark inside comes up. */
export class Chest {
  readonly view = new Container();
  private body = new Container();
  private lid: Sprite;
  private inside: Sprite;
  private mouth = new Container();
  private glow: Sprite;
  private shine: Sprite[] = [];
  private hinge: number;
  private over = false;
  private opened = false;

  constructor(kind: keyof typeof CHESTS, mirrored: boolean, lid: Texture, body: Texture, spot: Texture) {
    const at = CHESTS[kind];
    this.hinge = at.lid.y + at.lid.hinge;
    const closed = document.createElement('canvas');
    closed.width = 240;
    closed.height = at.height + 30;
    const c = closed.getContext('2d')!;
    c.drawImage(body.source.resource as CanvasImageSource, 120 + at.body.x, at.height + at.body.y);
    c.drawImage(lid.source.resource as CanvasImageSource, 120 + at.lid.x, at.height + at.lid.y);
    this.glow = new Sprite({ texture: aura(closed, closed.width, closed.height, RIM), x: -120 - RIM, y: -at.height - RIM, scale: 2, alpha: 0, blendMode: 'add' });

    this.lid = new Sprite({ texture: lid, x: at.lid.x, y: this.hinge });
    this.lid.anchor.y = at.lid.hinge / lid.height;
    this.inside = new Sprite({ texture: lid, x: at.lid.x, y: this.hinge + 2, tint: 0x8d5f3c });
    this.inside.anchor.y = 0;
    this.inside.scale.y = 0;
    const box = new Sprite({ texture: body, ...at.body });
    const light = new Sprite({ texture: spot, anchor: 0.5, y: this.hinge - 6, tint: 0xffc648, blendMode: 'add' });
    light.width = 330;
    light.height = 210;
    const beam = new Sprite({ texture: spot, anchor: { x: 0.5, y: 0.75 }, y: this.hinge + 14, tint: 0xffe08a, blendMode: 'add', alpha: 0.8 });
    beam.width = 170;
    beam.height = 330;
    this.mouth.addChild(new Graphics().poly(at.mouth).fill(0x140702), light, beam);
    this.mouth.visible = false;
    for (const sprite of [box, this.lid]) {
      const copy = new Sprite({ texture: sprite.texture, x: sprite.x, y: sprite.y, blendMode: 'add', alpha: 0, tint: 0xffc070 });
      copy.anchor.copyFrom(sprite.anchor);
      this.shine.push(copy);
    }
    const shadow = new Sprite({ texture: spot, anchor: 0.5, y: -4, tint: 0x04050f, alpha: 0.75 });
    shadow.width = 270;
    shadow.height = 44;
    this.body.addChild(this.glow, this.inside, box, this.mouth, this.lid, ...this.shine);
    this.body.scale.x = mirrored ? -1 : 1;
    this.view.addChild(shadow, this.body);
  }

  /** The chest under the cursor lights up and rises a little. */
  hover(on: boolean) {
    if (on === this.over) return;
    this.over = on;
    if (this.opened) return;
    gsap.to(this.view.scale, { x: on ? 1.06 : 1, y: on ? 1.06 : 1, duration: on ? 0.35 : 0.2, ease: on ? 'back.out(3)' : 'power2.out', overwrite: true });
    gsap.to(this.glow, { alpha: on ? 1 : 0, duration: 0.2, overwrite: true });
    gsap.to(this.shine, { alpha: on ? 0.32 : 0, duration: 0.2, overwrite: true });
  }

  /** Breathing light that invites to choose; 0 switches it off. */
  invite(strength: number) {
    if (!this.over && !this.opened && !gsap.isTweening(this.glow)) this.glow.alpha = strength;
  }

  /** Where things come out. */
  get opening() {
    return this.view.toGlobal({ x: 0, y: this.hinge });
  }

  open(light: number) {
    this.opened = true;
    gsap.killTweensOf([this.view.scale, this.glow, this.shine]);
    for (const sprite of this.mouth.children) if (sprite instanceof Sprite) sprite.tint = light;
    return gsap.timeline()
      .to(this.view.scale, { x: 1.08, y: 0.9, duration: 0.12, ease: 'power2.out' })
      .to(this.view.scale, { x: 1, y: 1, duration: 0.4, ease: 'elastic.out(1.1, 0.45)' })
      .to(this.shine, { alpha: 0, duration: 0.2 }, 0)
      .to(this.lid.scale, { y: 0, duration: 0.13, ease: 'power2.in' }, 0.1)
      .set(this.mouth, { visible: true }, 0.1)
      .fromTo(this.mouth, { alpha: 0 }, { alpha: 1, duration: 0.15 }, 0.1)
      .to(this.inside.scale, { y: -1.05, duration: 0.22, ease: 'back.out(2)' }, 0.23);
  }

  close() {
    if (!this.opened) return;
    this.opened = false;
    this.over = false;
    gsap.timeline()
      .to(this.glow, { alpha: 0, duration: 0.2 }, 0)
      .to(this.inside.scale, { y: 0, duration: 0.12, ease: 'power2.in' }, 0)
      .to(this.lid.scale, { y: 1, duration: 0.2, ease: 'bounce.out' }, 0.12)
      .set(this.mouth, { visible: false }, 0.18);
  }
}
