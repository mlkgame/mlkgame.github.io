import gsap from 'gsap';
import { Graphics, Sprite, type Texture } from 'pixi.js';
import { blob, lines, Puppet, Spring } from '../../engine/puppet';
import { ramp } from '../../engine/ramp';
import type { Mood, Phrase } from '../../engine/voice';
import { CHUCKLE, LAUGH_AT, SPEECH } from './speech';

/** The painting the numbers below are measured on. sumo.png is the same picture at another size. */
const ART = { width: 1344, height: 1085 };

/** The eye and the cheek below it. Nothing above the lid moves, so the brow keeps its shape. */
const lid = (x: number, y: number, cx: number, rx: number, top: number) =>
  y < top ? 0 : (1 - ramp(0.55, 1, Math.abs(x - cx) / rx)) * (1 - ramp(top + 18, top + 34, y));
const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** Seconds between the things he says unasked. */
const QUIET = [13, 24] as const;

/** How much each part of the body moves one point of the mesh. */
interface Point {
  x: number;
  y: number;
  /** -1 on the left of the picture, 1 on the right. */
  side: number;
  /** 0 at the soles, 1 from the hips up. */
  hip: number;
  chest: number;
  belly: number;
  arm: number;
  elbow: number;
  head: number;
  face: number;
  eye: number;
  /** Under the brow: the cheek rises to this height to shut the eye. */
  eyeLine: number;
  mouth: number;
  /** How far down the point goes when the mouth opens, shuts or turns down, and when the brows rise or grieve. */
  open: number;
  shut: number;
  frown: number;
  brow: number;
  worry: number;
  cloth: number;
  knee: number;
  leg: number;
  shin: number;
  foot: number;
}

/** The painted mouth: a grin from corner to corner, with a dark line between the teeth. */
const MOUTH = { left: 694, right: 778, middle: 736 };
const upperLip = (x: number) => 300 - (x - 695) * 0.115;
const LOWER_LIP: [x: number, y: number][] = [[694, 302], [700, 310], [710, 318], [720, 324], [735, 327], [750, 326], [765, 322], [778, 317]];
const teeth = (x: number) => 313 - (x - 710) * 0.125;
/** Half the thickness of the line between the teeth. */
const GAP = 2;
/** How far the jaw drops. */
const JAW = 34;

function lowerLip(x: number) {
  const i = LOWER_LIP.findIndex(([at]) => at >= x);
  if (i <= 0) return i ? LOWER_LIP.at(-1)![1] : LOWER_LIP[0]![1];
  const [ax, ay] = LOWER_LIP[i - 1]!;
  const [bx, by] = LOWER_LIP[i]!;
  return ay + ((by - ay) * (x - ax)) / (bx - ax);
}

/** The line the lips meet on: a smile. */
const lips = (x: number) => upperLip(x) + 9 * Math.max(0, 1 - ((x - MOUTH.middle) / 42) ** 2);

/** What the expressions do to one point of the face. */
function mimic(x: number, y: number) {
  const top = upperLip(x);
  const bottom = lowerLip(x);
  const inMouth = Math.max(0, 1 - ((x - MOUTH.middle) / 43) ** 2) ** 0.6;
  // The lower teeth and the lip drop, the corners stay, and the chin follows half the way.
  const below = ramp(0, 30, y - bottom);
  const chin = 0.55 * (1 - ramp(15, 88, Math.abs(x - 732))) * (1 - ramp(358, 398, y));
  const open = JAW * ramp(-GAP, GAP, y - teeth(x)) * (inMouth * (1 - below) + chin * below);
  // Everything between the lips is squeezed into one line, and the skin around stretches after it.
  const beside = ramp(MOUTH.left - 16, MOUTH.left, x) * (1 - ramp(MOUTH.right, MOUTH.right + 20, x));
  const line = lips(x);
  const squeezed = y < top
    ? (line - top) * ramp(top - 13, top, y)
    : y < bottom
      ? line + (y - top) * 0.06 - y
      : (line + (bottom - top) * 0.06 - bottom) * (1 - ramp(0, 48, y - bottom));
  const u = Math.max(-1.2, Math.min(1.2, (x - MOUTH.middle) / 42));
  const left = blob(x, y, 688, 252, 46, 18, 0.6, 1.25);
  const right = blob(x, y, 746, 247, 20, 19, 0.6, 1.25);
  return {
    open,
    shut: squeezed * beside,
    frown: (22 * u * u - 7) * blob(x, y, MOUTH.middle, 310, 74, 46, 0.6, 1.1),
    brow: -9 * Math.max(left, right),
    // The inner ends go up, the outer ones down.
    worry: left > right ? -left * (x - 686) * 0.36 : right * (x - 750) * 0.5,
  };
}

