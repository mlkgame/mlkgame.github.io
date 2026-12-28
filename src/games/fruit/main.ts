import { secureRandom } from '../../engine/math';
import { money } from '../../engine/money';
import { CrashRound } from '../../engine/round';
import { Sound } from '../../engine/sound';
import logo from '../../site/img/logo-fruit-heist.webp';
import { Hud } from '../../ui/hud';
import { BET, BONUS, DIFFICULTIES, pickFruit, START_BALANCE, TOP_UP } from './config';
import { FONT } from './look';
import { preloader } from './preloader';
import { MarketScene } from './scene';
import { pitchOf, type SoundName } from './sounds';

const NUMBERS = ['Left', 'Middle', 'Right'];
const VOLUMES: Partial<Record<SoundName, number>> = { snore: 0.3, hover: 0.25, thunder: 0.4, steps: 0.4, scream: 0.75, thief: 0.8, bonus: 0.9, squeak: 0.7 };
/** The music steps back for so many seconds. */
const DUCK: Partial<Record<SoundName, number>> = { scream: 3.4, bonus: 2.4 };

const round = new CrashRound(START_BALANCE, BET.start, DIFFICULTIES[1]!, secureRandom, BONUS);
const scene = new MarketScene();
const artists = ['music', 'effects'].map((name) => new Worker(new URL('./sounds.worker.ts', import.meta.url), { type: 'module', name }));
const sound = new Sound<SoundName>(artists, { night: 0.16 }, { name: 'music', volume: 0.5 });
scene.onSound = (name, delay = 0) => {
  // The same clip never sounds quite the same twice.
  sound.play(name, { rate: 0.96 + Math.random() * 0.08, volume: VOLUMES[name] ?? 0.6, delay, echo: 0.25 });
  if (DUCK[name]) sound.duck(DUCK[name]);
};

/** Starts switched off for people who ask their system for less motion. */
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hud = new Hud(round, {
  title: 'Fruit Heist',
  logo: { src: logo, width: 111, height: 74 },
  difficulties: DIFFICULTIES,
  bonus: BONUS,
  bet: BET,
  topUp: TOP_UP,
  odds: { steps: 'Fruits', pass: 'Safe' },
  rules: [
    'Choose your bet and difficulty.',
    'Choose one of the three chests. The first one places the bet.',
    'An <strong>apple</strong>, an <strong>orange</strong> or a <strong>banana</strong> goes into the basket and raises the multiplier.',
    'A <strong>cherry</strong> or a <strong>strawberry</strong> is a super bonus: it also doubles the multiplier.',
    'Press Cash out between chests to win your bet times the multiplier.',
    'A <strong>rat</strong> bites the thief, his scream wakes the seller, and the bet is lost.',
  ],
  note: `Safe is the chance that a chest hides a fruit and not a rat; it is the same for all three. Top win is without super bonuses; about one chest in ${Math.round(1 / BONUS.chance)} brings one, never the first. The last fruit pays out by itself.`,
}, { cashOut, setSound: (part, on) => sound.turn(part, on), setStill: (on) => (scene.still = on) }, still, (part) => sound.enabled(part));
scene.still = still;
scene.onSign = (shown) => hud.giveWay(shown);

/** The chests are buttons laid over the painting, so that a keyboard and a screen reader can reach them too. */
const root = document.querySelector<HTMLElement>('#hud')!;
root.querySelector('.panel')!.insertAdjacentHTML(
  'beforebegin',
  `<p class="prompt" aria-live="polite"><span></span></p><div class="chests" role="group" aria-label="Chests">${NUMBERS.map((n) => `<button aria-label="${n} chest" disabled></button>`).join('')}</div>`,
);
const prompt = root.querySelector<HTMLElement>('.prompt span')!;
const chests = [...root.querySelectorAll<HTMLButtonElement>('.chests button')];
scene.onPlace = (places) => places.forEach((p, i) => Object.assign(chests[i]!.style, { left: `${p.left}px`, top: `${p.top}px`, width: `${p.width}px`, height: `${p.height}px` }));
chests.forEach((chest, i) => {
  chest.addEventListener('click', () => void pick(i));
  for (const [type, on] of [['pointerenter', true], ['focus', true], ['pointerleave', false], ['blur', false]] as const) {
    chest.addEventListener(type, () => (!on || !chest.disabled) && scene.hover(i, on));
  }
});

