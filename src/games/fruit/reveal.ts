import gsap from 'gsap';
import { Container, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import { sharedRays } from '../../engine/banner';
import { letters } from './look';

interface Point {
  x: number;
  y: number;
}

interface Show {
  texture: Texture;
  light: number;
  title: string;
  /** The line under it. */
  value: string;
  from: Point;
  /** Where it goes afterwards, asked at the last moment, and how wide it is there. */
  to(): Point & { width: number };
  /** Seconds it stays in the middle. */
  hold: number;
  /** The dark behind it. */
  shade?: number;
  /** Shakes instead of floating. */
  angry?: boolean;
  /** Called when it leaves the middle. */
  onLeave?(): void;
}

/** What came out of a chest, over the whole frame. Works in pixels of the screen. */
export class Reveal extends Container {
  private veil = new Graphics().rect(0, 0, 1, 1).fill(0xffffff);
  private rays = new Sprite({ texture: sharedRays(), anchor: 0.5, blendMode: 'add' });
  private halo: Sprite;
  private thing = new Sprite({ anchor: 0.5 });
  private title = new Text({ text: '', anchor: 0.5, resolution: 2, style: letters(60, '#ffffff') });
  private value = new Text({ text: '', anchor: 0.5, resolution: 2, style: letters(104) });
  private size = { width: 1, height: 1, room: 1 };
  private timeline?: gsap.core.Timeline;

  constructor(spot: Texture) {
    super();
    this.halo = new Sprite({ texture: spot, anchor: 0.5, blendMode: 'add' });
    this.addChild(this.veil, this.rays, this.halo, this.title, this.value, this.thing);
    this.visible = false;
  }

  /** `room` is the height above the controls, which lie over the canvas. */
  resize(width: number, height: number, room: number) {
    this.size = { width, height, room };
    this.veil.scale.set(width, height);
  }

  /** For those who have seen it before: a click hurries it along. */
  hurry() {
    this.timeline?.timeScale(2.6);
  }

  async play({ texture, light, title, value, from, to, hold, shade = 0x080414, angry = false, onLeave }: Show, still: boolean) {
    const { width, height, room } = this.size;
    const { veil, rays, halo, thing } = this;
    const across = Math.min(width * 0.6, room * 0.5);
    const full = across / Math.max(texture.width, texture.height);
    const middle = { x: width / 2, y: room * 0.44 };
        thing.texture = texture;
    veil.tint = shade;
    rays.tint = halo.tint = light;
    this.title.text = title;
    this.value.text = value;
    this.title.scale.set(1);
    this.value.scale.set(1);
    const words = Math.min(1, across / 340, (width - 40) / this.title.width);
    this.title.position.set(middle.x, middle.y + across * 0.5 + 38 * words);
    this.value.position.set(middle.x, middle.y + across * 0.5 + 112 * words);
    for (const sprite of [rays, halo]) sprite.position.copyFrom(middle);
    halo.width = halo.height = across * 2.3;
    const beams = (across * 3.6) / 512;
    const texts = [this.title, this.value];
    this.visible = true;
    thing.rotation = 0;
    if (still) {
      // With animation off it is simply there, long enough to be read. The clock of gsap runs too fast then.
      veil.alpha = 0.6;
      halo.alpha = rays.alpha = 0.7;
      rays.scale.set(beams);
      thing.position.copyFrom(middle);
      thing.scale.set(full);
      for (const text of texts) {
        text.alpha = 1;
        text.scale.set(words);
      }
      await new Promise((done) => setTimeout(done, 1000));
      onLeave?.();
      this.visible = false;
      return;
    }
    const tl = (this.timeline = gsap.timeline());
    const leave = 0.42 + hold;
    tl.fromTo(veil, { alpha: 0 }, { alpha: 0.62, duration: 0.25 }, 0)
      .fromTo(thing, { x: from.x }, { x: middle.x, duration: 0.42, ease: 'power2.out' }, 0)
      .fromTo(thing, { y: from.y }, { y: middle.y, duration: 0.42, ease: 'back.out(1.7)' }, 0)
      .fromTo(thing.scale, { x: full * 0.12, y: full * 0.12 }, { x: full, y: full, duration: 0.5, ease: 'back.out(1.9)' }, 0)
      .fromTo(halo, { alpha: 0 }, { alpha: 0.9, duration: 0.3 }, 0.08)
      .fromTo(rays, { alpha: 0, rotation: 0 }, { alpha: 0.95, duration: 0.3 }, 0.1)
      .fromTo(rays, { rotation: 0 }, { rotation: 0.5 * leave, duration: leave + 0.4, ease: 'none' }, 0)
      .fromTo(rays.scale, { x: beams * 0.3, y: beams * 0.3 }, { x: beams, y: beams, duration: 0.5, ease: 'back.out(1.4)' }, 0.05);
    texts.forEach((text, i) => {
      tl.fromTo(text, { alpha: 0 }, { alpha: 1, duration: 0.1 }, 0.24 + i * 0.1)
        .fromTo(text.scale, { x: words * 2, y: words * 2 }, { x: words, y: words, duration: 0.3, ease: 'back.out(2.4)' }, 0.24 + i * 0.1)
        .to(text, { alpha: 0, duration: 0.15 }, leave);
    });
    if (angry) tl.to(thing, { rotation: 0.09, duration: 0.05, repeat: Math.ceil(hold / 0.05), yoyo: true, ease: 'sine.inOut' }, 0.3);
    else tl.fromTo(thing, { rotation: -0.35 }, { rotation: 0, duration: 0.7, ease: 'back.out(2)' }, 0).to(thing, { rotation: 0.07, duration: 0.45, repeat: Math.max(1, Math.round(hold / 0.45) - 1), yoyo: true, ease: 'sine.inOut' }, 0.7);
    tl.to([veil, halo, rays], { alpha: 0, duration: 0.35 }, leave);
    // The flight is one tween, so that the goal may move while the thing is under way.
    const flight = { t: 0 };
    tl.call(() => {
      onLeave?.();
      gsap.killTweensOf(thing);
    }, [], leave);
    tl.to(flight, {
      t: 1, duration: 0.5, ease: 'power1.in',
      onUpdate: () => {
        const { t } = flight;
        const goal = to();
        const scale = full + (goal.width / Math.max(texture.width, texture.height) - full) * t ** 0.7;
        const lift = Math.sin(Math.PI * t) * height * (angry ? 0.04 : 0.16);
        thing.position.set(middle.x + (goal.x - middle.x) * t, middle.y + (goal.y - middle.y) * t - lift);
        thing.scale.set(scale);
        thing.rotation = (angry ? 0.4 : -1.2) * Math.sin(Math.PI * t);
      },
    }, leave);
    await tl;
    this.visible = false;
  }
}