const NECK = { x: 690, y: 385 };
const HIP = { x: 250, y: 690 };
/** From the hip joint. */
const ANKLE = 125;

function point(x: number, y: number): Point {
  const side = x < 690 ? -1 : 1;
  // Along the arm from the shoulder (0) to the wrist (1).
  const from = side < 0 ? { x: 430, y: 400 } : { x: 925, y: 395 };
  const to = side < 0 ? { x: 215, y: 205 } : { x: 1130, y: 205 };
  const ax = to.x - from.x;
  const ay = to.y - from.y;
  const along = Math.max(0, Math.min(1, ((x - from.x) * ax + (y - from.y) * ay) / (ax * ax + ay * ay)));
  const reach = side < 0 ? 1 - ramp(400, 500, x) : ramp(850, 940, x);
  const arm = ramp(0, 1, along) * reach;
  // The nose is right below this eye and must not go up with the cheek.
  const right = lid(x, y, 757, 22, 256) * (1 - ramp(268, 273, y) * (1 - ramp(758, 767, x)));
  const left = lid(x, y, 700, 31, 263);
  const out = side * (x - 690);
  // The thigh is behind the apron, the foot is clear of it.
  const beside = ramp(240, 390 - 95 * ramp(800, 900, y), out);
  const apron = ramp(455, 530, x) * (1 - ramp(935, 1005, x));
  return {
    x,
    y,
    side,
    arm,
    // The apron hangs from the belt, so it goes down with the hips instead of being squashed.
    hip: 1 - ramp(660, 935, y) * (1 - 0.75 * apron),
    chest: (1 - ramp(450, 650, y)) * (1 - arm),
    belly: blob(x, y, 710, 555, 330, 165, 0.35, 1.15),
    elbow: 4 * along * (1 - along) * reach,
    head: blob(x, y, 650, 262, 185, 145, 0.72, 1.12),
    face: blob(x, y, 712, 285, 112, 98, 0.35, 1),
    eye: Math.max(left, right),
    eyeLine: right > left ? 256 : 263,
    mouth: blob(x, y, 737, 306, 80, 44, 0.3, 1),
    ...mimic(x, y),
    cloth: ramp(690, 940, y) * ramp(450, 520, x) * (1 - ramp(945, 1010, x)) * (1 - ramp(945, 1000, y)),
    knee: Math.exp(-(((y - 760) / 95) ** 2)) * ramp(200, 420, out),
    leg: beside * ramp(600, 730, y),
    shin: beside * ramp(700, 880, y),
    foot: ramp(850, 940, y),
  };
}

/** `mouth` is -1 shut, 0 as painted, 1 wide open. It counts as far as `act` goes; the rest is up to his mood. */
const CALM = {
  squat: 0, lean: 0, tilt: 0, look: 0, nod: 0, eyes: 0, wide: 0, grin: 0, stepL: 0, stepR: 0, strain: 0,
  act: 0, mouth: 0, frown: 0, brow: 0, worry: 0, flush: 0,
};

/** Across the mouth, along the edges of the upper and the lower teeth. */
const INSIDE = Array.from({ length: 12 }, (_, i) => 709 + i * 6).map((x) => ({ x, top: point(x, teeth(x) - GAP), bottom: point(x, teeth(x) + GAP) }));
const CORNER = point(699, 305);
const LIPS = Array.from({ length: 12 }, (_, i) => MOUTH.left + (i * (MOUTH.right - MOUTH.left)) / 11).map((x) => point(x, (upperLip(x) + lowerLip(x)) / 2));
const CHEEKS = [
  { at: point(676, 298), size: 88 },
  { at: point(770, 288), size: 58 },
];

