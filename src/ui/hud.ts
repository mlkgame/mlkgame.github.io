import gsap from 'gsap';
import { money } from '../engine/money';
import { type Bonus, type Difficulty, ladder, RTP } from '../engine/math';
import type { CrashRound } from '../engine/round';
import type { Part } from '../engine/sound';
import chevron from '../site/icons/chevron-down.svg';
import down from '../site/icons/ladder-down.svg';
import expand from '../site/icons/expand.svg';
import gear from '../site/icons/gear.svg';
import knob from '../site/icons/ladder-knob.svg';
import list from '../site/icons/list.svg';
import minus from '../site/icons/minus.svg';
import plus from '../site/icons/plus.svg';
import shrink from '../site/icons/shrink.svg';
import shineCash from '../site/icons/shine-cash.svg';
import shineGo from '../site/icons/shine-go.svg';
import up from '../site/icons/ladder-up.svg';
import user from '../site/icons/user.svg';

/** Rungs shown from the knob up, and the distance between them in pixels. */
const ROWS = 5;
const RUNG = 37;
const NAMES = ['Pink Boy', 'Lucky Fox', 'Ronin', 'Mochi', 'Big Tanaka', 'Night Owl', 'Koi King', 'Zen Cat'];

/** What one game has different from the others. */
export interface Setup {
  title: string;
  logo: { src: string; width: number; height: number };
  difficulties: Difficulty[];
  bonus: Bonus;
  /** Cents. */
  bet: { min: number; max: number; step: number };
  topUp: number;
  /** The names of a step and of the chance to pass it, for the table of odds. */
  odds: { steps: string; pass: string };
  /** The points of How to play, and what has to be known about the table under them. */
  rules: string[];
  note: string;
}

interface Actions {
  /** Without it there is no GO button: the game itself is pressed. */
  go?(): void;
  cashOut(): void;
  setSound(part: Part, on: boolean): void;
  setStill(on: boolean): void;
}

export class Hud {
  locked = true;
  private still = false;
  private root = document.querySelector<HTMLElement>('#hud')!;
  private frame = document.querySelector<HTMLElement>('#frame')!;
  /** Floors built, as the ladder shows them. */
  private floor = 0;
  /** How far the player scrolled the ladder away from the current floor. */
  private peek = 0;
  /** The conveyor: which floor is level with the knob's place, and which floor the knob is on. */
  private belt = { at: 0, knob: 0 };
  private rungs: { label: HTMLElement; dot: HTMLElement }[] = [];
  private rungsFor = '';

