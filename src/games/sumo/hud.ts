import { money } from '../../engine/money';
import type { CrashRound } from '../../engine/round';
import chevron from '../../site/icons/chevron-down.svg';
import down from '../../site/icons/ladder-down.svg';
import dot from '../../site/icons/dot.svg';
import expand from '../../site/icons/expand.svg';
import gear from '../../site/icons/gear.svg';
import knob from '../../site/icons/ladder-knob.svg';
import list from '../../site/icons/list.svg';
import shineCash from '../../site/icons/shine-cash.svg';
import shineGo from '../../site/icons/shine-go.svg';
import up from '../../site/icons/ladder-up.svg';
import user from '../../site/icons/user.svg';
import logo from '../../site/img/logo-grand-stack.webp';
import { BETS, DIFFICULTIES, TOP_UP } from './config';

const ROWS = 5;
const NAMES = ['Pink Boy', 'Lucky Fox', 'Ronin', 'Mochi', 'Big Tanaka', 'Night Owl', 'Koi King', 'Zen Cat'];

interface Actions {
  go(): void;
  cashOut(): void;
  setSound(on: boolean): void;
  setCalm(on: boolean): void;
}

export class Hud {
  locked = true;
  private root = document.querySelector<HTMLElement>('#hud')!;
  private frame = document.querySelector<HTMLElement>('#frame')!;
  /** How far the player scrolled the ladder away from the current floor. */
  private peek = 0;

  constructor(private round: CrashRound, actions: Actions, calm: boolean) {
    this.root.innerHTML = `
      <div class="top">
        <img class="game-logo" src="${logo}" width="120" height="60" alt="Grand Stack" />
        <div class="feed" aria-hidden="true">
          <span class="online"><img src="${dot}" width="4" height="4" alt="" />On-line: <span data-online>32,498</span></span>
          <span>Live wins:</span>
          <div class="wins"><div class="track" data-wins></div></div>
        </div>
        <button class="square" data-full aria-label="Full screen"><img class="flip" src="${expand}" width="20" height="20" alt="" /></button>
      </div>
      <div class="ladder">
        <div class="rail">
          <button data-peek="1" aria-label="Higher multipliers"><img src="${up}" alt="" class="flip" /></button>
          <div class="pipe">${'<i></i>'.repeat(ROWS - 1)}<b></b><img class="knob" src="${knob}" width="69" height="69" alt="" /></div>
          <button data-peek="-1" aria-label="Lower multipliers"><img src="${down}" alt="" /></button>
        </div>
        <ol data-ladder aria-label="Multipliers"></ol>
      </div>
      <p class="toast" role="status" data-toast></p>
      <div class="sheet" data-sheet="history" hidden><h2>Last rounds</h2><ul data-history></ul></div>
      <div class="sheet" data-sheet="settings" hidden>
        <h2>Settings</h2>
        <label>Sound<input type="checkbox" data-sound checked /></label>
        <label>Less motion<input type="checkbox" data-calm ${calm ? 'checked' : ''} /></label>
      </div>
      <div class="panel">
        <div class="cell balance">
          <div class="row"><span class="dim">Balance</span><button class="link" data-topup>Top up</button></div>
          <div class="value"><span class="coin">$</span><strong data-balance></strong></div>
        </div>
        <div class="cell difficulty">
          <div><span class="dim">Difficulty</span><strong data-difficulty aria-live="polite"></strong></div>
          <div class="arrows">
            <button data-level="1" aria-label="Harder"><img class="flip" src="${chevron}" width="16" height="16" alt="" /></button>
            <button data-level="-1" aria-label="Easier"><img src="${chevron}" width="16" height="16" alt="" /></button>
          </div>
        </div>
        <div class="cell bet">
          <div class="row"><span class="dim">Bet</span><button class="link" data-max>Max</button></div>
          <div class="value">
            <button class="coin soft" data-bet="-1" aria-label="Lower bet">-</button>
            <span class="coin">$</span><strong data-bet-value></strong>
            <button class="coin soft" data-bet="1" aria-label="Raise bet">+</button>
          </div>
        </div>
        <button class="cell cash" data-cash>
          <img class="shine" src="${shineCash}" width="38" height="84" alt="" />
          <span>Cash out</span>
          <span class="value"><span class="coin">$</span><strong data-payout></strong></span>
        </button>
        <span class="go-ring"><button class="go" data-go>GO<img class="shine" src="${shineGo}" width="38" height="84" alt="" /></button></span>
        <button class="cell icon" data-open="history" aria-label="Last rounds" aria-expanded="false"><img src="${list}" width="24" height="24" alt="" /></button>
        <button class="cell icon" data-open="settings" aria-label="Settings" aria-expanded="false"><img src="${gear}" width="24" height="24" alt="" /></button>
      </div>`;

    this.on('[data-go]', actions.go);
    this.on('[data-cash]', actions.cashOut);
    this.on('[data-topup]', () => (round.balance += TOP_UP));
    this.on('[data-max]', () => (round.bet = BETS.findLast((b) => b <= round.balance) ?? BETS[0]!));
    this.on('[data-bet]', (el) => (round.bet = this.shift(BETS, round.bet, Number(el.dataset['bet']))));
    this.on('[data-level]', (el) => (round.difficulty = this.shift(DIFFICULTIES, round.difficulty, Number(el.dataset['level']))));
    this.on('[data-peek]', (el) => (this.peek += Number(el.dataset['peek'])));
    this.on('[data-open]', (el) => this.toggleSheet(el.dataset['open']!));
    this.el('[data-sound]').addEventListener('change', (e) => actions.setSound((e.target as HTMLInputElement).checked));
    this.el('[data-calm]').addEventListener('change', (e) => actions.setCalm((e.target as HTMLInputElement).checked));
    document.addEventListener('keydown', (e) => e.key === 'Escape' && this.toggleSheet(''));

    const full = this.el('[data-full]');
    // iPhone Safari cannot put a page element in full screen.
    if (!document.fullscreenEnabled) full.hidden = true;
    full.addEventListener('click', () => void (document.fullscreenElement ? document.exitFullscreen() : this.frame.requestFullscreen()));

    this.startFeed();
    this.render();
  }