interface Drop {
  view: Graphics;
  vx: number;
  vy: number;
  life: number;
}

/**
 * The sumo wrestler: one flat painting bent like a puppet. The soles stay on the podium and the palms
 * under the tower; between them the body breathes, squats under a landing, shifts its weight and stomps.
 * The face lives too: he shuts and opens his mouth, groans under a house, pants under a tall tower, laughs, yawns,
 * and now and then says something that nobody can make out.
 */
export class Wrestler {
  /** A foot has hit the podium; -1 for the left of the picture, 1 for the right. */
  onStomp?: (side: number) => void;

  /** He starts to say this one of SPEECH, or falls silent halfway. */
  onTalk?: (phrase: number | null) => void;

  /** Somebody is asleep on duty: the next thing he does is stamp. */
  strict = false;

  private puppet: Puppet<Point>;
  private scale: number;

  /** What gestures aim at. The springs below give it weight. */
  private pose = { ...CALM };
  private squat = new Spring(190, 13);
  private belly = new Spring(300, 6.5);
  private cloth = new Spring(46, 2.6);
  private headLag = new Spring(150, 10);
  private lastLean = { x: 0, speed: 0 };
  private time = 0;
  private blinkIn = 2;
  private gestureIn = 3;
  private gesture: gsap.core.Timeline | null = null;
  /** Floors on the hands, eased. */
  private load = 0;
  /** What the mouth does by itself between the gestures. */
  private mood = { mouth: 0, target: 0, next: 1.5 };
  private inside = new Graphics();
  private cheeks: Sprite[];
  private sweat: Drop[] = [];
  private dripIn = 1;
  private talkIn = 5;
  /** What the last event left on his mind. */
  private mind: Mood | null = null;
  private lastPhrase = -1;
  private talking = false;

  constructor(texture: Texture, width: number, spot: Texture) {
    this.scale = width / ART.width;
    this.puppet = new Puppet(
      texture, ART, this.scale, lines(ART.width, 24, [640, 830, 5], [688, 784, 3]), lines(ART.height, 24, [230, 400, 5], [286, 332, 2]), point,
    );
    this.cheeks = CHEEKS.map(({ size }) => {
      const cheek = new Sprite({ texture: spot, anchor: 0.5, tint: 0xf01c08, alpha: 0 });
      cheek.setSize(size * this.scale);
      return cheek;
    });
    this.inside.scale.set(this.scale);
    this.view.addChild(...this.cheeks, this.inside);
  }

  get view() {
    return this.puppet.view;
  }

  /** How far the palms, and the tower on them, are below their usual height. In scene units. */
  get dip() {
    return this.palms * this.scale;
  }

  private get palms() {
    return this.squat.value * 0.66;
  }

  /** The house has left the crane: he looks up and gets ready. */
  brace() {
    this.begin()
      .to(this.pose, { tilt: -1, nod: -1, look: 0.2, squat: -12, duration: 0.2, ease: 'power2.out' })
      .to(this.pose, { tilt: 0, nod: 0, look: 0, squat: 0, duration: 0.5, ease: 'sine.inOut' }, 0.42);
  }

  /** A house has landed on the tower. The higher the tower, the more of the blow it takes itself. */
  hit(floors: number) {
    const power = Math.max(0.55, 1 - floors * 0.05);
    this.squat.speed += 1500 * power;
    this.splash(7);
    // The blow knocks a groan out of him, then he clenches his teeth, goes red and pushes back up.
    this.begin()
      .to(this.pose, { act: 1, mouth: 1, worry: 1, brow: 0.8, eyes: 0, nod: 0.9, flush: 0.5, duration: 0.07 }, 0)
      .to(this.pose, { mouth: 0, frown: 1, brow: -0.3, eyes: 1, grin: 0.5, flush: 1, strain: 0.7, squat: 30, duration: 0.14 }, 0.26)
      .to(this.pose, { nod: -0.6, squat: -8, duration: 0.6, ease: 'sine.inOut' }, 0.5)
      .to(this.pose, { eyes: 0, strain: 0, grin: 0, duration: 0.2 }, 1.15)
      // Phew.
      .to(this.pose, { mouth: 0.6, frown: 0, brow: 0.4, duration: 0.2 }, 1.2)
      .to(this.pose, { act: 0, worry: 0, brow: 0, nod: 0, squat: 0, flush: 0, duration: 0.7, ease: 'sine.inOut' }, 1.6);
  }