  constructor(private round: CrashRound, private setup: Setup, actions: Actions, still: boolean, sound: (part: Part) => boolean) {
    const { title, logo, difficulties, bonus, odds, rules, note } = setup;
    this.root.innerHTML = `
      <div class="top">
        <img class="game-logo" src="${logo.src}" width="${logo.width}" height="${logo.height}" alt="${title}" />
        <div class="feed" aria-hidden="true">
          <span class="online"><i class="pulse"></i>On-line: <span data-online>32,498</span></span>
          <span class="feed-title">Live wins:</span>
          <div class="wins"><div class="track" data-wins></div></div>
        </div>
        <button class="square" data-full aria-label="Full screen"><img class="flip" src="${expand}" width="20" height="20" alt="" /></button>
      </div>
      <div class="ladder">
        <div class="rail">
          <button data-peek="1" aria-label="Higher multipliers"><img src="${up}" alt="" class="flip" /></button>
          <div class="pipe"><b></b><span data-dots></span><span class="knob"><img src="${knob}" width="69" height="69" alt="" /></span></div>
          <button data-peek="-1" aria-label="Lower multipliers"><img src="${down}" alt="" /></button>
        </div>
        <ol data-ladder aria-label="Multipliers"></ol>
      </div>
      <p class="toast" role="status" data-toast></p>
      <div class="sheet rules" data-sheet="rules" hidden>
        <h2>How to play</h2>
        <ol>
          ${rules.map((r) => `<li>${r}</li>`).join('')}
        </ol>
        <table>
          <thead><tr><th>Difficulty</th><th>${odds.steps}</th><th>${odds.pass}</th><th>Top win</th></tr></thead>
          <tbody>${difficulties.map((d) => `<tr><td>${d.label}</td><td>${d.steps}</td><td>${Math.round(d.land * 100)}%</td><td>x${ladder(d, bonus).at(-1)!.toFixed(2)}</td></tr>`).join('')}</tbody>
        </table>
        <p>${note} Average return: ${(RTP * 100).toFixed(1)}%.</p>
        <p>This is a demo with play money.</p>
      </div>
      <div class="sheet" data-sheet="settings" hidden>
        <h2>Settings</h2>
        <label>Sound Effects<input type="checkbox" role="switch" data-sound="effects" ${sound('effects') ? 'checked' : ''} /></label>
        <label>Background Music<input type="checkbox" role="switch" data-sound="music" ${sound('music') ? 'checked' : ''} /></label>
        <label>Animation off<input type="checkbox" role="switch" data-still ${still ? 'checked' : ''} /></label>
      </div>
      <div class="panel">
        <div class="cell balance">
          <div class="row"><span class="dim">Balance</span><button class="link" data-topup>Top up</button></div>
          <div class="value"><span class="coin">$</span><strong data-balance></strong></div>
        </div>
        <div class="cell difficulty">
          <button class="pick" data-levels aria-haspopup="true" aria-expanded="false"><span class="dim">Difficulty</span><strong data-difficulty aria-live="polite"></strong></button>
          <div class="arrows">
            <button data-level="1" aria-label="Harder"><img class="flip" src="${chevron}" width="16" height="16" alt="" /></button>
            <button data-level="-1" aria-label="Easier"><img src="${chevron}" width="16" height="16" alt="" /></button>
          </div>
          <div class="levels" role="group" aria-label="Difficulty" hidden>${difficulties.map((d, i) => `<button data-pick="${i}">${d.label}</button>`).join('')}</div>
        </div>
        <div class="cell bet">
          <div class="row"><span class="dim">Bet</span><button class="link" data-max>Max</button></div>
          <div class="value">
            <button class="coin soft" data-bet="-1" aria-label="Lower bet"><img src="${minus}" width="10" height="10" alt="" /></button>
            <span class="sum"><span class="coin">$</span><strong data-bet-value></strong></span>
            <button class="coin soft" data-bet="1" aria-label="Raise bet"><img src="${plus}" width="10" height="10" alt="" /></button>
          </div>
        </div>
        <button class="cell cash" data-cash>
          <img class="shine" src="${shineCash}" width="38" height="84" alt="" />
          <span>Cash out</span>
          <span class="value"><span class="coin">$</span><strong data-payout></strong></span>
        </button>
        ${actions.go ? `<span class="go-ring"><button class="go" data-go>GO<img class="shine" src="${shineGo}" width="38" height="84" alt="" /></button></span>` : ''}
        <button class="cell icon" data-open="rules" aria-label="Rules" aria-expanded="false"><img src="${list}" width="24" height="24" alt="" /></button>
        <button class="cell icon" data-open="settings" aria-label="Settings" aria-expanded="false"><img src="${gear}" width="24" height="24" alt="" /></button>
      </div>`;

    if (actions.go) this.on('[data-go]', actions.go);
    this.on('[data-cash]', actions.cashOut);
    this.on('[data-topup]', () => (round.balance += setup.topUp));
    this.on('[data-max]', () => (round.bet = this.betOf(Math.floor(round.balance / setup.bet.step) * setup.bet.step)));
    this.on('[data-bet]', (el) => (round.bet = this.betOf(round.bet + Number(el.dataset['bet']) * setup.bet.step)));
    this.on('[data-level]', (el) => (round.difficulty = this.shift(difficulties, round.difficulty, Number(el.dataset['level']))));
    this.on('[data-pick]', (el) => {
      round.difficulty = difficulties[Number(el.dataset['pick'])]!;
      this.showLevels(false);
      this.el('[data-levels]').focus();
    });
    this.el('[data-levels]').addEventListener('click', () => this.showLevels(Boolean(this.el('.levels').hidden)));
    document.addEventListener('pointerdown', (e) => {
      const at = e.target as Element;
      if (!at.closest('.difficulty')) this.showLevels(false);
      if (!at.closest('.sheet, [data-open]')) this.toggleSheet('');
    });
    this.on('[data-peek]', (el) => {
      const at = Math.max(0, Math.min(round.multipliers.length - ROWS + 1, this.floor + this.peek + Number(el.dataset['peek'])));
      this.peek = at - this.floor;
      this.moveBelt();
    });
    this.on('[data-open]', (el) => this.toggleSheet(el.dataset['open']!));
    for (const box of this.root.querySelectorAll<HTMLInputElement>('[data-sound]')) {
      box.addEventListener('change', () => actions.setSound(box.dataset['sound'] as Part, box.checked));
    }
    const animation = this.el('[data-still]');
    const setStill = (on: boolean) => {
      this.still = on;
      this.frame.classList.toggle('still', on);
      actions.setStill(on);
    };
    animation.addEventListener('change', (e) => setStill((e.target as HTMLInputElement).checked));
    setStill(still);
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      this.toggleSheet('');
      this.showLevels(false);
    });

    const full = this.el('[data-full]');
    // iPhone Safari cannot put a page element in full screen.
    if (!document.fullscreenEnabled) full.hidden = true;
    full.addEventListener('click', () => void (document.fullscreenElement ? document.exitFullscreen() : this.frame.requestFullscreen()));

    document.addEventListener('fullscreenchange', () => {
      const on = Boolean(document.fullscreenElement);
      full.querySelector('img')!.src = on ? shrink : expand;
      full.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
    });

    this.startFeed();
    this.render();
  }

  lock(locked: boolean) {
    this.locked = locked;
    if (locked && this.peek) {
      this.peek = 0;
      this.moveBelt();
    }
    this.render();
  }

  /** Runs the ladder to the floor just built, or back to the ground. */
  climb(floor: number) {
    this.floor = floor;
    this.peek = 0;
    this.renderLadder();
    this.moveBelt();
    if (floor) gsap.fromTo(this.el('.knob img'), { scale: 1.45 }, { scale: 1, duration: 0.5, ease: 'back.out(3)', overwrite: true });
  }

  /** The multipliers have doubled: they and the prize flare up. */
  boost() {
    this.render();
    if (this.still) return;
    for (const el of [this.el('[data-ladder]'), this.el('[data-cash]')]) {
      el.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(2.2)', scale: 1.1, offset: 0.2 }, { filter: 'brightness(1)' }], { duration: 900, easing: 'ease-out' });
    }
  }

  /** On narrow screens the ladder leaves while a big announcement is up. */
  giveWay(on: boolean) {
    this.root.classList.toggle('sign-up', on);
  }

  /** Darkens the picture behind the top row, from 0 to 1: the blizzard blows in bright clouds. */
  shade(amount: number) {
    this.root.style.setProperty('--shade', amount.toFixed(2));
  }

  /** Says something to those who cannot see the scene. */
  tell(text: string) {
    this.el('[data-toast]').textContent = text;
  }

  render() {
    const { round, locked, setup } = this;
    const idle = round.phase === 'idle' && !locked;
    this.el('[data-balance]').textContent = money(round.balance);
    this.el('[data-bet-value]').textContent = money(round.bet);
    this.el('[data-difficulty]').textContent = round.difficulty.label;
    this.el('[data-payout]').textContent = money(round.step ? round.payout : round.bet);
    this.each('[data-go]', (b) => (b.disabled = locked || !round.canDrop));
    this.button('[data-cash]').disabled = locked || round.phase !== 'waiting';
    this.button('[data-topup]').disabled = this.button('[data-max]').disabled = !idle;
    this.each('[data-bet]', (b) => (b.disabled = !idle || this.betOf(round.bet + Number(b.dataset['bet']) * setup.bet.step) === round.bet));
    this.each('[data-level]', (b) => (b.disabled = !idle || this.shift(setup.difficulties, round.difficulty, Number(b.dataset['level'])) === round.difficulty));
    this.button('[data-levels]').disabled = !idle;
    if (!idle) this.showLevels(false);
    this.each('[data-pick]', (b) => b.setAttribute('aria-pressed', String(setup.difficulties[Number(b.dataset['pick'])] === round.difficulty)));
    this.renderLadder();
  }

  /** Height the controls take at the bottom. On phones GO sticks out of the panel, so it counts too. */
  footprint() {
    const phone = matchMedia('(max-width: 860px)').matches;
    const top = (phone && this.root.querySelector('.go-ring') || this.el('.panel')).getBoundingClientRect().top;
    return this.frame.getBoundingClientRect().bottom - top + (phone ? 6 : 2);
  }

  private renderLadder() {
    const { multipliers, difficulty } = this.round;
    const ladderId = `${difficulty.id} ${this.round.boost}`;
    // A finished round keeps its numbers on show until the tower is taken down.
    const showing = this.round.phase === 'idle' && this.floor > 0;
    if (this.rungsFor !== ladderId && !showing) {
      this.rungsFor = ladderId;
      this.root.classList.toggle('boosted', this.round.boost > 1);
      this.el('[data-ladder]').innerHTML = multipliers.map((m) => `<li><small>x</small> ${m.toFixed(2)}</li>`).join('');
      this.el('[data-dots]').innerHTML = '<i></i>'.repeat(multipliers.length);
      const labels = this.root.querySelectorAll<HTMLElement>('[data-ladder] li');
      const dots = this.root.querySelectorAll<HTMLElement>('[data-dots] i');
      this.rungs = [...labels].map((label, i) => ({ label, dot: dots[i]! }));
      this.placeRungs();
    }
    this.rungs.forEach(({ label }, i) => {
      if (i + 1 === this.floor) label.setAttribute('aria-current', 'step');
      else label.removeAttribute('aria-current');
    });
    const at = this.floor + this.peek;
    this.each('[data-peek]', (b) => (b.disabled = b.dataset['peek'] === '1' ? at > multipliers.length - ROWS : at <= 0));
  }

  private moveBelt() {
    const { belt, floor, peek } = this;
    const at = floor + peek;
    const duration = Math.min(1.2, 0.45 + 0.06 * Math.abs(at - belt.at));
    gsap.to(belt, { at, knob: floor, duration, ease: 'power2.out', overwrite: true, onUpdate: () => this.placeRungs() });
  }

  /** Rungs ride down past the knob: they grow in at the top and shrink away under it. */
  private placeRungs() {
    const { at, knob } = this.belt;
    this.rungs.forEach(({ label, dot }, i) => {
      const row = i + 1 - at;
      const size = Math.max(0, Math.min(1, row > 0 ? ROWS - row : 1.75 + row));
      label.style.transform = `translateY(${-row * RUNG}px) scale(${size})`;
      dot.style.transform = `translateY(${-row * RUNG}px) scale(${size})`;
      label.style.opacity = dot.style.opacity = String(size);
      label.style.visibility = dot.style.visibility = size ? '' : 'hidden';
    });
    // The knob only leaves its place while the player looks at other floors.
    const away = knob - at;
    this.root.style.setProperty('--away', `${-away * RUNG}px`);
    this.root.style.setProperty('--belt', `${at * RUNG}px`);
    this.el('.knob').style.opacity = away > ROWS - 0.5 || away < -1 ? '0' : '1';
  }

  private showLevels(open: boolean) {
    this.el('.levels').hidden = !open;
    this.el('[data-levels]').setAttribute('aria-expanded', String(open));
    if (open) this.toggleSheet('');
  }

  private betOf(cents: number) {
    const { min, max } = this.setup.bet;
    return Math.min(max, Math.max(min, cents));
  }

  private toggleSheet(name: string) {
    if (name) this.showLevels(false);
    this.root.querySelectorAll<HTMLElement>('[data-sheet]').forEach((s) => (s.hidden = s.dataset['sheet'] !== name || !s.hidden));
    this.each('[data-open]', (b) => b.setAttribute('aria-expanded', String(!this.el(`[data-sheet="${b.dataset['open']}"]`).hidden)));
  }

  /** Simulated activity: this is a demo with no server behind it. */
  private startFeed() {
    const win = () => {
      const name = NAMES[Math.floor(Math.random() * NAMES.length)];
      return `<span class="won"><img src="${user}" width="10" height="10" alt="" />${name}<strong>+$${money(Math.round(Math.random() ** 3 * 4_000_000) + 1000)}</strong></span>`;
    };
    const track = this.el('[data-wins]');
    track.innerHTML = Array.from({ length: 20 }, win).join('');
    // The row melts away on the right. A mask on the whole row would switch off the blur behind the wins, so each wears its own part of it.
    const mask = () => {
      const room = track.parentElement!.clientWidth;
      track.style.setProperty('--room', `${room}px`);
      for (const win of track.children as HTMLCollectionOf<HTMLElement>) {
        win.style.setProperty('--at', `${win.offsetLeft}px`);
        win.hidden = win.offsetLeft > room;
      }
    };
    new ResizeObserver(mask).observe(track.parentElement!);
    // Each new win slides in first and pushes the others to the right.
    const next = () => {
      setTimeout(next, 1200 + Math.random() * 2200);
      if (document.hidden) return;
      track.insertAdjacentHTML('afterbegin', win());
      track.lastElementChild!.remove();
      mask();
      const width = (track.children[1] as HTMLElement).offsetLeft;
      if (width && !this.still) track.animate([{ '--shift': `${-width}px` }, { '--shift': '0px' }], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' });
    };
    next();
    let online = 32498;
    setInterval(() => {
      online += Math.round((Math.random() - 0.5) * 30);
      this.el('[data-online]').textContent = online.toLocaleString('en-US');
    }, 2500);
  }

  private shift<T>(items: T[], value: T, by: number): T {
    return items[Math.min(items.length - 1, Math.max(0, items.indexOf(value) + by))]!;
  }

  private el(selector: string) {
    return this.root.querySelector<HTMLElement>(selector)!;
  }

  private button(selector: string) {
    return this.root.querySelector<HTMLButtonElement>(selector)!;
  }

  private each(selector: string, run: (b: HTMLButtonElement) => void) {
    this.root.querySelectorAll<HTMLButtonElement>(selector).forEach(run);
  }

  private on(selector: string, run: (el: HTMLElement) => void) {
    this.each(selector, (b) =>
      b.addEventListener('click', () => {
        run(b);
        this.render();
      }),
    );
  }
}