  lock(locked: boolean) {
    this.locked = locked;
    this.peek = 0;
    this.render();
  }

  render() {
    const { round, locked } = this;
    const idle = round.phase === 'idle' && !locked;
    this.el('[data-balance]').textContent = money(round.balance);
    this.el('[data-bet-value]').textContent = money(round.bet);
    this.el('[data-difficulty]').textContent = round.difficulty.label;
    this.el('[data-payout]').textContent = money(round.step ? round.payout : round.bet);
    this.button('[data-go]').disabled = locked || !round.canDrop;
    this.button('[data-cash]').disabled = locked || round.phase !== 'waiting';
    this.button('[data-topup]').disabled = this.button('[data-max]').disabled = !idle;
    this.each('[data-bet]', (b) => (b.disabled = !idle || this.shift(BETS, round.bet, Number(b.dataset['bet'])) === round.bet));
    this.each('[data-level]', (b) => (b.disabled = !idle || this.shift(DIFFICULTIES, round.difficulty, Number(b.dataset['level'])) === round.difficulty));
    this.renderLadder();
    this.renderHistory();
  }

  announce(payout: number) {
    const toast = this.el('[data-toast]');
    toast.textContent = payout > 0 ? `You won $${money(payout)}` : 'The tower fell';
    toast.className = `toast show ${payout > 0 ? 'win' : 'lose'}`;
    setTimeout(() => toast.classList.remove('show'), 1900);
  }

  fail() {
    this.el('[data-toast]').textContent = 'The game did not load. Refresh the page to try again.';
    this.el('[data-toast]').className = 'toast show lose';
  }

  /** Five rungs, the current floor at the bottom, exactly as in the Figma layout. */
  private renderLadder() {
    const { multipliers, step } = this.round;
    const current = Math.max(step, 1) - 1;
    const last = Math.max(0, multipliers.length - ROWS);
    const first = Math.min(last, Math.max(0, current + this.peek));
    this.peek = first - Math.min(last, current);
    this.el('[data-ladder]').innerHTML = multipliers
      .slice(first, first + ROWS)
      .map((m, i) => `<li${first + i === current ? ' aria-current="step"' : ''}><small>x</small> ${m.toFixed(2)}</li>`)
      .join('');
    this.root.style.setProperty('--row', String(current - first));
    this.el('.pipe').classList.toggle('away', current < first || current >= first + ROWS);
    this.each('[data-peek]', (b) => (b.disabled = b.dataset['peek'] === '1' ? first === last : first === 0));
  }

  private renderHistory() {
    this.el('[data-history]').innerHTML =
      this.round.history
        .map((r) => `<li><span>${r.difficulty}, bet $${money(r.bet)}</span><strong class="${r.payout ? 'win' : 'lose'}">${r.payout ? `x${r.multiplier.toFixed(2)} +$${money(r.payout)}` : 'Fell'}</strong></li>`)
        .join('') || '<li class="empty">Press GO to play your first round.</li>';
  }

  private toggleSheet(name: string) {
    this.root.querySelectorAll<HTMLElement>('[data-sheet]').forEach((s) => (s.hidden = s.dataset['sheet'] !== name || !s.hidden));
    this.each('[data-open]', (b) => b.setAttribute('aria-expanded', String(!this.el(`[data-sheet="${b.dataset['open']}"]`).hidden)));
  }

  /** Simulated activity: this is a demo with no server behind it. */
  private startFeed() {
    const win = () => {
      const name = NAMES[Math.floor(Math.random() * NAMES.length)];
      return `<span class="won"><img src="${user}" width="10" height="10" alt="" />${name}<strong>+$${money(Math.round(Math.random() ** 3 * 4_000_000) + 1000)}</strong></span>`;
    };
    const half = Array.from({ length: 8 }, win).join('');
    this.el('[data-wins]').innerHTML = half + half;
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