  /** The guard has jumped out of his sleep: he chuckles, his belly shaking. */
  laugh() {
    const line = this.begin()
      .to(this.pose, { look: 0.8, act: 1, mouth: -0.9, brow: 0.9, duration: 0.18, ease: 'sine.out' }, 0.3)
      .to(this.pose, { eyes: 1, nod: -1, tilt: -0.7, grin: 0.7, flush: 0.35, duration: 0.16, ease: 'power2.out' }, LAUGH_AT);
    for (let i = 0; i < CHUCKLE.count; i++) {
      const at = LAUGH_AT + i * CHUCKLE.every;
      line
        .to(this.pose, { mouth: 1 - i * 0.08, squat: -9, duration: 0.1, ease: 'sine.out' }, at)
        .call(() => void (this.belly.speed += 190), undefined, at)
        .to(this.pose, { mouth: 0.25, squat: 5, duration: 0.13, ease: 'sine.in' }, at + 0.11);
    }
    line.to(this.pose, { act: 0, mouth: 0, brow: 0, eyes: 0, nod: 0, tilt: 0, look: 0, grin: 0, flush: 0, squat: 0, duration: 0.45, ease: 'sine.inOut' }, 1.9);
  }

  /** The tower falls: he ducks with his eyes shut, then peeks out. */
  duck() {
    this.squat.speed += 900;
    this.begin()
      .to(this.pose, { squat: 60, tilt: 0.8, nod: 1, look: -1, duration: 0.16, ease: 'power2.out' }, 0)
      .to(this.pose, { eyes: 1, act: 1, mouth: 1, worry: 1, duration: 0.08 }, 0)
      .to(this.pose, { eyes: 0, mouth: 0, frown: 0.9, duration: 0.12 }, 0.95)
      .to(this.pose, { look: 1, tilt: -0.5, duration: 0.3, ease: 'sine.inOut' }, 1.05)
      .to(this.pose, { squat: 0, tilt: 0, nod: 0, look: 0, act: 0, frown: 0, worry: 0, duration: 0.6, ease: 'sine.inOut' }, 1.6);
    this.mean('grumble', 2.6);
  }

  /** The house above is about to slip off on this side: he leans against it with all his might. */
  strain(side: number) {
    this.squat.speed += 700;
    this.begin()
      .to(this.pose, { lean: -side * 44, tilt: side * 0.6, look: side, nod: -1, squat: 34, grin: 0.6, strain: 1, act: 1, mouth: 0, frown: 1, worry: 1, flush: 1, duration: 0.3, ease: 'power2.out' })
      .to(this.pose, { lean: -side * 58, squat: 48, duration: 1.6, ease: 'sine.inOut' });
  }

  /** It holds after all: a deep breath out. */
  relief() {
    this.begin()
      .to(this.pose, { squat: -22, nod: -0.8, act: 1, mouth: -0.8, brow: 1, duration: 0.3, ease: 'sine.out' })
      .to(this.pose, { mouth: 0.75, duration: 0.25, ease: 'sine.out' }, 0.35)
      .to(this.pose, { squat: 40, nod: 1.1, eyes: 1, grin: 0.7, duration: 0.55, ease: 'sine.inOut' }, 0.35)
      .to(this.pose, { squat: 0, nod: 0, eyes: 0, grin: 0, act: 0, brow: 0, duration: 0.5, ease: 'sine.inOut' }, 1.25);
  }

  /** The prize: he pumps the house up twice. */
  cheer() {
    const line = this.begin().to(this.pose, { grin: 1, act: 1, mouth: 0.9, brow: 1, duration: 0.2 }, 0);
    this.pump(line, 0, 62);
    this.pump(line, 0.62, 62);
    line.to(this.pose, { grin: 0, act: 0, brow: 0, duration: 0.4 }, 1.6);
    this.mean('boast', 1.9);
  }

