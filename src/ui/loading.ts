import './loading.css';

/** ?loading=30 keeps the screen for at least 30 seconds, for a good look at it. */
const LEAST = Number(new URLSearchParams(location.search).get('loading')) || 2;

/** The screen shown while a game loads. It does without PixiJS, which is part of what is loading. */
export class Loading {
  protected root = document.querySelector<HTMLElement>('#preloader')!;
  protected still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private bar = this.root.querySelector<HTMLElement>('.meter b')!;
  private percent = this.root.querySelector<HTMLElement>('strong')!;
  private started = performance.now();
  private last = this.started;
  private loaded = 0;
  private shown = 0;
  private full?: () => void;
  private gone = false;

  constructor() {
    requestAnimationFrame((now) => this.tick(now));
  }

  /** How much of the game has arrived, 0 to 1. */
  progress(share: number) {
    this.loaded = Math.max(this.loaded, share);
  }

  /** Runs the bar to its end and uncovers the game. */
  async finish() {
    this.loaded = 1;
    await new Promise<void>((done) => (this.full = done));
    this.root.classList.add('done');
    setTimeout(() => {
      this.gone = true;
      this.close();
      this.root.remove();
    }, 550);
  }

  fail() {
    this.root.classList.add('failed');
    this.root.querySelector('.status span')!.textContent = 'The game did not load. Refresh the page to try again.';
  }

  /** What the picture does on every frame, for those who like motion. */
  protected move(_time: number, _dt: number) {}

  /** The screen is leaving the page. */
  protected close() {}

  private tick(now: number) {
    if (this.gone) return;
    requestAnimationFrame((next) => this.tick(next));
    // Unpacking the game holds frames up; nothing should jump after that.
    const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    this.count(dt, (now - this.started) / 1000);
    if (!this.still) this.move((now - this.started) / 1000, dt);
  }

  private count(dt: number, time: number) {
    const aim = Math.min(this.loaded, time / LEAST);
    this.shown = Math.max(this.shown, Math.min(aim, this.shown + (aim - this.shown) * Math.min(1, dt * 7) + dt * 0.02));
    const percent = Math.floor(this.shown * 100 + 0.01);
    this.bar.style.transform = `scaleX(${this.shown})`;
    if (this.percent.textContent !== `${percent}%`) {
      this.percent.textContent = `${percent}%`;
      this.root.querySelector('.meter')!.setAttribute('aria-valuenow', String(percent));
    }
    if (this.shown >= 1) this.full?.();
  }
}
