import gsap from 'gsap';
import { Container, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import { blob, lines, Puppet } from '../../engine/puppet';
import { ramp } from '../../engine/ramp';
import { SCENE } from './config';
import { FONT } from './look';
import { BREATH } from './sounds';

/** A figure that stands on `view.position`; `body` hops, leans and turns around that point. */
class Figure {
  readonly view = new Container();
  readonly body = new Container();

  constructor(texture: Texture, spot: Texture, at: { x: number; y: number; feet: { x: number; y: number } }, shadow: [width: number, height: number]) {
    const ground = new Sprite({ texture: spot, anchor: 0.5, tint: 0x04050f, alpha: 0.8, y: -2 });
    ground.scale.set(shadow[0] / texture.width, shadow[1] / texture.width);
    ground.width = shadow[0];
    ground.height = shadow[1];
    this.body.pivot.set(at.feet.x - at.x, at.feet.y - at.y);
    this.view.addChild(ground, this.body);
  }
}

const THIEF = { width: 571, height: 456 };

/** The thief sneaks, reaches into chests, screams and runs, all with one painting. */
export class Thief extends Figure {
  private puppet: Puppet<{ x: number; y: number; cape: number; up: number; arm: number }>;
  private time = 0;
  /** 0 stands, 1 is bent over a chest. */
  lean = 0;
  /** How hard the wind of his own running pulls the cape. */
  rush = 0;

  constructor(texture: Texture, spot: Texture) {
    super(texture, spot, SCENE.thief, [470, 52]);
    const { width, height } = THIEF;
    this.puppet = new Puppet(texture, THIEF, 1, lines(width, 24), lines(height, 24), (x, y) => ({
      x,
      y,
      cape: ramp(250, 0, x) * ramp(40, 150, y) * ramp(420, 300, y),
      up: ramp(430, 120, y),
      arm: blob(x, y, 500, 130, 110, 130, 0.45, 1),
    }));
    this.body.addChild(this.puppet.view);
  }

  /** The rat's teeth close here. */
  get hand() {
    const { hand, x, y } = SCENE.thief;
    return this.body.toGlobal({ x: hand.x - x, y: hand.y - y });
  }

  update(dt: number) {
    this.time += dt;
    const { time: t, lean, rush } = this;
    const breath = Math.sin(t * 2.1);
    this.puppet.bend((p, to) => {
      const wave = Math.sin(t * (2.4 + rush * 9) + p.x * 0.022 + p.y * 0.012) * (5 + rush * 9) * p.cape;
      to.x = p.x + p.up * (lean * 46 + breath * 1.6) - rush * 22 * p.cape;
      to.y = p.y - p.up * breath * 3.2 + lean * 20 * p.up + wave - rush * 14 * p.cape + p.arm * (Math.sin(t * 2.1 - 0.7) * 4 + lean * 26);
    });
  }
}

const SELLER = { width: 407, height: 486 };

/** The seller breathes in his sleep; when he wakes, his eyes and his mouth are drawn over the painting. */
export class Seller extends Figure {
  private puppet: Puppet<{ x: number; y: number; belly: number; head: number; feather: number }>;
  private face = new Container();
  private pupils: Graphics[] = [];
  private bubble = new Container();
  private zs: { text: Text; age: number }[] = [];
  private breath = 1.2;
  private time = 0;
  private asleep = true;
  /** 1 while he shakes with anger. */
  private rage = 0;
  /** Told at the start of every snore. */
  onSnore?: () => void;

  constructor(texture: Texture, spot: Texture) {
    super(texture, spot, SCENE.seller, [430, 58]);
    this.puppet = new Puppet(texture, SELLER, 1, lines(SELLER.width, 24), lines(SELLER.height, 22), (x, y) => ({
      x,
      y,
      belly: blob(x, y, 185, 205, 190, 150, 0.15, 1),
      head: ramp(170, 90, y),
      feather: blob(x, y, 385, 65, 80, 75, 0.1, 1),
    }));
    this.body.addChild(this.puppet.view, this.face);
    this.drawFace();
    this.drawBubble();
    for (let i = 0; i < 3; i++) {
      const text = new Text({ text: 'Z', anchor: 0.5, style: { fontFamily: FONT, fontSize: 54, fill: '#e8f1ff', stroke: { color: '#2a3a86', width: 9, join: 'round' } } });
      text.alpha = 0;
      this.zs.push({ text, age: 9 });
      this.view.addChild(text);
    }
  }

  private drawFace() {
    const eye = (x: number, y: number, rx: number, ry: number) => {
      const all = new Container({ x, y, rotation: 0.36 });
      const pupil = new Graphics().circle(0, 0, rx * 0.42).fill(0x24120a).circle(rx * 0.14, -rx * 0.16, rx * 0.14).fill(0xffffff);
      pupil.position.set(-rx * 0.38, ry * 0.18);
      this.pupils.push(pupil);
      const lid = new Graphics().moveTo(-rx * 1.25, -ry * 0.95).quadraticCurveTo(0, -ry * 1.75, rx * 1.25, -ry * 0.95).stroke({ width: 5, color: 0x3a1c12, cap: 'round' });
      all.addChild(new Graphics().ellipse(0, 0, rx, ry).fill(0xfffaf0).stroke({ width: 2.5, color: 0x4a2013 }), pupil, lid);
      return all;
    };
    const mouth = new Graphics().ellipse(0, 0, 23, 15).fill(0x3d0710).stroke({ width: 3, color: 0x5b2012 }).ellipse(1, 8, 12, 5).fill(0xd3414a);
    mouth.position.set(222, 92);
    mouth.rotation = 0.18;
    this.face.addChild(eye(216, 45, 12, 14), eye(264, 64, 16, 17), mouth);
    this.face.visible = false;
  }

  private drawBubble() {
    const words = new Text({ text: 'THIEF!', anchor: 0.5, resolution: 2, style: { fontFamily: FONT, fontSize: 62, fill: '#d3121c', letterSpacing: 1 } });
    const box = new Graphics().roundRect(-125, -52, 250, 104, 34).fill(0xffffff).stroke({ width: 7, color: 0x2a0d10 }).poly([18, 46, 74, 46, 62, 92]).fill(0xffffff).moveTo(18, 50).lineTo(62, 92).lineTo(74, 50).stroke({ width: 7, color: 0x2a0d10, join: 'round' });
    this.bubble.addChild(box, words);
    this.bubble.position.set(-120, -572);
    this.bubble.visible = false;
    this.view.addChild(this.bubble);
  }

  /** Up with a start. */
  wake() {
    this.asleep = false;
    this.face.visible = true;
    for (const z of this.zs) z.text.alpha = 0;
    const { body, bubble } = this;
    bubble.visible = true;
    gsap.killTweensOf([body, bubble.scale, this]);
    gsap.fromTo(this, { rage: 1 }, { rage: 0.25, duration: 1.6 });
    return gsap.timeline()
      .fromTo(bubble.scale, { x: 0, y: 0 }, { x: 1, y: 1, duration: 0.4, ease: 'back.out(2.4)' }, 0)
      .to(body, { y: -46, duration: 0.14, ease: 'power2.out' }, 0)
      .to(body, { y: 0, duration: 0.3, ease: 'bounce.out' }, 0.14)
      .to(body.scale, { x: 0.96, y: 1.06, duration: 0.1, yoyo: true, repeat: 1 }, 0);
  }

  sleep() {
    if (this.asleep) return;
    gsap.to(this.bubble.scale, { x: 0, y: 0, duration: 0.2, onComplete: () => void (this.bubble.visible = false) });
    this.rage = 0;
    this.face.visible = false;
    this.asleep = true;
    this.breath = -0.6;
  }

  update(dt: number) {
    this.time += dt;
    if (this.asleep && dt) {
      const before = this.breath;
      this.breath += dt;
      if (before < 0 && this.breath >= 0) this.onSnore?.();
      if (this.breath >= BREATH) {
        this.breath = 0;
        this.onSnore?.();
      }
      // A letter leaves with the air.
      if (before < 2 && this.breath >= 2) this.zs.forEach((z, i) => (z.age = -i * 0.45));
    }
    const { breath, time, rage } = this;
    const full = this.asleep ? ramp(0, 1.5, breath) * ramp(3.6, 1.9, breath) : 0.5 + 0.5 * Math.sin(time * 16);
    this.body.x = rage * 5 * Math.sin(time * 61);
    this.face.y = -full * 5;
    for (const pupil of this.pupils) pupil.rotation = 0.05 * Math.sin(time * 30) * rage;
    this.puppet.bend((p, to) => {
      const swell = p.belly * full;
      to.x = p.x + (p.x - 185) * 0.055 * swell + p.feather * 4 * Math.sin(time * 1.7);
      to.y = p.y - 7 * swell * ramp(330, 160, p.y) - 5 * full * p.head + p.feather * (3 * Math.sin(time * 2.3) - 6 * full);
    });
    for (const z of this.zs) {
      z.age += dt;
      if (!this.asleep || z.age < 0 || z.age > 2.6) {
        z.text.alpha = 0;
        continue;
      }
      const k = z.age / 2.6;
      z.text.position.set(-20 - 26 * Math.sin(z.age * 2.6) - k * 50, -500 - k * 170);
      z.text.scale.set(0.4 + k * 0.85);
      z.text.rotation = 0.25 * Math.sin(z.age * 2.2);
      z.text.alpha = Math.min(1, k * 6, (1 - k) * 2.5);
    }
  }
}