function say(text: string, tone: '' | 'good' | 'bad' = '') {
  if (prompt.textContent === text) return;
  prompt.textContent = text;
  prompt.className = tone;
  if (!scene.still) prompt.animate([{ scale: 0.7, opacity: 0 }, { scale: 1.08, opacity: 1, offset: 0.6 }, { scale: 1 }], { duration: 320, easing: 'ease-out' });
}

/** Locks the controls while something happens, and tells the player what to do when it is over. */
function lock(on: boolean) {
  hud.lock(on);
  refresh();
}

function refresh() {
  const free = !hud.locked && round.canDrop;
  chests.forEach((chest, i) => {
    chest.disabled = !free;
    if (!free) scene.hover(i, false);
    else if (chest.matches(':hover')) scene.hover(i, true);
  });
  scene.inviting = free;
  if (hud.locked) return;
  if (!round.canDrop) say('Not enough money: lower the bet or top up');
  else if (round.phase === 'idle') say('Choose a chest');
  else say('Choose another chest or cash out');
}

/**
 * For showing things without waiting for luck: ?crash=3 puts a rat into the third chest (?crash=99 leaves none),
 * ?gold=2 makes the second fruit a super bonus.
 */
const asked = (name: string) => Number(new URLSearchParams(location.search).get(name)) || undefined;
const forced = asked('crash');
round.forceGoldenAt = asked('gold');
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function pick(index: number) {
  if (!round.canDrop || hud.locked) return;
  // The rounds are decided before the first chest opens; which of the three it is changes nothing.
  const drop = round.drop(forced);
  const reached = round.multipliers[drop.step - 1]!;
  lock(true);
  say('Shhh…');
  if (drop.landed) {
    const fruit = pickFruit(drop.golden);
    const value = drop.golden ? reached * round.bonus.times : reached;
    await scene.steal(index, fruit, value, drop.golden);
    sound.play('note', { rate: pitchOf(drop.step), volume: 0.45, echo: 0.4 });
    const result = round.settle();
    hud.climb(drop.step);
    if (drop.golden) hud.boost();
    hud.tell(`${fruit.label.toLowerCase()}, multiplier ${value.toFixed(2)}`);
    if (result) await win(result.payout);
  } else {
    setTimeout(() => say('A rat! Run!', 'bad'), scene.still ? 0 : 900);
    await scene.bite(index);
    round.settle();
    hud.render();
    hud.tell('The seller woke up. The bet is lost.');
    hud.climb(0);
    await scene.reset();
  }
  lock(false);
}

async function cashOut() {
  if (round.phase !== 'waiting' || hud.locked) return;
  hud.lock(true);
  const { payout } = round.cashOut();
  refresh();
  await win(payout);
  lock(false);
}

async function win(payout: number) {
  hud.render();
  say('A clean getaway!', 'good');
  hud.tell(`You won $${money(payout)}`);
  sound.play('win', { echo: 0.3, volume: 0.8 });
  sound.duck(2.6);
  await Promise.all([scene.escape(`$${money(payout)}`), pause(1300)]);
  hud.climb(0);
  await scene.reset();
}

const frame = document.querySelector<HTMLElement>('#frame')!;
frame.addEventListener('click', (e) => {
  const at = e.target as Element;
  if (at.closest('button:not([data-cash], .chests button), input')) sound.play('click', { volume: 0.5 });
  // Bets and money can change what may be opened.
  if (at.closest('.panel')) refresh();
});
frame.addEventListener('pointerdown', (e) => {
  if (hud.locked && !(e.target as Element).closest('.panel, .sheet, .top')) scene.hurry();
});
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  const { left, top, width, height } = frame.getBoundingClientRect();
  const within = (v: number) => Math.max(-1, Math.min(1, v));
  scene.follow(within(((e.clientX - left) / width) * 2 - 1), within(((e.clientY - top) / height) * 2 - 1));
});

try {
  // The canvas draws text with the font of the game, so it has to be there first.
  await document.fonts.load(`40px "${FONT}"`);
  scene.onProgress = (share) => preloader.progress(share);
  scene.controls = () => hud.footprint();
  scene.ladder = () => root.querySelector('.rail')!.getBoundingClientRect().bottom - root.getBoundingClientRect().top;
  await scene.init(document.querySelector<HTMLElement>('#stage')!);
  await preloader.finish();
  root.inert = false;
  lock(false);
} catch (error) {
  console.error(error);
  preloader.fail();
}