  /** The next house is the golden one: he cannot believe his eyes. */
  marvel() {
    this.say('wonder');
  }

  /** Leaves something on his mind; he says it in `delay` seconds, unless something else happens first. */
  private mean(mood: Mood, delay: number) {
    this.mind = mood;
    this.talkIn = delay;
  }

  /** Says something in this mood, his lips going with the voice. */
  private say(mood: Mood) {
    const line = this.begin();
    const fits = SPEECH.flatMap((phrase, i) => (phrase.mood === mood && i !== this.lastPhrase ? i : []));
    const chosen = fits[Math.floor(Math.random() * fits.length)]!;
    const phrase = SPEECH[chosen]!;
    this.lastPhrase = chosen;
    const side = Math.random() < 0.5 ? -1 : 1;
    const end = phrase.seconds;
    line.to(this.pose, { act: 1, duration: 0.1 }, 0);
    if (mood === 'grumble') {
      line
        .to(this.pose, { brow: -0.7, frown: 0.8, look: side * 0.8, nod: 0.5, tilt: side * 0.4, flush: 0.45, duration: 0.25, ease: 'sine.out' }, 0)
        .to(this.pose, { tilt: -side * 0.35, duration: end * 0.4, ease: 'sine.inOut' }, end * 0.5);
    } else if (mood === 'ask') {
      line
        .to(this.pose, { brow: 1, nod: -0.7, look: side * 0.7, duration: 0.3, ease: 'sine.out' }, 0)
        .to(this.pose, { tilt: side * 1.1, nod: -1, duration: 0.3, ease: 'sine.inOut' }, end - 0.35);
    } else if (mood === 'boast') {
      line.to(this.pose, { brow: 0.7, grin: 0.7, nod: -0.7, look: 0.4, duration: 0.25, ease: 'sine.out' }, 0);
      // He nods to his own words and finishes with a bump of the belly.
      for (let at = 0.3; at < end - 0.2; at += 0.36) line.to(this.pose, { nod: 0.4, duration: 0.16 }, at).to(this.pose, { nod: -0.6, duration: 0.18 }, at + 0.17);
      line.call(() => void (this.squat.speed -= 260), undefined, end);
    } else {
      line.to(this.pose, { brow: 1.3, wide: 1, nod: -1.1, tilt: -0.5, squat: -14, duration: 0.18, ease: 'power2.out' }, 0);
    }
    this.pronounce(line, phrase);
    line
      .to(this.pose, { mouth: mood === 'grumble' ? -0.9 : 0, duration: 0.12 }, end)
      .to(this.pose, { ...CALM, duration: 0.45, ease: 'sine.inOut' }, end + 0.35)
      .call(() => void (this.talking = false), undefined, end + 0.35);
    this.talking = true;
    this.onTalk?.(chosen);
  }

  private pronounce(line: gsap.core.Timeline, { syllables }: Phrase) {
    for (const { at, length, open, onset } of syllables) {
      // The lips meet before some of the syllables.
      if (onset === 'hum' || onset === 'stop') line.to(this.pose, { mouth: -0.45, duration: 0.03 }, at);
      line.to(this.pose, { mouth: open * 0.85, duration: 0.05 }, at + 0.035).to(this.pose, { mouth: open * 0.4, duration: length * 0.4 }, at + length * 0.6);
    }
  }

  /** Nothing in his hands yet, and nobody plays. */
  private yawn() {
    this.begin()
      .to(this.pose, { act: 1, mouth: 0.4, brow: 0.8, nod: -0.5, duration: 0.5, ease: 'sine.in' }, 0)
      .to(this.pose, { mouth: 1.1, eyes: 1, nod: -1.2, tilt: -0.6, squat: -16, duration: 0.6, ease: 'sine.inOut' }, 0.45)
      .to(this.pose, { mouth: -0.6, nod: 0.5, tilt: 0.2, squat: 10, duration: 0.45, ease: 'sine.inOut' }, 1.9)
      .to(this.pose, { ...CALM, duration: 0.5, ease: 'sine.inOut' }, 2.6);
  }

