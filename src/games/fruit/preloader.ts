import { Loading } from '../../ui/loading';

const WIDTH = 1672;
const HEIGHT = 941;

/** Lanterns and candles of the painting: middle and size. */
const LIGHTS = [[173, 300, 330], [1204, 330, 360], [1548, 440, 200], [96, 432, 190], [18, 735, 260]] as const;

/** The market with its lights flickering, while the game loads. */
class Preloader extends Loading {
  private scene = this.root.querySelector<HTMLElement>('.picture')!;
  private lights: HTMLElement[] = [];
  private sizes = new ResizeObserver(() => this.fit(0));
  private zoom = 1;

  constructor() {
    super();
    this.sizes.observe(this.root);
    for (const [x, y, size] of LIGHTS) {
      const view = document.createElement('div');
      view.className = 'light';
      view.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px;background:radial-gradient(closest-side, #ffb04a80, #0000)`;
      this.scene.append(view);
      this.lights.push(view);
    }
    // Without the painting there is still the logo and the bar.
    this.scene.querySelector('img')!.decode().then(() => this.scene.classList.add('ready'), () => {});
  }

  /** Covers the frame. Phones look at the stall. */
  private fit(time: number) {
    const { clientWidth: width, clientHeight: height } = this.root;
    this.zoom = 1 + 0.05 * Math.min(1, time / 8);
    const scale = Math.max(width / WIDTH, height / HEIGHT) * this.zoom;
    this.scene.style.transform = `translate(${(width - WIDTH * scale) / 2}px, ${(height - HEIGHT * scale) / 2}px) scale(${scale})`;
  }

  protected override move(time: number) {
    this.fit(time);
    this.lights.forEach((light, i) => (light.style.opacity = String(0.65 + 0.16 * Math.sin(time * 2.3 + i * 1.7) + 0.12 * Math.sin(time * 11 + i * 4) * Math.sin(time * 1.1 + i))));
  }

  protected override close() {
    this.sizes.disconnect();
  }
}

export const preloader = new Preloader();
