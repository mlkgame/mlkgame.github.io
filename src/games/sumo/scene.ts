import gsap from 'gsap';
import { Application, Assets, Container, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import { Particles } from '../../engine/particles';
import { Pendulum } from '../../engine/pendulum';
import type { Drop } from '../../engine/round';
import { leaf, shard, softSpot, twinkle } from '../../engine/textures';
import { Banner, BLUE, GOLD, GREEN, RED } from '../../engine/banner';
import { CROOKED, HOUSES, type HouseArt, LAYERS, nextHouse, OVERLAP, OWN_HOUSE, restingPlace, SCENE } from './config';
import { GoldenLight } from './golden';
import { type Hanging, PaintedHouse } from './house';
import { Panda } from './panda';
import { Sky, type View } from './sky';
import { SPEECH } from './speech';
import { Wrestler } from './wrestler';

const NIGHT = '#15172f';
/** Bottom of the first hanging house, if it is HOUSE_HEIGHT tall, above the spot where it will land. The hook holds them all by the roof, so taller ones reach lower. */
const HANG = 165;
const HOUSE_HEIGHT = 290;
/** Room for the ropes above the hanging house. */
const HEADROOM = 95;
/** From the first landing spot to the top of the view. */
const ABOVE = HANG + HOUSE_HEIGHT + HEADROOM;
/** What stands right above the controls before the first drop: the whole podium with some of the yard, or on phones just its edge. */
const GROUND = { wide: SCENE.podiumY + 27, phone: SCENE.feetY + 40 };
/** Once the tower has begun, the last house stands right above the controls, on this much of the roof below it. */
const ROOF_SEEN = 105;
/** The crane then leaves this much more room above its house. */
const LOWER = 84;
/** Seconds a house needs to fall as far as the first one does, and no house needs less. */
const FALL = 0.34;
/** After the first landing the camera stays this long with the wrestler, to see how he takes the weight. */
const FACE = 0.3;
/** Announcements stand this far below the landing spot. */
const SIGN = 60;
/** Colours of the sparks. */
const GOLDEN = [0xffd45a, 0xfff2c0, 0xff8a3a];
const GREENS = [0x6dff5a, 0xe6ffd0, 0x1fd65a];
const REDS = [0xff5a3a, 0xffd0b0, 0xe01a1a];
const BLUES = [0x62e4ff, 0xecfbff, 0x2f9dff];
/** A house that all but falls comes down this far out and turns around the edge of the roof below. */
const EDGE = 200;
const OUT = [118, 178] as const;
/** Only one that comes down at least this far to the side can. */
const LEAN = 80;
/** What the sign says when it holds after all. */
const RELIEF = [['ALMOST FELL', 'PHEW!'], ['THAT WAS CLOSE', 'WHOA!'], ['BY A HAIR', 'SAVED!']] as const;
/** From the crane's pivot to the floor of the house it carries. */
const CABLE = 700;
/** The hook, from the crane's pivot. The house rocks around it. */
const HOOK = CABLE - HOUSE_HEIGHT - 78;
/** Top of the house below the hook. */
const ROOF = 78;
/** The crane tilts this far to each side, in radians. */
const SWING = 0.165;
/** Seconds from side to side and back. */
const PERIOD = 2.2;
/** How far to each side the middle of the house goes: beyond the edge of the tower, but on phones not out of sight. */
const REACH = 190;
/** The part of it that the tilt of the crane and the rocking of the house make. */
const ROCK = 135;

interface Lantern {
  hanging: Hanging;
  house: Container;
  pendulum: Pendulum;
}

/** A house from the crane, with the light that comes with the golden one. */
interface Floor {
  house: PaintedHouse;
  light?: GoldenLight;
}

/** Put in by vite.config.ts. */
declare const __ART_VERSION__: string;

const pick = <T>(items: T[]) => items[Math.floor(Math.random() * items.length)]!;
const rand = (min: number, max: number) => min + Math.random() * (max - min);

export class SumoScene {
  readonly app = new Application();
  private stillness = false;

  /** Height in pixels the controls take at the bottom of the frame. */
  controls = () => 92;

  /** Called on the frame something can be heard. `step` is the floor it happens on. */
  onSound?: (name: 'release' | 'land' | 'crash' | 'pop' | 'stomp' | 'crane' | 'golden' | 'bonus' | 'teeter' | 'phew' | 'groan' | 'laugh', step: number) => void;
  /** The wrestler says this one of SPEECH, or falls silent halfway. `near` is 0 when the camera is far above him, 1 when he is in full view. */
  onTalk?: (phrase: number | null, near: number) => void;

  /** Called now and then with the strength of the blizzard and of space, from 0 to 1. */
  onWeather?: (storm: number, space: number) => void;
  /** A big announcement appears or is gone. */
  onSign?: (shown: boolean) => void;
  /** How much of the art has arrived, 0 to 1. */
  onProgress?: (share: number) => void;

  /** Everything painted: moves with the camera. Units are scene.png pixels. */
  private world = new Container();
  /** The yard and the sky. Frames wider than the painting enlarge it around the wrestler's feet, so that it always reaches both sides. */
  private painting = new Container();
  private tower = new Container();
  private wrestler!: Wrestler;
  private panda!: Panda;
  private crane = new Container();
  /** Hook, ropes and house: rocks on the crane's cable. */
  private load = new Container();
  private loadPendulum = new Pendulum(210, 1.4);
  private hanging: Floor | null = null;
  /** Resolves once the crane holds the next house and is in place. */
  private loaded: Promise<unknown> = Promise.resolve();
  /** The floor the crane is hanging over. */
  private next = 1;
  private back = new Particles();
  private front = new Particles();
  private lights: { sprite: Sprite; base: number; seed: number }[] = [];
  private fog: Sprite[] = [];
  private tag = new Container();
  private tagX!: Text;
  private tagValue!: Text;
  private flash = new Graphics();
  /** Landed houses from the bottom up; `x` and `tilt` are how each stands when the tower is still. */
  private houses: { view: PaintedHouse; x: number; tilt: number }[] = [];
  /** How far above the first landing spot each floor begins; the last one is where the next house will stand. */
  private levels = [0];
  private painted: Floor[] = [];
  private lastArt = '';
  private sky!: Sky;
  private bonus!: Banner;
  private prize!: Banner;
  private fallen!: Banner;
  private saved!: Banner;
  private star!: Texture;
  private weatherIn = 0;
  /** Tower height in floors, eased so that a new floor does not jolt the sway. */
  private tall = 0;
  private lanterns: Lantern[] = [];
  private swinging: { sprite: Sprite; angle: number; seed: number }[] = [];

  private spot!: Texture;
  private leaves!: Texture[];
  private shards!: Texture[];

  /** `look` is how far the player has scrolled down from the top of the tower. */
  private camera = { y: 0, look: 0, shake: 0 };
  /** `lean` is how far the top of the tower is pulled to one side. */
  private sway = { impulse: 0, lean: 0 };
  private time = 0;
  private leafTimer = 0;
  private viewScale = 1;
  /** Scene units between the top of the view and the controls. */
  private room = 0;
  /** The round has ended with a prize. */
  private won = false;
  /** The view is on its way back by itself: the player cannot scroll until it is there. */
  private returning = false;

  /** Animation off: nothing sways, flickers or flies, and houses are simply there. */
  get still() {
    return this.stillness;
  }

  set still(on: boolean) {
    this.stillness = on;
    // Moves still run in order, only too fast to see.
    gsap.globalTimeline.timeScale(on ? 25 : 1);
    if (on) {
      this.back.clear();
      this.front.clear();
    }
    if (this.tag.visible) this.beat();
  }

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
    await Assets.init({ basePath: assets, manifest: `${assets}manifest.json?v=${__ART_VERSION__}`, texturePreference: { resolution: large ? 2 : 1 } });
    await Assets.loadBundle('sumo', (share) => this.onProgress?.(share));
    this.spot = softSpot();
    this.star = twinkle();
    this.leaves = this.variants('leaf', () => [leaf()]);
    this.shards = this.variants('shard', () => ['#8e1f1a', '#39414f', '#5a3423', '#d9a441'].map(shard));

    this.build();
    this.app.renderer.on('resize', () => this.layout());
    this.layout();
    // The frame can change its height while the window stays the same, and Pixi watches only the window.
    new ResizeObserver(() => {
      const { width, height } = this.app.screen;
      if (host.clientWidth !== Math.round(width) || host.clientHeight !== Math.round(height)) this.app.resize();
    }).observe(host);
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

  private addLayers(to: Container) {
    const { width, height } = SCENE;
    for (const { name, swing } of LAYERS) {
      const texture = this.art(name);
      if (!texture) continue;
      const sprite = to.addChild(new Sprite({ texture }));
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
    const { width, centerX, towerY } = SCENE;
    this.world.addChild(new Graphics().rect(-width, -12000, width * 3, 12000).fill(NIGHT));
    const { painting } = this;
    painting.pivot.set(centerX, SCENE.feetY);
    painting.position.copyFrom(painting.pivot);
    this.world.addChild(painting);
    painting.addChild(this.backdrop());
    this.sky = new Sky(this.spot, this.star, this.art('sky_long')!);
    painting.addChild(this.sky.back);
    this.world.addChild(this.sky.wind);
    this.addLayers(painting);
    this.addPanda();
    for (let i = 0; i < 5; i++) this.addFog(rand(0, width), -500 - i * 380, rand(6, 11), 0.13, 0x6b5f9a);
    for (const x of [300, 900, 1500]) this.addFog(x, 830, 7, 0.16, 0xb9b0dc);

    for (const f of SCENE.fires) {
      this.addLight(f.x, f.y, 5 * f.size, 0.55, 0xff8a2a);
      this.addLight(f.x, f.y + 330 * f.size, 4 * f.size, 0.22, 0xff7a20);
    }
    for (const l of SCENE.lanterns) this.addLight(l.x, l.y, 2.6 * l.size, 0.35, 0xffc266);

    this.tower.position.set(centerX, towerY);
    // The house in the wrestler's hands covers the bottom edge of the first dropped one.
    this.tower.addChild(this.makeHouse(HOUSES.find((h) => h.name === OWN_HOUSE)!).house).y = SCENE.handsY - towerY;
    this.wrestler = new Wrestler(this.art('sumo')!, SCENE.sumo.width, this.spot);
    this.wrestler.view.x = SCENE.sumo.x - centerX;
    this.wrestler.onStomp = (side) => {
      this.dust(centerX + side * 165, SCENE.feetY, 0.5);
      this.onSound?.('stomp', 0);
      if (!this.panda.jolt()) return;
      this.wrestler.laugh();
      this.onSound?.('laugh', 0);
    };
    this.wrestler.onTalk = (phrase) => {
      this.onTalk?.(phrase, this.near);
      if (phrase !== null) this.panda.listen(SPEECH[phrase]!.mood);
    };
    this.tower.addChild(this.wrestler.view);
    this.standWrestler();
    const shadow = new Sprite({ texture: this.spot, anchor: 0.5, x: SCENE.sumo.x + SCENE.sumo.width / 2, y: SCENE.feetY - 2, tint: 0, alpha: 0.75 });
    shadow.scale.set(3.6, 0.26);
    this.world.addChild(shadow);
    this.buildCrane();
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
    this.bonus = new Banner(this.spot, GOLD, 'GOLDEN HOUSE', 'x2');
    this.prize = new Banner(this.spot, GREEN, 'YOU WON', '', 140);
    this.fallen = new Banner(this.spot, RED, 'THE TOWER', 'FELL');
    this.saved = new Banner(this.spot, BLUE, '', '', 150);
    for (const banner of [this.bonus, this.prize, this.fallen, this.saved]) banner.onShown = (shown) => this.onSign?.(shown);
    this.world.addChild(this.back, this.crane, this.tower, this.sky.veil, this.front, this.tag, this.bonus, this.saved);
    this.flash.rect(0, 0, 1, 1).fill(0xffffff);
    this.flash.alpha = 0;
    this.app.stage.addChild(this.world, this.flash, this.prize, this.fallen);
  }

  /** The painted yard and the wet pavement below it. */
  private backdrop() {
    const { width, height } = SCENE;
    const scene = this.art('scene')!;
    const all = new Container();
    // Phones see a little below the painting: the pavement goes on as its own reflection.
    const floor = new Sprite({ texture: this.art('yard') ?? scene, y: height * 2, width, height, tint: 0x9a94a8 });
    floor.scale.y *= -1;
    all.addChild(floor);
    if (!this.art('yard')) all.addChild(new Sprite({ texture: scene, width, height }));
    return all;
  }

  private addPanda() {
    const { x, y, width, feet } = SCENE.panda;
    for (const foot of feet) {
      const shadow = this.painting.addChild(new Sprite({ texture: this.spot, anchor: 0.5, ...foot, tint: 0, alpha: 0.7 }));
      shadow.scale.set(0.62, 0.11);
    }
    this.panda = new Panda(this.art('panda')!, width);
    this.panda.view.position.set(x, y);
    this.painting.addChild(this.panda.view);
  }

  /** The palms carry the whole tower, so it follows them while the feet stay where they are. */
  private standWrestler() {
    const { dip, view } = this.wrestler;
    this.tower.y = SCENE.towerY + dip;
    view.y = SCENE.sumo.y - this.tower.y;
  }

  private buildCrane() {
    const rope = new Graphics()
      .moveTo(0, -600).lineTo(0, HOOK).stroke({ width: 7, color: 0x2c2523 });
    this.load.y = HOOK;
    this.load.addChild(
      new Graphics()
        .moveTo(0, 8).lineTo(-140, ROOF + 95).moveTo(0, 8).lineTo(140, ROOF + 95).stroke({ width: 8, color: 0xd6a354 })
        .circle(0, 0, 13).stroke({ width: 8, color: 0x4a4140 }),
    );
    const hook = this.art('hook');
    if (hook) this.load.addChild(new Sprite({ texture: hook, anchor: { x: 0.5, y: 1 }, y: 13 }));
    this.crane.addChild(rope, this.load);
    this.crane.position.set(SCENE.centerX, this.craneFor(1));
    this.hangHouse();
  }

  private hangHouse(golden = false) {
    const art = nextHouse(golden, this.lastArt);
    this.lastArt = art.name;
    this.hanging = this.makeHouse(art);
    this.load.addChild(this.hanging.house).y = ROOF + this.hanging.house.art.height;
  }

  private addLight(x: number, y: number, scale: number, base: number, tint: number) {
    const sprite = this.painting.addChild(new Sprite({ texture: this.spot, anchor: 0.5, x, y, scale, tint, blendMode: 'add', alpha: base }));
    this.lights.push({ sprite, base, seed: Math.random() * 100 });
  }

  private addFog(x: number, y: number, scale: number, alpha: number, tint: number) {
    const sprite = this.painting.addChild(new Sprite({ texture: this.spot, anchor: 0.5, x, y, alpha, tint }));
    sprite.scale.set(scale, scale * 0.28);
    this.fog.push(sprite);
  }

  private layout() {
    const { width, height } = this.app.screen;
    const ground = matchMedia('(max-width: 860px)').matches ? GROUND.phone : GROUND.wide;
    this.room = ground - SCENE.towerY + ABOVE;
    this.viewScale = (height - this.controls()) / this.room;
    this.world.scale.set(this.viewScale);
    // The right side of the painting is the nearer one. A little is left over for the shaking.
    this.painting.scale.set(Math.max(1, (width / 2 / this.viewScale + 14) / (SCENE.width - SCENE.centerX)));
    this.flash.scale.set(width, height);
    for (const banner of [this.prize, this.fallen]) {
      banner.scale.set(this.viewScale);
      banner.position.set(width / 2, (ABOVE + SIGN) * this.viewScale);
    }
    gsap.killTweensOf(this.camera, 'y');
    this.camera.y = this.cameraFor(this.next);
  }

  /** How close the camera is to the wrestler, from 0 to 1. */
  get near() {
    const { camera } = this;
    return 1 - Math.max(0, Math.min(1, (camera.y - this.cameraFor(1) - camera.look) / 900));
  }

  /** Gusts: calm spells and stronger pushes, shared by everything that hangs. */
  private wind(offset: number) {
    const t = this.time + offset;
    const gust = 0.55 + 0.45 * Math.sin(t * 0.43) * Math.sin(t * 0.17 + 1);
    if (this.still) return 0;
    const { storm, space } = this.sky;
    return (1 + 1.5 * storm) * (1 - 0.85 * space) * gust * (Math.sin(t * 1.9) + 0.45 * Math.sin(t * 3.7) + 0.35);
  }

  private update(dt: number) {
    // The clock of everything that moves on its own.
    const flow = this.still ? 0 : dt;
    this.time += flow;
    const { time, camera, viewScale } = this;
    const { width, height } = this.app.screen;
    const shake = this.still ? 0 : camera.shake;
    this.world.position.set(
      width / 2 - SCENE.centerX * viewScale + rand(-1, 1) * shake * viewScale,
      height - (SCENE.height - camera.y + camera.look) * viewScale + rand(-1, 1) * shake * viewScale,
    );

    for (const { sprite, base, seed } of this.lights) {
      const t = time + seed;
      sprite.alpha = base * (0.82 + 0.1 * Math.sin(t * 9.1) + 0.08 * Math.sin(t * 23.7) + 0.08 * Math.sin(t * 3.3));
    }
    this.watchSky(flow);
    this.fog.forEach((f, i) => (f.x += Math.sin(time * 0.12 + i * 1.7) * 14 * flow));

    if (this.still) {
      this.wrestler.rest();
      this.panda.rest();
    } else {
      this.wrestler.strict = this.panda.asleep;
      this.wrestler.update(dt, this.wind(0), this.houses.length);
      this.panda.update(dt, this.wind(SCENE.panda.x * 0.002));
    }
    this.standWrestler();
    this.swayTower(dt);
    for (const { sprite, angle, seed } of this.swinging) {
      sprite.rotation = angle * this.wind(seed * 0.12);
    }
    this.swingCrane(dt);
    this.swingLanterns(dt);
    this.moveHouses(dt);

    this.spawnAmbient(dt);
    this.back.update(dt);
    this.front.update(dt);
  }

  /** What the frame shows, in scene units. */
  private get view(): View {
    const { viewScale, world, app } = this;
    return { left: -world.x / viewScale, top: -world.y / viewScale, width: app.screen.width / viewScale, height: app.screen.height / viewScale };
  }

  private watchSky(flow: number) {
    const { camera, sky } = this;
    sky.update(camera.y - camera.look - this.cameraFor(1), this.painting.scale.x, this.view, flow, this.time, this.back, this.front);
    this.weatherIn -= flow;
    if (this.weatherIn > 0) return;
    this.weatherIn = 0.25;
    this.onWeather?.(sky.storm, sky.space);
  }

  private spawnAmbient(dt: number) {
    if (this.still) return;
    const { top } = this.view;
    // Maple leaves do not get as far as the snow.
    this.leafTimer -= dt * (1 - this.sky.height);
    if (this.leafTimer <= 0) {
      this.leafTimer = rand(0.12, 0.4);
      const near = Math.random() < 0.3;
      (near ? this.front : this.back).spawn(pick(this.leaves), {
        x: rand(100, 1500), y: top - 30, vx: rand(20, 90), vy: rand(70, 130) * (near ? 1.5 : 1),
        life: 10, scale: near ? rand(0.7, 1.1) : rand(0.3, 0.6), rotation: rand(0, 6), spin: rand(-2, 2), sway: rand(15, 45),
      });
    }
    if (top < -700) return;
    for (const f of SCENE.fires) {
      if (Math.random() > dt * 9 * f.size) continue;
      const { pivot, scale } = this.painting;
      this.spark(pivot.x + (f.x + rand(-45, 45) * f.size - pivot.x) * scale.x, pivot.y + (f.y - 20 - pivot.y) * scale.y, f.size * scale.x);
    }
  }

  private spark(x: number, y: number, size: number) {
    this.back.spawn(this.spot, {
      x, y, vx: rand(-15, 40), vy: rand(-170, -80), life: rand(0.8, 2), scale: 0.09 * size + 0.03, endScale: 0.02,
      sway: 10, tint: 0xffa040, blend: 'add',
    });
  }

  private floorY(step: number) {
    const { levels } = this;
    return SCENE.towerY - levels[Math.min(step, levels.length) - 1]!;
  }

  /** The top of the view while the house for floor `step` waits. */
  private topFor(step: number) {
    return step > 1 ? this.floorY(step - 1) + ROOF_SEEN - this.room : this.floorY(1) - ABOVE;
  }

  private cameraFor(step: number) {
    return SCENE.height - this.app.screen.height / this.viewScale - this.topFor(step);
  }

  private craneFor(step: number) {
    return this.topFor(step) + HEADROOM + HOUSE_HEIGHT - CABLE + (step > 1 ? LOWER : 0);
  }

  /** How long a house falls to `y`: the higher the crane, the longer. */
  private fallTime(house: Container, y: number) {
    return FALL * Math.sqrt(Math.max(1, (y - house.y) / HANG));
  }

  /** The tower bends like a reed: the top moves most, but never far enough to miss the next house. */
  private swayTower(dt: number) {
    const { houses, time } = this;
    this.tall += (houses.length - this.tall) * Math.min(1, dt * 5);
    const tall = Math.max(1, this.tall);
    const bend = (this.still ? 0 : 1) * (this.sway.lean + Math.min(20, 1.6 * tall) * (Math.sin(time * 1.3) + this.sway.impulse * 0.7 * Math.sin(time * 11)));
    houses.forEach(({ view, x, tilt }, i) => {
      const part = Math.min(1.2, (i + 1) / tall);
      view.x = x + bend * part * part;
      view.rotation = tilt + (2 * bend * part) / (tall * SCENE.floor);
    });
  }

  private get reach() {
    return Math.min(REACH, this.app.screen.width / this.viewScale / 2 - 225);
  }

  private swingCrane(dt: number) {
    const { crane, load } = this;
    const side = this.still ? 0 : Math.sin((this.time / PERIOD) * Math.PI * 2);
    crane.rotation = -SWING * side;
    crane.x = SCENE.centerX + side * (this.reach - ROCK);
    if (this.still) load.rotation = this.loadPendulum.rest();
    if (!dt || this.still) return;
    const x = -Math.sin(crane.rotation) * HOOK;
    const y = crane.y + Math.cos(crane.rotation) * HOOK;
    load.rotation = this.loadPendulum.step(x, y, this.wind(0) * 0.25, dt) - crane.rotation;
  }

  private swingLanterns(dt: number) {
    this.lanterns = this.lanterns.filter((l) => !l.house.destroyed);
    if (!dt) return;
    for (const { hanging, house, pendulum } of this.lanterns) {
      const { x, y } = this.world.toLocal(hanging, house);
      const turn = house.parent === this.load ? this.crane.rotation + this.load.rotation + house.rotation : house.rotation;
      // A lantern hangs straight down whatever its house does.
      hanging.turn((this.still ? pendulum.rest() : pendulum.step(x, y, this.wind(hanging.x * 0.002) * 3.2, dt)) - turn);
    }
  }

  /** Bends the pictures of the houses in view and keeps the golden ones shining. */
  private moveHouses(dt: number) {
    this.painted = this.painted.filter(({ house }) => !house.destroyed);
    const { view } = this;
    for (const { house, light } of this.painted) {
      const { x, y } = this.world.toLocal({ x: 0, y: -house.art.height / 2 }, house);
      house.visible = y > view.top - 420 && y < view.top + view.height + 420;
      if (!house.visible) continue;
      house.update(this.time, this.wind(house.y * 0.001), this.still);
      const glint = light?.update(this.still ? 0 : dt, this.still);
      if (glint) this.twinkle(x, y, 5);
      // Gold dust rises off it all the time.
      if (light && !this.still && Math.random() < dt * 16) {
        this.front.spawn(this.spot, {
          x: x + rand(-250, 250), y: y + rand(-60, 170), vx: rand(-14, 14), vy: rand(-95, -40), life: rand(1, 2), sway: 8,
          scale: rand(0.07, 0.17), endScale: 0.02, tint: 0xffcf4a, blend: 'add',
        });
      }
    }
  }

  private twinkle(x: number, y: number, count: number) {
    for (let i = 0; i < count; i++) {
      this.front.spawn(this.star, {
        x: x + rand(-230, 230), y: y + rand(-160, 130), vx: 0, vy: -12, life: rand(0.5, 1.1), scale: rand(0.4, 1), endScale: 0.1,
        spin: rand(-1.5, 1.5), tint: 0xfff0b0, blend: 'add',
      });
    }
  }

  private makeHouse(art: HouseArt): Floor {
    const house = new PaintedHouse(art, (name) => this.art(name)!, this.spot);
    for (const hanging of house.hanging) this.lanterns.push({ hanging, house, pendulum: new Pendulum(hanging.length * rand(0.75, 0.95), rand(1.7, 2.3)) });
    const floor: Floor = { house };
    if (art.kind === 'golden') {
      const light = (floor.light = new GoldenLight(this.art(`house_${art.name}`)!, art.height, this.spot));
      house.addChildAt(light.behind, 0);
      house.addChild(light.over);
    }
    this.painted.push(floor);
    return floor;
  }

  /** How far down the player can look: 0 while the whole tower is in view. */
  get depth() {
    return this.camera.y - this.cameraFor(1);
  }

  /** Moves the view along the tower by screen pixels, down when positive. Returns false at the end of the way. */
  scroll(pixels: number) {
    // A drop waits for the view to come back, so nothing may stop it half-way.
    if (this.returning) return true;
    const { camera } = this;
    const look = Math.max(0, Math.min(Math.max(0, this.depth), camera.look + pixels / this.viewScale));
    if (look === camera.look) return false;
    camera.look = look;
    return true;
  }

  /** Brings the view back to the crane. */
  private async lookUp() {
    const { camera } = this;
    if (camera.look < 1) return;
    this.returning = true;
    await gsap.to(camera, { look: 0, duration: Math.min(0.9, 0.35 + camera.look / 5000), ease: 'power3.inOut' });
    this.returning = false;
  }

  /** Plays one drop: the crane lets go, and the house lands or brings the tower down. A `close` landing all but fails first, unless it is too good for that. Tells if it did. */
  async drop({ step, landed, goldenNext }: Drop, close = false) {
    this.prize.hide();
    this.fallen.hide();
    await Promise.all([this.lookUp(), this.loaded]);

    // The house leaves the crane and falls in world space, behind the floor it lands on.
    const floor = this.hanging!;
    const { house } = floor;
    const at = this.tower.toLocal(house.getGlobalPosition());
    house.rotation = this.crane.rotation + this.load.rotation;
    house.position.copyFrom(at);
    this.tower.addChildAt(house, 0);
    this.hanging = null;
    if (!this.still) {
      this.onSound?.('release', step);
      this.wrestler.brace();
      this.panda.watch();
    }
    // Without its weight the cable springs up.
    gsap.to(this.crane, { y: this.craneFor(step) - 620, duration: 0.45, ease: 'back.in(1.1)' });

    // It falls straight to where it stays. The round is decided already: an unlucky house brings the tower down from wherever it lands.
    const teeters = close && !this.still && Math.abs(at.x - (this.houses.at(-1)?.x ?? 0)) > LEAN;
    if (landed) await this.land(floor, step, this.still ? rand(-30, 30) : at.x, goldenNext, teeters);
    else await this.collapse(floor, step);
    return teeters;
  }

  /** Moves the crane and the camera to floor `step`, with a new house on the hook. */
  private reload(step: number, delay = 0, golden = false) {
    this.next = step;
    const move = async () => {
      await gsap.to(this.crane, { duration: Math.max(0.01, delay) });
      this.crane.y = Math.min(this.crane.y, this.craneFor(step) - 560);
      this.hangHouse(golden);
      if (!this.still) this.onSound?.('crane', step);
      if (golden) this.onSound?.('golden', step);
      await gsap.to(this.crane, { y: this.craneFor(step), duration: 0.5, ease: 'back.out(1.15)', overwrite: true });
      if (golden && !this.still) {
        this.wrestler.marvel();
        this.panda.marvel();
      }
    };
    this.loaded = move();
  }

  private async land({ house, light }: Floor, step: number, x: number, goldenNext: boolean, teeters: boolean) {
    const y = -this.levels[step - 1]!;
    const rest = restingPlace(x, this.houses.at(-1)?.x ?? 0);
    let touch = rest.tilt;
    if (teeters) {
      const side = Math.sign(house.x - (this.houses.at(-1)?.x ?? 0)) || 1;
      touch = rest.tilt = side * CROOKED.tilt;
      await this.teeter(house, y, side, rest);
    } else {
      // One corner touches first.
      touch += (Math.sign(rest.tilt) || 1) * 0.045;
      const duration = this.fallTime(house, y);
      await gsap.timeline()
        .to(house, { y, duration, ease: 'power2.in' }, 0)
        .to(house, { x: rest.x, duration, ease: 'power2.in' }, 0)
        .to(house, { rotation: touch, duration, ease: 'none' }, 0);
    }
    const restX = rest.x;
    const floor = { view: house, x: restX, tilt: touch };
    this.houses.push(floor);
    this.levels.push(-y + house.art.height - OVERLAP);
    light?.settle();
    this.swayTower(0);
    // Join the swaying tower from where the house touched it.
    gsap.from(floor, { x: 2 * restX - house.x, duration: 0.3, ease: 'sine.out' });
    gsap.to(floor, { tilt: rest.tilt, duration: 0.6, ease: 'elastic.out(1, 0.4)' });
    this.onSound?.('land', step);
    if (!this.still) {
      this.wrestler.hit(step);
      this.panda.approve();
      this.onSound?.('groan', step);
    }
    for (const l of this.lanterns) l.pendulum.speed += rand(-1, 1) * (l.house === house ? 7 : l.house.parent === this.tower ? 2.5 : 0);
    this.impact(SCENE.centerX + restX, this.floorY(step), 1);
    gsap.timeline()
      .to(house.scale, { x: 1.05, y: 0.92, duration: 0.07 })
      .to(house.scale, { x: 1, y: 1, duration: 0.45, ease: 'elastic.out(1, 0.4)' });
    gsap.fromTo(this.sway, { impulse: 1 }, { impulse: 0, duration: 1.1, ease: 'power2.out', overwrite: 'auto' });
    this.reload(step + 1, 0.05, goldenNext);
    gsap.to(this.camera, { y: this.cameraFor(step + 1), duration: 0.55, delay: step === 1 ? FACE : 0.05, ease: 'power2.inOut' });
  }

  /** The house comes down on the edge, tips over it, hangs there, and drops back at the last moment. */
  private async teeter(house: PaintedHouse, y: number, side: number, rest: { x: number; tilt: number }) {
    const below = this.houses.at(-1);
    const out = Math.abs(house.x - (below?.view.x ?? 0));
    const tip = { out: Math.max(OUT[0], Math.min(OUT[1], out)), turn: 0.1, lift: 1 };
    const place = () => {
      const arm = EDGE - tip.out;
      return {
        x: (below?.view.x ?? 0) + side * (EDGE - arm * Math.cos(tip.turn)),
        y: y - tip.lift * arm * Math.sin(tip.turn),
        rotation: side * tip.turn,
      };
    };
    await gsap.to(house, { ...place(), duration: this.fallTime(house, y), ease: 'power2.in' });

    this.tag.visible = false;
    const edge = { x: SCENE.centerX + side * EDGE, y: SCENE.towerY + y };
    const home = { turn: side * rest.tilt, out: side * (rest.x - (below?.x ?? 0)), lift: 0 };
    this.onSound?.('teeter', this.houses.length + 1);
    this.flare(0xff2412, 0.32);
    this.impact(SCENE.centerX + side * 90, edge.y, 0.8);
    this.wrestler.strain(side);
    this.panda.startle();
    gsap.fromTo(this.sway, { impulse: 1 }, { impulse: 0.25, duration: 1.6, ease: 'power2.out', overwrite: 'auto' });
    gsap.to(this.sway, { lean: side * 24, duration: 1.5, ease: 'sine.inOut', overwrite: 'auto' });
    await gsap.timeline({ onUpdate: () => void Object.assign(house, place()) })
      .to(tip, { turn: 0.2, duration: 0.38, ease: 'sine.out' })
      .call(() => this.crumbs(edge.x, edge.y, 6))
      .to(tip, { turn: 0.12, duration: 0.26, ease: 'sine.inOut' })
      .to(tip, { turn: 0.32, duration: 0.55, ease: 'power2.out' })
      .call(() => this.crumbs(edge.x, edge.y, 12))
      .to(tip, { turn: 0.295, duration: 0.11, ease: 'sine.inOut', repeat: 3, yoyo: true })
      .to(tip, { ...home, duration: 0.3, ease: 'power3.in' });
    gsap.to(this.sway, { lean: 0, duration: 1.3, ease: 'elastic.out(1, 0.4)', overwrite: 'auto' });
  }

  /** Bits of the roof break off and drop. */
  private crumbs(x: number, y: number, count: number) {
    for (let i = 0; i < count; i++) {
      this.front.spawn(pick(this.shards), {
        x: x + rand(-50, 30), y: y + rand(-10, 20), vx: rand(-60, 60), vy: rand(-120, 20), gravity: 1500,
        life: rand(0.8, 1.3), scale: rand(0.25, 0.6), rotation: rand(0, 6), spin: rand(-9, 9),
      });
    }
  }

  private impact(x: number, y: number, power: number) {
    if (this.still) return;
    gsap.fromTo(this.camera, { shake: 9 * power }, { shake: 0, duration: 0.35 * power, overwrite: 'auto' });
    this.dust(x, y, power, 215);
    for (let i = 0; i < 16 * power; i++) {
      this.front.spawn(this.spot, {
        x: x + rand(-215, 215), y, vx: rand(-260, 260), vy: rand(-420, -120), gravity: 900, life: rand(0.4, 0.9),
        scale: 0.13, endScale: 0.03, tint: 0xffc25a, blend: 'add',
      });
    }
  }

  private dust(x: number, y: number, power: number, spread = 70) {
    for (let i = 0; i < 22 * power; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      this.front.spawn(this.spot, {
        x: x + side * rand(0.28, 1) * spread, y: y + rand(-8, 8), vx: side * rand(60, 330) * Math.min(1, power + 0.2), vy: rand(-90, 10), drag: 2.4,
        life: rand(0.5, 1.2), scale: rand(0.2, 0.5) * Math.min(1, power + 0.2), endScale: rand(0.8, 1.5) * Math.min(1, power), alpha: 0.34, tint: 0xd9c9c0,
      });
    }
  }

  private async collapse({ house, light }: Floor, step: number) {
    const off = house.x - (this.houses.at(-1)?.x ?? 0);
    const side = Math.sign(off) || pick([-1, 1]);
    const top = -this.levels[step - 1]!;
    this.tag.visible = false;
    const duration = this.fallTime(house, top);
    await gsap.timeline()
      .to(house, { y: top + 6, duration, ease: 'power2.in' }, 0)
      .to(house, { rotation: side * Math.min(0.12, Math.abs(off) * 0.0008), duration, ease: 'none' }, 0);

    this.onSound?.('crash', step);
    light?.settle();
    if (!this.still) {
      this.wrestler.duck();
      this.panda.startle();
    }
    const falling = [house, ...this.houses.splice(-3).reverse().map((h) => h.view)];
    // Whatever tips over falls in front of what still stands.
    falling.forEach((h) => this.tower.addChild(h));
    this.reload(step, 0.5);
    this.debris(SCENE.centerX + side * 130, SCENE.towerY + top);
    this.verdict(this.fallen, 0xff2412, 0.72, REDS);
    this.impact(SCENE.centerX + side * 120, SCENE.towerY + top, 2.2);

    // A beat of slow motion on the hit, then everything goes.
    const fall = gsap.timeline({ timeScale: 0.35 });
    gsap.to(fall, { timeScale: 1, duration: 0.5, ease: 'power2.in' });
    falling.forEach((h, i) => {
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
    if (this.still) return;
    for (let i = 0; i < 46; i++) {
      this.front.spawn(this.shards[i % this.shards.length]!, {
        x: x + rand(-160, 160), y: y + rand(-90, 20), vx: rand(-620, 620), vy: rand(-900, -150), gravity: 1700,
        life: rand(1, 1.8), scale: rand(0.4, 1.2), rotation: rand(0, 6), spin: rand(-14, 14),
      });
    }
  }

  /** Multiplier sign that pops up beside the floor that just landed. */
  showMultiplier(step: number, multiplier: number, boosted = false) {
    const visible = this.app.screen.width / this.viewScale / 2;
    this.tagValue.text = multiplier.toFixed(2);
    for (const text of [this.tagX, this.tagValue]) text.style.fill = boosted ? '#ffd83d' : '#fff';
    this.tagValue.x = this.tagX.width - 4;
    this.tag.pivot.set(this.tag.width / 2, -this.tagValue.height / 2);
    this.tag.position.set(SCENE.centerX + Math.min(320, visible - 150), this.floorY(step + 1) - 34);
    this.tag.rotation = 0.206;
    this.tag.visible = true;
    this.beat();
  }

  /** Pops the sign up, then keeps it beating until the next drop. */
  private beat() {
    const { scale } = this.tag;
    gsap.killTweensOf(scale);
    scale.set(1);
    if (this.still) return;
    gsap.fromTo(scale, { x: 0.2, y: 0.2 }, { x: 1, y: 1, duration: 0.5, ease: 'back.out(2.6)' });
    gsap.to(scale, { x: 1.13, y: 1.13, duration: 0.42, delay: 0.5, ease: 'sine.inOut', repeat: -1, yoyo: true });
  }

  /** The whole view lights up once: gold for the bonus, green for a prize, red for a fall. */
  private flare(tint: number, alpha = 0.6) {
    if (this.still) return;
    this.flash.tint = tint;
    gsap.fromTo(this.flash, { alpha }, { alpha: 0, duration: 0.8, overwrite: true });
  }

  /** A golden house has landed: everything lights up, and x2 fills the view. */
  async showBonus(step: number) {
    this.onSound?.('bonus', step);
    this.tag.visible = false;
    const y = this.floorY(step + 1) + SIGN;
    this.bonus.position.set(SCENE.centerX, y);
    if (!this.still) {
      this.wrestler.cheer();
      this.panda.cheer();
      gsap.fromTo(this.camera, { shake: 10 }, { shake: 0, duration: 0.6, overwrite: 'auto' });
    }
    this.flare(0xffd257);
    this.fireworks(GOLDEN, () => y);
    await this.bonus.play(this.still, this.view.width - 40, this.still ? 1.1 : 1.7);
  }

  /** The house that all but fell stands: everyone breathes out. */
  async showRelief(step: number) {
    // A moment to see that it stands.
    if (!this.still) await gsap.to({}, { duration: 0.3 });
    this.onSound?.('phew', step);
    if (!this.still) this.wrestler.relief();
    const y = this.floorY(step + 1) + SIGN;
    const [small, big] = pick([...RELIEF]);
    this.saved.write(big, small);
    this.saved.position.set(SCENE.centerX, y);
    this.tag.visible = false;
    this.flare(0x38b4ff, 0.32);
    this.fireworks(BLUES, () => y);
    await this.saved.play(this.still, this.view.width - 40, this.still ? 1.1 : 1.6);
  }

  /** The end of a round in the same style: green with the prize, or red. It stays in place while the view moves down. */
  private verdict(banner: Banner, tint: number, alpha: number, sparks: number[]) {
    this.tag.visible = false;
    this.flare(tint, alpha);
    this.fireworks(sparks, () => this.view.top + ABOVE + SIGN);
    void banner.play(this.still, this.view.width - 40, 2.3);
  }

  /** Three bursts around a sign: in the middle, on the left and on the right. */
  private fireworks(tints: number[], height: () => number) {
    if (this.still) return;
    for (const [delay, side] of [[0, 0], [0.28, -1], [0.5, 1]] as const) {
      gsap.delayedCall(delay, () => {
        const y = height();
        this.burst(SCENE.centerX + side * 230, y - Math.abs(side) * 90, 60, 820, tints);
        this.twinkle(SCENE.centerX + side * 160, y, 12);
      });
    }
  }

  /** The prize: fireworks at the top while the houses go one by one, before the camera moves down. */
  async celebrate(step: number, prize: string) {
    this.won = true;
    this.prize.write(prize);
    this.verdict(this.prize, 0x3dff62, 0.6, GREENS);
    await this.lookUp();
    this.burst(SCENE.centerX, this.floorY(step) - 150, 90, 760, GREENS);
    const show = gsap.timeline({ delay: 0.3 });
    // Only the top of the tower is in view; the rest goes with the last house seen.
    const seen = Math.ceil(this.app.screen.height / this.viewScale / SCENE.floor);
    [...this.houses].reverse().forEach((floor, i) => {
      const { view } = floor;
      const at = Math.min(i, seen) * 0.14;
      const y = view.y;
      show
        .call(() => {
          this.houses.splice(this.houses.indexOf(floor), 1);
          if (i >= seen || this.still) return;
          this.burst(SCENE.centerX + view.x, SCENE.towerY + y - 130, 26, 420, GREENS);
          this.onSound?.('pop', i + 1);
        }, undefined, at)
        .to(view.scale, { x: 1.08, y: 1.08, duration: 0.08 }, at)
        .to(view.scale, { x: 0.4, y: 0.4, duration: 0.24, ease: 'power2.in' }, at + 0.08)
        .to(view, { y: y - 80, alpha: 0, duration: 0.24, ease: 'power2.in' }, at + 0.08)
        .call(() => view.destroy({ children: true }), undefined, at + 0.34);
    });
    await show;
  }

  private burst(x: number, y: number, count: number, speed: number, tints: number[]) {
    if (this.still) return;
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2);
      const v = rand(speed * 0.2, speed);
      this.front.spawn(this.spot, {
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 200, gravity: 620, drag: 0.8, life: rand(0.8, 1.7),
        scale: rand(0.12, 0.3), endScale: 0.03, tint: tints[i % tints.length]!, blend: 'add',
      });
    }
  }

  /** Clears the tower and brings the crane and the camera back to the wrestler. */
  async reset() {
    await this.loaded;
    // A golden house left on the crane belonged to the round that is over.
    if (this.hanging?.light) {
      const { house } = this.hanging;
      const { x, y } = this.world.toLocal({ x: 0, y: -house.art.height / 2 }, house);
      if (!this.still) this.twinkle(x, y, 26);
      house.destroy({ children: true });
      this.hangHouse();
    }
    // What is left of the tower goes first, so that the crane comes down into an empty yard.
    const { top, height } = this.view;
    const old = this.houses.splice(0).map((h) => h.view);
    const seen = old.filter((h) => SCENE.towerY + h.y - h.art.height < top + height);
    old.filter((h) => !seen.includes(h)).forEach((h) => h.destroy({ children: true }));
    this.tag.visible = false;
    gsap.killTweensOf(this.tag.scale);
    const way = this.camera.y - this.cameraFor(1);
    const move = { duration: Math.min(1.6, 0.6 + way / 4000), ease: 'power2.inOut' };
    this.next = 1;
    this.levels = [0];
    this.returning = true;
    const clear = gsap.timeline().to(this.camera, { y: this.cameraFor(1), look: 0, ...move }, 0.12).to(this.crane, { y: this.craneFor(1), ...move }, 0.12);
    seen.forEach((h, i) => {
      if (!this.still) clear.to(h, { y: h.y + 260, x: h.x + rand(-60, 60), rotation: rand(-0.25, 0.25), duration: 0.3, ease: 'power2.in' }, 0);
      clear.to(h, { alpha: 0, duration: 0.26, ease: 'power1.in' }, 0.02);
      if (i === seen.length - 1 && !this.still) this.dust(SCENE.centerX, SCENE.towerY + h.y - 80, 1.6, 215);
    });
    await clear;
    this.returning = false;
    seen.forEach((h) => h.destroy({ children: true }));
    if (this.won && !this.still) {
      this.wrestler.cheer();
      this.panda.cheer();
    }
    this.won = false;
  }
}