  private pump(line: gsap.core.Timeline, at: number, depth: number) {
    line
      .to(this.pose, { squat: depth, nod: 0.5, duration: 0.26, ease: 'sine.inOut' }, at)
      .to(this.pose, { squat: -depth * 0.45, nod: -0.8, duration: 0.16, ease: 'power2.in' }, at + 0.28)
      .to(this.pose, { squat: 0, nod: 0, duration: 0.3, ease: 'sine.inOut' }, at + 0.5);
  }

  /** Lifts a foot and stamps, as before a bout. */
  private stomp(side: number) {
    const foot = side < 0 ? 'stepL' : 'stepR';
    this.gesture = gsap.timeline()
      .to(this.pose, { lean: -side * 46, tilt: -side * 0.7, squat: 14, duration: 0.45, ease: 'sine.inOut' })
      .to(this.pose, { [foot]: 1, duration: 0.42, ease: 'sine.out' }, 0.25)
      .to(this.pose, { [foot]: 0, duration: 0.13, ease: 'power2.in' }, 0.85)
      .call(() => {
        this.squat.speed += 620;
        this.wince(0.1, 0.6);
        this.onStomp?.(side);
      }, undefined, 0.98)
      .to(this.pose, { lean: 0, tilt: 0, squat: 0, duration: 0.45, ease: 'sine.inOut' }, 1);
  }

  private glance(side: number) {
    this.gesture = gsap.timeline()
      .to(this.pose, { look: side, tilt: side * 0.6, lean: side * 16, duration: 0.4, ease: 'sine.inOut' })
      .to(this.pose, { look: 0, tilt: 0, lean: 0, duration: 0.5, ease: 'sine.inOut' }, rand(1.2, 1.9));
  }

  private wince(seconds: number, grin: number) {
    gsap.timeline()
      .to(this.pose, { eyes: 1, grin, duration: 0.05 })
      .to(this.pose, { eyes: 0, grin: 0, duration: 0.14 }, 0.05 + seconds);
  }

  /** Drops what he was doing and starts something new from the pose he is in. */
  private begin() {
    this.stopGesture();
    this.mind = null;
    this.talkIn = rand(...QUIET);
    return (this.gesture = gsap.timeline({ defaults: { overwrite: 'auto' } }));
  }

  private stopGesture() {
    if (this.talking) {
      this.talking = false;
      this.onTalk?.(null);
    }
    this.gesture?.kill();
    this.gesture = null;
    gsap.killTweensOf(this.pose);
    const { squat: _, ...calm } = CALM;
    gsap.to(this.pose, { ...calm, duration: 0.18 });
    this.gestureIn = rand(3, 6);
  }

  /** Stands exactly as painted. */
  rest() {
    if (this.gesture) this.stopGesture();
    for (const s of [this.squat, this.belly, this.cloth, this.headLag]) s.rest();
    for (const { view } of this.sweat.splice(0)) view.destroy();
    this.bend(false);
  }

  update(dt: number, wind: number, floors: number) {
    this.time += dt;
    this.load += (Math.min(1, floors / 8) - this.load) * Math.min(1, dt * 3);
    const { pose } = this;

    const jolt = this.squat.step(pose.squat + this.load * 16, dt);
    this.belly.step(0, dt);
    this.belly.speed -= jolt * dt * 0.42;
    this.headLag.step(0, dt);
    this.headLag.speed -= jolt * dt * 0.24;
    const speed = dt ? (pose.lean - this.lastLean.x) / dt : 0;
    this.cloth.step(wind * 13, dt);
    this.cloth.speed -= Math.max(-900, Math.min(900, speed - this.lastLean.speed)) * 0.7;
    this.lastLean = { x: pose.lean, speed };

    this.blinkIn -= dt;
    if (this.blinkIn <= 0) {
      this.blinkIn = Math.random() < 0.2 ? 0.28 : rand(1.8, 4.6);
      if (!pose.eyes && !pose.wide) gsap.timeline().to(pose, { eyes: 1, duration: 0.07 }).to(pose, { eyes: 0, duration: 0.11 }, 0.1);
    }
    this.breathe(dt);
    this.drip(dt);
    if (this.gesture && !this.gesture.isActive()) this.gesture = null;
    if (!this.gesture) this.gestureIn -= dt;
    this.talkIn -= dt;
    if (!this.gesture && this.talkIn <= 0 && !this.strict) {
      const roll = Math.random();
      this.say(this.mind ?? (roll < 0.35 + 0.4 * this.load ? 'grumble' : roll < 0.8 ? 'ask' : 'boast'));
    }
    if (this.gestureIn <= 0) {
      this.gestureIn = rand(2.5, 5.5);
      const side = Math.random() < 0.5 ? -1 : 1;
      const roll = Math.random();
      if (this.strict) this.stomp(side);
      else if (roll < 0.12 && this.load < 0.05) this.yawn();
      else if (roll < 0.4) this.glance(side);
      else if (roll < 0.75) this.stomp(side);
      else this.pump((this.gesture = gsap.timeline()), 0, 44);
    }
    this.bend();
  }

