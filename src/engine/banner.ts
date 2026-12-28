import gsap from 'gsap';
import { Container, Sprite, Text, type Texture } from 'pixi.js';
import { rays } from './textures';

/** Colours of an announcement: the big word, the small line above it, their outline, the beams and the dark behind. */
export interface Look {
  big: string;
  small: string;
  edge: string;
  light: number;
  shade: number;
  /** Bungee, unless the game has letters of its own. */
  font?: string;
}

export const GOLD: Look = { big: '#ffd83d', small: '#fff6d8', edge: '#7a1204', light: 0xffcf4a, shade: 0x2a0800 };
export const GREEN: Look = { big: '#5dff4a', small: '#efffe6', edge: '#07451a', light: 0x4dff6a, shade: 0x00230a };
export const RED: Look = { big: '#ff4b36', small: '#ffece6', edge: '#4d0308', light: 0xff3a24, shade: 0x240004 };

export const BLUE: Look = { big: '#62e4ff', small: '#ecfbff', edge: '#07304f', light: 0x4fd0ff, shade: 0x00182b };

export const lettering = (fontSize: number, { big, edge, font = 'Bungee' }: Look) => ({
  fontFamily: font,
  fontSize,
  fill: big,
  stroke: { color: edge, width: Math.round(fontSize / 5), join: 'round' as const },
});

let beams: Texture | undefined;
/** Everything that shines uses the same drawing of the beams. */
export const sharedRays = () => (beams ??= rays());

/** A big announcement: a small line, a large word under it, and beams of light turning behind them. */
export class Banner extends Container {
  private light: Sprite;
  private shade: Sprite;
  private words = new Container();
  private small: Text;
  private big: Text;
  private show?: gsap.core.Timeline;
  /** Counts the showings, so that an old one cannot take a new one down. */
  private turn = 0;
  /** Told when the sign appears and when it is gone. */
  onShown?: (shown: boolean) => void;

  constructor(spot: Texture, look: Look, small: string, big: string, size = 170) {
    super();
    this.light = new Sprite({ texture: sharedRays(), anchor: 0.5, scale: 3.8, tint: look.light, blendMode: 'add' });
    this.shade = new Sprite({ texture: spot, anchor: 0.5, tint: look.shade, alpha: 0.75 });
    this.big = new Text({ text: big, anchor: 0.5, resolution: 2, y: 22, style: lettering(size, look) });
    this.small = new Text({ text: small, anchor: 0.5, resolution: 2, y: -92, style: { ...lettering(44, look), fill: look.small } });
    this.words.addChild(this.small, this.big);
    this.addChild(this.shade, this.light, this.words);
    this.visible = false;
  }

  /** Changes the words. */
  write(big: string, small = this.small.text) {
    this.big.text = big;
    this.small.text = small;
  }

  /** Shows it for `seconds`. `room` is the width it has to fit into. */
  async play(still: boolean, room: number, seconds: number) {
    const { light, words } = this;
    this.hide();
    words.scale.set(1);
    // Leaves room for the beat, which makes the words a little larger.
    const fit = Math.min(1, room / (words.width * 1.12));
    this.shade.scale.set(Math.max(5.6, (words.width * fit) / 90), 3.4);
    words.scale.set(fit);
    this.alpha = 1;
    this.visible = true;
    this.onShown?.(true);
    const turn = this.turn;
    light.rotation = 0;
    light.alpha = 0.6;
    // With animation off nothing moves, but the sign stays long enough to read. The clock of gsap runs too fast then.
    if (still) await new Promise((done) => setTimeout(done, seconds * 1000));
    else {
      this.show = gsap.timeline()
        .fromTo(light, { rotation: -0.3, alpha: 0 }, { rotation: -0.3 + 0.53 * seconds, alpha: 0.85, duration: seconds, ease: 'power1.out' }, 0)
        .fromTo(words.scale, { x: 2.6 * fit, y: 2.6 * fit }, { x: fit, y: fit, duration: 0.42, ease: 'back.out(2.2)' }, 0)
        .to(words.scale, { x: 1.12 * fit, y: 1.12 * fit, duration: 0.2, ease: 'sine.inOut', repeat: 2 * Math.floor((seconds - 0.75) / 0.4) - 1, yoyo: true }, 0.5)
        .to(this, { alpha: 0, duration: 0.25 }, seconds - 0.25);
      await this.show;
    }
    if (turn === this.turn) this.hide();
  }

  hide() {
    this.turn++;
    this.show?.kill();
    if (this.visible) this.onShown?.(false);
    this.visible = false;
  }
}
