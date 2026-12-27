import { Container, Sprite, type Texture, type BLEND_MODES } from 'pixi.js';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Seconds. */
  life: number;
  scale: number;
  endScale?: number;
  alpha?: number;
  gravity?: number;
  drag?: number;
  rotation?: number;
  spin?: number;
  /** Side-to-side drift in pixels, for leaves and embers. */
  sway?: number;
  tint?: number;
  blend?: BLEND_MODES;
}

interface Live extends Particle {
  sprite: Sprite;
  age: number;
  phase: number;
}

/** Small pooled emitter: leaves, sparks, dust and debris all go through it. */
export class Particles extends Container {
  private live: Live[] = [];
  private pool: Sprite[] = [];

  spawn(texture: Texture, p: Particle) {
    const sprite = this.pool.pop() ?? this.addChild(new Sprite({ anchor: 0.5 }));
    sprite.texture = texture;
    sprite.visible = true;
    sprite.tint = p.tint ?? 0xffffff;
    sprite.blendMode = p.blend ?? 'normal';
    this.live.push({ ...p, sprite, age: 0, phase: Math.random() * Math.PI * 2 });
  }

  clear() {
    for (const p of this.live) p.age = p.life;
    this.update(0);
  }

  update(dt: number) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i]!;
      p.age += dt;
      const t = p.age / p.life;
      if (t >= 1) {
        p.sprite.visible = false;
        this.pool.push(p.sprite);
        this.live.splice(i, 1);
        continue;
      }
      const drag = Math.exp(-(p.drag ?? 0) * dt);
      p.vx *= drag;
      p.vy = p.vy * drag + (p.gravity ?? 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.sprite.position.set(p.x + Math.sin(p.phase + p.age * 2.2) * (p.sway ?? 0), p.y);
      p.sprite.rotation = (p.rotation ?? 0) + (p.spin ?? 0) * p.age;
      p.sprite.scale.set(p.scale + ((p.endScale ?? p.scale) - p.scale) * t);
      p.sprite.alpha = (p.alpha ?? 1) * Math.min(1, t * 10, (1 - t) * 3);
    }
  }
}
