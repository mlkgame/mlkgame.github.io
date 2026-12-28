import gsap from 'gsap';
import { Container, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import type { Particles } from '../../engine/particles';
import { letters } from './look';

/** Where fruits lie in the basket, from the bottom up: x, y, turn. The rim is 400 wide. */
const PLACES = [
  [-78, -196, -0.3], [70, -190, 0.35], [-4, -214, 0.05], [-120, -226, -0.5], [122, -222, 0.5], [44, -252, 0.2], [-52, -256, -0.2], [2, -292, 0.1], [92, -284, 0.45], [-98, -286, -0.4],
] as const;
/** Width of a fruit among the others. */
const SIZE = 132;

/** The basket and the card above it: what has been stolen so far, and what it is worth. Stands on its position; about 400 wide and 600 high. */
export class Basket extends Container {
  private inner = new Container();
  private card = new Container();
  private icon = new Sprite({ anchor: 0.5, y: -470 });
  private value: Text;
  private fruits = new Container();
  private count = { value: 0 };

  constructor(back: Texture, front: Texture, spot: Texture) {
    super();
    const shadow = new Sprite({ texture: spot, anchor: 0.5, y: -8, tint: 0, alpha: 0.85 });
    shadow.width = 470;
    shadow.height = 90;
    const whole = new Sprite({ texture: back, anchor: { x: 0.5, y: 1 } });
    const near = new Sprite({ texture: front, anchor: { x: 0.5, y: 1 } });
    this.value = new Text({ text: '', anchor: 0.5, y: -386, resolution: 2, style: letters(84, '#ffe14a', '#3d1604') });
    this.card.addChild(
      new Graphics().roundRect(-168, -576, 336, 262, 44).fill({ color: 0x0c2417, alpha: 0.96 }).stroke({ width: 9, color: 0xe0ab3a }).roundRect(-155, -563, 310, 236, 34).stroke({ width: 3, color: 0x7c5a1c }),
      this.icon,
      this.value,
    );
    this.inner.addChild(this.card, whole, this.fruits, near);
    this.addChild(shadow, this.inner);
    this.write(0);
  }

  private write(value: number) {
    this.count.value = value;
    this.value.text = `${value.toFixed(2)}×`;
    this.value.scale.set(1);
    this.value.scale.set(Math.min(1, 296 / this.value.width));
    this.value.alpha = value ? 1 : 0.45;
  }

  /** The place for the next fruit on the screen, and the size it has there. */
  get target() {
    const [x, y] = PLACES[Math.min(this.fruits.children.length, PLACES.length - 1)]!;
    return { ...this.inner.toGlobal({ x, y }), width: SIZE * this.scale.x };
  }

  /** A fruit has landed in it. */
  add(texture: Texture, multiplier: number, golden: boolean) {
    const n = this.fruits.children.length;
    const [x, y, rotation] = PLACES[n < PLACES.length ? n : PLACES.length - 1 - (n % 3)]!;
    if (n >= PLACES.length + 6) this.fruits.children[PLACES.length]!.destroy();
    this.fruits.addChild(new Sprite({ texture, anchor: 0.5, x, y, rotation, scale: SIZE / Math.max(texture.width, texture.height) }));
    this.icon.texture = texture;
    const fit = 150 / Math.max(texture.width, texture.height);
    gsap.killTweensOf([this.inner.scale, this.icon.scale, this.count]);
    gsap.fromTo(this.inner.scale, { x: 1.16, y: 0.84 }, { x: 1, y: 1, duration: 0.7, ease: 'elastic.out(1.1, 0.4)' });
    gsap.fromTo(this.icon.scale, { x: 0, y: 0 }, { x: fit, y: fit, duration: 0.45, ease: 'back.out(2.6)' });
    gsap.to(this.count, { value: multiplier, duration: golden ? 0.9 : 0.4, ease: 'power1.out', onUpdate: () => this.write(this.count.value), onComplete: () => this.write(multiplier) });
  }

  /** The number falls to zero. Fruits fly out: far and wide when the thief was caught, up in a fountain when he got away. */
  empty(air: Particles, caught: boolean) {
    for (const sprite of this.fruits.children as Sprite[]) {
      const at = sprite.getGlobalPosition();
      const scale = sprite.scale.x * this.scale.x;
      air.spawn(sprite.texture, {
        x: at.x, y: at.y, vx: (caught ? 60 : -40) + Math.random() * (caught ? 420 : 200), vy: -(caught ? 420 : 620) - Math.random() * 280,
        life: 1.5, scale, endScale: caught ? scale : scale * 0.6, gravity: 1500, spin: (Math.random() - 0.5) * 12, rotation: sprite.rotation,
      });
    }
    this.fruits.removeChildren().forEach((f) => f.destroy());
    gsap.killTweensOf([this.inner, this.inner.scale, this.icon.scale, this.count]);
    this.inner.scale.set(1);
    if (caught) {
      gsap.timeline().to(this.inner, { rotation: 0.3, duration: 0.14 }).to(this.inner, { rotation: 0, duration: 1, ease: 'elastic.out(1.2, 0.3)' });
      this.value.tint = 0xff5040;
    }
    gsap.to(this.icon.scale, { x: 0, y: 0, duration: 0.25 });
    gsap.to(this.count, {
      value: 0, duration: 0.5, ease: 'power2.in', onUpdate: () => this.write(this.count.value),
      onComplete: () => {
        this.write(0);
        gsap.delayedCall(0.4, () => void (this.value.tint = 0xffffff));
      },
    });
  }
}