  /** Now he shuts his mouth, now he smiles, now he puffs; under a tall tower he pants all the time. */
  private breathe(dt: number) {
    const { mood, load } = this;
    mood.next -= dt;
    if (mood.next <= 0) {
      const puff = mood.target < 0 && Math.random() < 0.55;
      mood.target = puff ? 0.7 : mood.target < 0 ? 0 : -1;
      mood.next = puff ? 0.45 : rand(1.1, 2.4);
    }
    const target = load > 0.3 ? 0.4 - 0.5 * this.breath : mood.target;
    mood.mouth += (target - mood.mouth) * Math.min(1, dt * 11);
  }

  /** Sweat flies off his head. */
  private splash(count: number) {
    for (let i = 0; i < count; i++) {
      const way = rand(-1, 1);
      const view = new Graphics().moveTo(0, -8).quadraticCurveTo(5, 0, 4, 3).arc(0, 3, 4, 0, Math.PI).quadraticCurveTo(-5, 0, 0, -8)
        .fill(0xc9ecff).circle(-1.3, 3, 1.3).fill(0xffffff);
      view.position.set((700 + way * 95) * this.scale, (250 - (1 - Math.abs(way)) * 40) * this.scale + this.squat.value * this.scale);
      this.view.addChild(view);
      this.sweat.push({ view, vx: way * 190, vy: rand(-210, -80), life: rand(0.55, 0.85) });
    }
  }

  private drip(dt: number) {
    this.dripIn -= dt * this.load;
    if (this.dripIn <= 0) {
      this.dripIn = rand(0.4, 0.9);
      this.splash(1);
    }
    for (const drop of this.sweat) {
      drop.life -= dt;
      drop.vy += 620 * dt;
      drop.view.x += drop.vx * dt;
      drop.view.y += drop.vy * dt;
      drop.view.rotation = Math.atan2(-drop.vx, drop.vy);
      drop.view.alpha = Math.min(1, drop.life * 6);
      if (drop.life <= 0) drop.view.destroy();
    }
    this.sweat = this.sweat.filter((drop) => drop.life > 0);
  }

  /** In quickly, out slowly; heavier with every floor. */
  private get breath() {
    const t = this.time * (1.9 + this.load);
    return Math.sin(t + 0.45 * Math.sin(t));
  }

