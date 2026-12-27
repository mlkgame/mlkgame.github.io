import gsap from 'gsap';
import { Application, Assets, Container, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import { Particles } from '../../engine/particles';
import { leaf, shard, softSpot, verticalFade } from '../../engine/textures';
import { HOUSE, LAYERS, SCENE } from './config';

const NIGHT = '#15172f';
/** Bottom of the hanging house above the spot where it will land. */
const HANG = 235;
const HOUSE_HEIGHT = 290;
/** From the crane's pivot to the floor of the house it carries. */
const CABLE = 700;
/** A lantern or cloth hanging from a house: a damped pendulum driven by how its hook moves. */
interface Pendant {
  sprite: Sprite;
  house: Container;
  angle: number;
  speed: number;
  hook: { x: number; v: number } | null;
  /** 1 swings freely, less is stiffer. */
  give: number;
}

const pick = <T>(items: T[]) => items[Math.floor(Math.random() * items.length)]!;
const rand = (min: number, max: number) => min + Math.random() * (max - min);

export class SumoScene {
  readonly app = new Application();
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** Called on the frame a house hits something, for sound. */
  onImpact?: (landed: boolean) => void;

  /** Everything painted: moves with the camera. Units are scene.png pixels. */
  private world = new Container();
  private tower = new Container();
  private crane = new Container();
  private rope = new Graphics();
  private back = new Particles();
  private front = new Particles();
  private lights: { sprite: Sprite; base: number; seed: number }[] = [];
  private fog: Sprite[] = [];
  private tag = new Container();
  private tagX!: Text;
  private tagValue!: Text;
  private flash = new Graphics();
  private houses: Container[] = [];
  private pendants: Pendant[] = [];
  private swinging: { sprite: Sprite; angle: number; seed: number }[] = [];

  private spot!: Texture;
  private houseArt!: Texture[];
  private leaves!: Texture[];
  private shards!: Texture[];

  private camera = { y: 0, shake: 0 };
  private sway = { impulse: 0 };
  private time = 0;
  private leafTimer = 0;
  private viewScale = 1;

  async init(host: HTMLElement) {
    await this.app.init({
      resizeTo: host,
      background: NIGHT,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(devicePixelRatio, 2),
      preference: 'webgl',
    });
    this.app.canvas.setAttribute('aria-hidden', 'true');
    host.append(this.app.canvas);

    // The page lives in games/sumo-stack/, the assets at the site root.
    const assets = new URL('../../assets/', location.href).href;
    const large = devicePixelRatio > 1 && Math.min(screen.width, screen.height) > 600;
    await Assets.init({ basePath: assets, manifest: assets + 'manifest.json', texturePreference: { resolution: large ? 2 : 1 } });
    await Assets.loadBundle('sumo');
    this.spot = softSpot();
    this.houseArt = [this.art('house')!, ...this.variants('house', () => [])];
    this.leaves = this.variants('leaf', () => [leaf()]);
    this.shards = this.variants('shard', () => ['#8e1f1a', '#39414f', '#5a3423', '#d9a441'].map(shard));

    this.build();
    this.app.renderer.on('resize', () => this.layout());
    this.layout();
    this.app.ticker.add(({ deltaMS }) => this.update(Math.min(deltaMS, 50) / 1000));
  }

  private art(name: string): Texture | undefined {
    return Assets.cache.has(name) ? Assets.get(name) : undefined;
  }

  /** Painted variants name_1, name_2 and so on, or the stand-ins while there are none. */
  private variants(name: string, standIn: () => Texture[]): Texture[] {
    const found = Array.from({ length: 12 }, (_, i) => this.art(`${name}_${i + 1}`)).filter((t) => t !== undefined);
    return found.length ? found : standIn();
  }

  private addLayers() {
    const { width, height } = SCENE;
    if (!this.art('yard')) this.world.addChild(new Sprite({ texture: this.art('scene')!, width, height }));
    for (const { name, swing } of LAYERS) {
      const texture = this.art(name);
      if (!texture) continue;
      const sprite = this.world.addChild(new Sprite({ texture }));
      // The sky is taller than the scene: it lines up with the bottom edge.
      sprite.scale.set(width / texture.width);
      if (name === 'sky') sprite.y = height - sprite.height;
      if (swing) {
        sprite.pivot.set(swing.x / sprite.scale.x, swing.y / sprite.scale.y);
        sprite.position.set(swing.x, swing.y);
        this.swinging.push({ sprite, angle: swing.angle, seed: Math.random() * 10 });
      }
    }
  }

  private build() {
    const { width, height, centerX, towerY } = SCENE;
    const scene = this.art('scene')!;
    const sky = new Graphics().rect(-width, -9000, width * 3, 9000).fill(NIGHT);
    this.world.addChild(sky);
    // A flat painting ends at y = 0; its mirror image fades into the night sky above it.
    if (!this.art('sky')) {
      const mirror = new Sprite({ texture: scene, width, height });
      mirror.scale.y *= -1;
      const fade = new Sprite({ texture: verticalFade(NIGHT, 'rgba(21,23,47,0)'), x: 0, y: -330, width, height: 330 });
      this.world.addChild(mirror, new Graphics().rect(0, -height, width, height - 330).fill(NIGHT), fade);
    }
    const stars = new Graphics();
    for (let i = 0; i < 420; i++) stars.circle(rand(0, width), rand(-6400, -260), rand(0.8, 2.6)).fill({ color: 0xfff1d6, alpha: rand(0.2, 0.9) });

    this.world.addChild(stars);
    for (let i = 0; i < 14; i++) this.addFog(rand(0, width), -600 - i * 420, rand(6, 11), 0.13, 0x6b5f9a);
    this.addLayers();
    for (const x of [300, 900, 1500]) this.addFog(x, 830, 7, 0.16, 0xb9b0dc);

    for (const f of SCENE.fires) {
      this.addLight(f.x, f.y, 5 * f.size, 0.55, 0xff8a2a);
      this.addLight(f.x, f.y + 330 * f.size, 4 * f.size, 0.22, 0xff7a20);
    }
    for (const l of SCENE.lanterns) this.addLight(l.x, l.y, 2.6 * l.size, 0.35, 0xffc266);

    this.tower.position.set(centerX, towerY);
    if (this.art('sumo')) this.tower.addChild(this.makeHouse()).y = SCENE.handsY - towerY;
    this.crane.addChild(this.rope);
    const hook = this.art('hook');
    if (hook) this.crane.addChild(new Sprite({ texture: hook, anchor: { x: 0.5, y: 1 }, y: CABLE - HOUSE_HEIGHT - 65 }));
    this.crane.visible = false;
    const sign = (fontSize: number) =>
      new Text({
        anchor: { x: 0, y: 1 },
        resolution: 2,
        style: { fontFamily: 'Bungee', fontSize, fill: '#fff', stroke: { color: '#c8060c', width: 16, join: 'round' } },
      });
    this.tagX = this.tag.addChild(sign(40));
    this.tagValue = this.tag.addChild(sign(66));
    this.tagX.text = 'x';
    this.tagX.y = -9;
    this.tag.visible = false;
    this.world.addChild(this.back, this.tower, this.crane, this.front, this.tag);
    this.flash.rect(0, 0, 1, 1).fill(0xff2a1a);
    this.flash.alpha = 0;
    this.app.stage.addChild(this.world, this.flash);
  }

  private addLight(x: number, y: number, scale: number, base: number, tint: number) {
    const sprite = this.world.addChild(new Sprite({ texture: this.spot, anchor: 0.5, x, y, scale, tint, blendMode: 'add', alpha: base }));
    this.lights.push({ sprite, base, seed: Math.random() * 100 });
  }

  private addFog(x: number, y: number, scale: number, alpha: number, tint: number) {
    const sprite = this.world.addChild(new Sprite({ texture: this.spot, anchor: 0.5, x, y, alpha, tint }));
    sprite.scale.set(scale, scale * 0.28);
    this.fog.push(sprite);
  }

  private layout() {
    const { width, height } = this.app.screen;
    this.viewScale = Math.max(height / SCENE.height, width / SCENE.width);
    this.world.scale.set(this.viewScale);
    this.flash.scale.set(width, height);
  }

  private update(dt: number) {
    this.time += dt;
    const { time, camera, viewScale } = this;
    const { width, height } = this.app.screen;
    const shake = this.calm ? 0 : camera.shake;
    this.world.position.set(
      width / 2 - SCENE.centerX * viewScale + rand(-1, 1) * shake * viewScale,
      height - (SCENE.height - camera.y) * viewScale + rand(-1, 1) * shake * viewScale,
    );

    for (const { sprite, base, seed } of this.lights) {
      const t = time + seed;
      sprite.alpha = base * (0.82 + 0.1 * Math.sin(t * 9.1) + 0.08 * Math.sin(t * 23.7) + 0.08 * Math.sin(t * 3.3));
    }
    this.fog.forEach((f, i) => (f.x += Math.sin(time * 0.12 + i * 1.7) * 14 * dt));

    // The higher the floor, the more the tower leans.
    const lean = (this.calm ? 0.2 : 1) * (Math.sin(time * 1.3) * 0.0025 + this.sway.impulse * Math.sin(time * 11) * 0.012);
    this.houses.forEach((h, i) => {
      h.rotation = lean * (i + 1) * 0.7;
      h.x = h.label ? Number(h.label) + lean * SCENE.floor * i * (i + 1) * 0.35 : h.x;
    });

    for (const { sprite, angle, seed } of this.swinging) {
      const t = time + seed;
      sprite.rotation = (this.calm ? 0.3 : 1) * angle * (Math.sin(t * 1.1) + 0.5 * Math.sin(t * 2.7));
    }
    this.swingPendants(dt);

    this.spawnAmbient(dt);
    this.back.update(dt);
    this.front.update(dt);
  }

  private spawnAmbient(dt: number) {
    const top = -this.camera.y;
    this.leafTimer -= dt;
    if (this.leafTimer <= 0) {
      this.leafTimer = this.calm ? 1.4 : rand(0.12, 0.4);
      const near = Math.random() < 0.3;
      (near ? this.front : this.back).spawn(pick(this.leaves), {
        x: rand(100, 1500), y: top - 30, vx: rand(20, 90), vy: rand(70, 130) * (near ? 1.5 : 1),
        life: 10, scale: near ? rand(0.7, 1.1) : rand(0.3, 0.6), rotation: rand(0, 6), spin: rand(-2, 2), sway: rand(15, 45),
      });
    }
    if (this.camera.y > 700) return;
    for (const f of SCENE.fires) {
      if (Math.random() < dt * 9 * f.size) this.spark(f.x + rand(-45, 45) * f.size, f.y - 20, f.size);
    }
  }

  private spark(x: number, y: number, size: number) {
    this.back.spawn(this.spot, {
      x, y, vx: rand(-15, 40), vy: rand(-170, -80), life: rand(0.8, 2), scale: 0.09 * size + 0.03, endScale: 0.02,
      sway: 10, tint: 0xffa040, blend: 'add',
    });
  }

  private floorY(step: number) {
    return SCENE.towerY - (step - 1) * SCENE.floor;
  }

  /** Camera height that leaves room for the house hanging above floor `step`. */
  private cameraFor(step: number) {
    return Math.max(0, HANG + HOUSE_HEIGHT + 25 - this.floorY(step));
  }

  private swingPendants(dt: number) {
    this.pendants = this.pendants.filter((p) => !p.house.destroyed);
    if (!dt) return;
    for (const p of this.pendants) {
      const turn = p.house.rotation + (p.house.parent === this.crane ? this.crane.rotation : 0);
      const { x } = this.world.toLocal(p.sprite.position, p.house);
      const v = p.hook ? (x - p.hook.x) / dt : 0;
      const push = p.hook ? Math.max(-9000, Math.min(9000, (v - p.hook.v) / dt)) : 0;
      p.hook = { x, v };
      const wind = Math.sin(this.time * 1.7 + p.sprite.x) * 1.6;
      p.speed += (-70 * Math.sin(p.angle) - 3.2 * p.speed - push * 0.012 + wind) * dt;
      p.angle = Math.max(-1.1, Math.min(1.1, p.angle + p.speed * dt));
      // The pendant hangs straight down in the world whatever the house does.
      p.sprite.rotation = (p.angle - turn) * p.give;
    }
  }

  private makeHouse() {
    const house = new Container();
    house.addChild(new Sprite({ texture: pick(this.houseArt), anchor: { x: 0.4964, y: 1 } }));
    const glow = new Sprite({ texture: this.spot, anchor: 0.5, y: -110, tint: 0xffb050, blendMode: 'add', alpha: 0.22 });
    glow.scale.set(4.4, 1.7);
    house.addChild(glow);
    const hang = (name: string, { x, y }: { x: number; y: number }, give: number) => {
      const texture = this.art(name);
      if (!texture) return;
      const sprite = house.addChild(new Sprite({ texture, anchor: { x: 0.5, y: 0 }, x, y }));
      this.pendants.push({ sprite, house, angle: 0, speed: 0, hook: null, give });
    };
    hang('house_cloth', HOUSE.cloth, 0.3);
    for (const spot of HOUSE.lanterns) hang('house_lantern', spot, 1);
    return house;
  }

  /** Plays one drop: the crane brings a house, lets go, and it lands or brings the tower down. */
  async drop(step: number, landed: boolean) {
    const target = this.floorY(step);
    const length = CABLE;
    const house = this.makeHouse();
    house.y = length;
    this.rope.clear()
      .moveTo(0, -600).lineTo(0, length - HOUSE_HEIGHT - 70).stroke({ width: 7, color: 0x2c2523 })
      .moveTo(0, length - HOUSE_HEIGHT - 70).lineTo(-140, length - 235).moveTo(0, length - HOUSE_HEIGHT - 70).lineTo(140, length - 235)
      .stroke({ width: 8, color: 0xd6a354 })
      .circle(0, length - HOUSE_HEIGHT - 78, 13).stroke({ width: 8, color: 0x4a4140 });
    this.crane.addChild(house);
    this.crane.visible = true;

    const pivotY = target - HANG - length;
    const side = Math.random() < 0.5 ? -1 : 1;
    this.crane.position.set(SCENE.centerX, pivotY - 520);
    this.crane.rotation = 0.13 * side;

    await gsap.timeline()
      .to(this.camera, { y: this.cameraFor(step), duration: 0.45, ease: 'power2.out' }, 0)
      .to(this.crane, { y: pivotY, duration: 0.55, ease: 'back.out(1.2)' }, 0)
      .to(this.crane, { rotation: -0.1 * side, duration: 0.5, ease: 'sine.inOut' }, 0.15)
      .to(this.crane, { rotation: landed ? 0 : 0.17 * side, duration: landed ? 0.28 : 0.42, ease: landed ? 'sine.in' : 'sine.out' });

    // Let go: the house leaves the crane and falls in world space.
    const angle = this.crane.rotation;
    const x = -Math.sin(angle) * length;
    const y = pivotY + Math.cos(angle) * length - SCENE.towerY;
    this.tower.addChild(house);
    house.position.set(x, y);
    house.rotation = angle;
    gsap.to(this.crane, { y: pivotY - 700, duration: 0.5, ease: 'power2.in', onComplete: () => void (this.crane.visible = false) });

    if (landed) await this.land(house, step, x);
    else await this.collapse(house, step, x);
  }

  private async land(house: Container, step: number, x: number) {
    const restX = x + rand(-9, 9);
    const y = -(step - 1) * SCENE.floor;
    await gsap.timeline()
      .to(house, { y, x: restX, duration: 0.34, ease: 'power2.in' }, 0)
      .to(house, { rotation: 0, duration: 0.34 }, 0);
    house.label = String(restX);
    this.houses.push(house);
    this.onImpact?.(true);
    for (const p of this.pendants) p.speed += rand(-1, 1) * (p.house === house ? 6 : 2);
    this.impact(SCENE.centerX + restX, this.floorY(step), 1);
    gsap.timeline()
      .to(house.scale, { x: 1.05, y: 0.92, duration: 0.07 })
      .to(house.scale, { x: 1, y: 1, duration: 0.45, ease: 'elastic.out(1, 0.4)' });
    gsap.fromTo(this.sway, { impulse: 1 }, { impulse: 0, duration: 1.1, ease: 'power2.out', overwrite: true });
    gsap.to(this.camera, { y: Math.max(0, HOUSE_HEIGHT + 110 - this.floorY(step)), duration: 0.8, delay: 0.12, ease: 'power2.inOut' });
  }

  private impact(x: number, y: number, power: number) {
    gsap.fromTo(this.camera, { shake: 9 * power }, { shake: 0, duration: 0.35 * power, overwrite: 'auto' });
    for (let i = 0; i < 22 * power; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      this.front.spawn(this.spot, {
        x: x + side * rand(60, 215), y: y + rand(-8, 8), vx: side * rand(60, 330), vy: rand(-90, 10), drag: 2.4,
        life: rand(0.5, 1.2), scale: rand(0.2, 0.5), endScale: rand(0.8, 1.5), alpha: 0.34, tint: 0xd9c9c0,
      });
    }
    for (let i = 0; i < 16 * power; i++) {
      this.front.spawn(this.spot, {
        x: x + rand(-215, 215), y, vx: rand(-260, 260), vy: rand(-420, -120), gravity: 900, life: rand(0.4, 0.9),
        scale: 0.13, endScale: 0.03, tint: 0xffc25a, blend: 'add',
      });
    }
  }

  private async collapse(house: Container, step: number, x: number) {
    const side = Math.sign(x) || 1;
    const top = -(step - 1) * SCENE.floor;
    this.tag.visible = false;
    await gsap.to(house, { y: top + 6, x: side * 235, duration: 0.36, ease: 'power2.in' });

    this.onImpact?.(false);
    const falling = [house, ...this.houses.splice(-3).reverse()];
    this.debris(SCENE.centerX + side * 130, SCENE.towerY + top);
    gsap.fromTo(this.flash, { alpha: 0.5 }, { alpha: 0, duration: 0.7 });
    this.impact(SCENE.centerX + side * 120, SCENE.towerY + top, 2.2);

    // A beat of slow motion on the hit, then everything goes.
    const fall = gsap.timeline({ timeScale: 0.35 });
    gsap.to(fall, { timeScale: 1, duration: 0.5, ease: 'power2.in' });
    falling.forEach((h, i) => {
      h.label = '';
      const at = i * 0.09;
      const dir = i === 0 ? side : -side * (i % 2 ? 1 : -1);
      fall
        .to(h, { x: h.x + dir * rand(380, 620), duration: 1.1, ease: 'none' }, at)
        .to(h, { y: h.y - rand(40, 90), duration: 0.22, ease: 'power2.out' }, at)
        .to(h, { y: h.y + 1500, duration: 0.88, ease: 'power2.in' }, at + 0.22)
        .to(h, { rotation: dir * rand(1.4, 2.8), duration: 1.1, ease: 'power1.in' }, at);
    });
    await fall;
    falling.forEach((h) => h.destroy({ children: true }));
  }

  private debris(x: number, y: number) {
    for (let i = 0; i < 46; i++) {
      this.front.spawn(this.shards[i % this.shards.length]!, {
        x: x + rand(-160, 160), y: y + rand(-90, 20), vx: rand(-620, 620), vy: rand(-900, -150), gravity: 1700,
        life: rand(1, 1.8), scale: rand(0.4, 1.2), rotation: rand(0, 6), spin: rand(-14, 14),
      });
    }
  }

  /** Multiplier sign that pops up beside the floor that just landed. */
  showMultiplier(step: number, multiplier: number) {
    const visible = this.app.screen.width / this.viewScale / 2;
    this.tagValue.text = multiplier.toFixed(2);
    this.tagValue.x = this.tagX.width - 4;
    this.tag.pivot.set(this.tag.width / 2, -this.tagValue.height / 2);
    this.tag.position.set(SCENE.centerX + Math.min(320, visible - 150), this.floorY(step) - 285);
    this.tag.rotation = 0.206;
    this.tag.visible = true;
    gsap.killTweensOf(this.tag.scale);
    gsap.fromTo(this.tag.scale, { x: 0.2, y: 0.2 }, { x: 1, y: 1, duration: 0.5, ease: 'back.out(2.6)' });
  }

  celebrate(step: number) {
    const y = this.floorY(step) - 150;
    for (let i = 0; i < 90; i++) {
      const a = rand(0, Math.PI * 2);
      const v = rand(150, 760);
      this.front.spawn(this.spot, {
        x: SCENE.centerX, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 200, gravity: 620, drag: 0.8, life: rand(0.8, 1.7),
        scale: rand(0.12, 0.3), endScale: 0.03, tint: [0xffd45a, 0xfff2c0, 0xff8a3a][i % 3]!, blend: 'add',
      });
    }
  }

  /** Clears the tower and brings the camera back to the wrestler. */
  async reset() {
    const old = this.houses.splice(0);
    this.tag.visible = false;
    await gsap.timeline()
      .to(old, { alpha: 0, duration: 0.3 }, 0)
      .to(this.camera, { y: 0, duration: 0.7, ease: 'power2.inOut' }, 0);
    old.forEach((h) => h.destroy({ children: true }));
  }
}