  private bend(alive = true) {
    const { pose, time, load } = this;
    const on = alive ? 1 : 0;
    const breath = on * this.breath;
    const mouth = on * (this.mood.mouth * (1 - pose.act) + pose.mouth * pose.act);
    const open = Math.max(0, mouth);
    const shut = Math.max(0, -mouth);
    // The weight of the tower stays on his face.
    const frown = on * Math.max(pose.frown, 0.6 * load * (1 - pose.act));
    const worry = on * Math.max(pose.worry, load * (1 - pose.act));
    const tremble = on * (1.4 * load + 3 * pose.strain) * (Math.sin(time * 41) + Math.sin(time * 57));
    const squat = this.squat.value;
    const palms = this.palms;
    const lean = on * (pose.lean + 9 * Math.sin(time * 0.8));
    const rise = 13 * breath;
    const jiggle = this.belly.value;
    const cloth = this.cloth.value;
    const angle = on * (pose.tilt * 0.075 + 0.022 * Math.sin(time * 0.95 + 1));
    const cos = Math.cos(angle) - 1;
    const sin = Math.sin(angle);
    // Shorter arms push the elbows out.
    const flex = palms - squat + rise;

    const move = (p: Point, to: { x: number; y: number }) => {
      let { x, y } = p;
      if (p.face) {
        y += p.open * open + p.shut * shut + p.frown * frown + p.brow * on * pose.brow + p.worry * worry;
        y += (p.eyeLine - p.y) * p.eye * (0.84 * pose.eyes - 0.3 * pose.wide);
        x += (p.x - 737) * p.mouth * pose.grin * 0.12;
        y += (p.y - 306) * p.mouth * pose.grin * 0.16;
        // The features slide over the head, which reads as a turn.
        x += p.face * pose.look * 15;
        y += p.face * (pose.nod * 11 + rise * 0.15);
      }
      if (p.head) {
        const rx = x - NECK.x;
        const ry = y - NECK.y;
        x += p.head * (rx * cos - ry * sin + lean * 0.15);
        y += p.head * (rx * sin + ry * cos + this.headLag.value);
      }
      const bodyX = lean * p.hip;
      const bodyY = squat * p.hip - rise * p.chest;
      x += bodyX * (1 - p.arm) + tremble * p.elbow;
      y += bodyY * (1 - p.arm) + palms * p.arm;
      x += p.side * p.elbow * flex * 0.3;
      y += p.elbow * flex * 0.35;

      x += (p.x - 710) * p.belly * (0.034 * breath + 0.0011 * jiggle);
      y += p.belly * ((p.y - 520) * 0.03 * breath + jiggle);

      x += p.side * p.knee * squat * 0.42;
      if (p.cloth) {
        const wave = Math.sin(p.x * 0.012 + time * 2.6);
        x += p.cloth * cloth;
        y += p.cloth * (on * wave * 5 + Math.abs(cloth) * -0.12 + jiggle * 0.3);
      }
      const step = p.side < 0 ? pose.stepL : pose.stepR;
      if (step && p.leg) {
        const turn = 0.15 * step;
        // The foot follows the ankle and stays almost level.
        const reach = p.x - (690 + p.side * HIP.x);
        const ox = reach + (p.side * ANKLE - reach) * p.foot * 0.75;
        const oy = p.y - HIP.y;
        x += p.leg * p.side * oy * turn;
        y -= p.leg * p.side * ox * turn + p.shin * 46 * step;
      }
      to.x = x;
      to.y = y;
    };
    this.puppet.bend(move);
    this.paintMouth(move, open, shut);
    CHEEKS.forEach(({ at }, i) => {
      const cheek = this.cheeks[i]!;
      move(at, cheek.position);
      cheek.position.set(cheek.x * this.scale, cheek.y * this.scale);
      cheek.alpha = on * 0.6 * Math.max(pose.flush, load * 0.6);
    });
  }

  /** The painting has only a grin: the inside of an open mouth and the line of shut lips are drawn over it. */
  private paintMouth(move: (p: Point, to: { x: number; y: number }) => void, open: number, shut: number) {
    const at = (p: Point) => {
      const to = { x: 0, y: 0 };
      move(p, to);
      return to;
    };
    this.inside.clear();
    if (open > 0.04) {
      const top = INSIDE.map((p) => at(p.top));
      const bottom = INSIDE.map((p) => at(p.bottom));
      this.inside.poly([at(CORNER), ...top, ...bottom.toReversed()]).fill(0x4a0c10);
      const tongue = bottom.slice(2, -2).map(({ x, y }, i, all) => {
        const bump = Math.sin((Math.PI * i) / (all.length - 1));
        return { x, y: y + (top[i + 2]!.y - y) * 0.5 * bump };
      });
      this.inside.poly([...tongue, ...bottom.slice(2, -2).toReversed()]).fill(0xd9505a);
    }
    if (shut > 0.5) {
      const line = LIPS.map(at);
      line.forEach(({ x, y }, i) => (i ? this.inside.lineTo(x, y) : this.inside.moveTo(x, y)));
      this.inside.stroke({ width: 4, color: 0x5e1a10, alpha: Math.min(1, (shut - 0.5) * 3), cap: 'round', join: 'round' });
    }
  }
}
