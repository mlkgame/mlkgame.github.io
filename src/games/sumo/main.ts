import { secureRandom } from '../../engine/math';
import { money } from '../../engine/money';
import { CrashRound } from '../../engine/round';
import { Sound } from '../../engine/sound';
import logo from '../../site/img/logo-sumo-stack.webp';
import { BET, BONUS, CLOSE_CALL, DIFFICULTIES, START_BALANCE, TOP_UP } from './config';
import { Hud } from '../../ui/hud';
import { preloader } from './preloader';
import { SumoScene } from './scene';
import { pitchOf, type SoundName } from './sounds';
import { LAUGH_AT } from './speech';

/** Soft enough to forget about. */
const MUSIC = 0.85;

const round = new CrashRound(START_BALANCE, BET.start, DIFFICULTIES[1]!, secureRandom, BONUS);
const scene = new SumoScene();
const artists = [
  new Worker(new URL('./sounds.worker.ts', import.meta.url), { type: 'module', name: 'music' }),
  new Worker(new URL('./sounds.worker.ts', import.meta.url), { type: 'module', name: 'effects' }),
];
const sound = new Sound<SoundName>(artists, { yard: 0.22, storm: 0 }, { name: 'music', volume: MUSIC });
scene.onSign = (shown) => hud.giveWay(shown);
scene.onWeather = (storm, space) => {
  sound.surround({ yard: 0.22 * (1 - storm) * (1 - space), storm: 0.34 * storm });
  hud.shade(storm);
};
scene.onSound = (name, step) => {
  // The same clip never sounds quite the same twice.
  const rate = 0.96 + Math.random() * 0.08;
  if (name === 'land') {
    sound.play('land', { rate, volume: 0.7 });
    sound.play('note', { rate: pitchOf(step), delay: 0.05, volume: 0.5, echo: 0.4 });
  } else if (name === 'pop') sound.play('pop', { rate: 1 + step * 0.09, volume: 0.6 });
  else if (name === 'crane') sound.play('crane', { rate, volume: 0.35 });
  else if (name === 'bonus') sound.play('bonus', { echo: 0.35 });
  else if (name === 'golden') sound.play('golden', { volume: 0.8, echo: 0.4 });
  else if (name === 'teeter') sound.play('teeter', { volume: 0.9 });
  else if (name === 'phew') sound.play('phew', { volume: 0.9, echo: 0.3 });
  else if (name === 'groan') sound.play('groan', { rate: rate * rate, volume: 0.26 * scene.near, delay: 0.04 });
  else if (name === 'laugh') sound.play('laugh', { volume: 0.36 * scene.near, delay: LAUGH_AT, echo: 0.25 });
  else if (name === 'crash') sound.play('crash', { rate, volume: 1.15 });
  else sound.play(name, { rate, volume: 0.55 });
  const rest = { crash: 2.4, bonus: 2.6, teeter: 2 }[name as string];
  if (rest) sound.duck(rest);
};
/** Cuts his words short when something happens to him. */
let hush: (() => void) | undefined;
scene.onTalk = (phrase, near) => {
  hush?.();
  hush = phrase === null ? undefined : sound.play(`talk${phrase}`, { volume: 0.32 * near, echo: 0.25 });
};
/** Starts switched off for people who ask their system for less motion. */
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hud = new Hud(round, {
  title: 'Sumo Stack',
  logo: { src: logo, width: 128, height: 64 },
  difficulties: DIFFICULTIES,
  bonus: BONUS,
  bet: BET,
  topUp: TOP_UP,
  odds: { steps: 'Floors', pass: 'Lands' },
  rules: [
    'Choose your bet and difficulty.',
    'Press GO. The crane drops a house on the tower.',
    'Every house that lands raises the multiplier.',
    'Now and then a <strong>golden house</strong> hangs on the crane: if it lands, the multiplier doubles.',
    'Press Cash out between drops to win your bet times the multiplier.',
    'If a house falls, the round ends and the bet is lost.',
  ],
  note: `Lands is the chance that one drop holds. Top win is without golden houses; about one drop in ${Math.round(1 / BONUS.chance)} brings one, never the first. The top floor pays out by itself.`,
}, { go, cashOut, setSound: (part, on) => sound.turn(part, on), setStill: (on) => (scene.still = on) }, still, (part) => sound.enabled(part));
scene.still = still;

/**
 * For showing things without waiting for luck: ?crash=3 makes the third drop fail (?crash=99 never fails),
 * ?gold=2 makes the second house golden, ?close=3 makes the third one all but fall.
 */
const asked = (name: string) => Number(new URLSearchParams(location.search).get(name)) || undefined;
const forced = asked('crash');
round.forceGoldenAt = asked('gold');
const closeAt = asked('close');
/** Landings since the last close call. */
let calm = 0;
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function go() {
  if (!round.canDrop || hud.locked) return;
  const drop = round.drop(forced);
  hud.lock(true);
  // The golden house and the last floor have their own show.
  const plain = drop.landed && !drop.golden && drop.step < round.difficulty.steps;
  const wanted = plain && (drop.step === closeAt || (drop.step > 1 && Math.random() < calm * CLOSE_CALL));
  // With animation off a drop takes no time: the pause keeps a double click from being two drops.
  const [close] = await Promise.all([scene.drop(drop, wanted), pause(300)]);
  if (plain) calm = close ? 0 : calm + 1;
  const reached = round.multipliers[drop.step - 1]!;
  const boosted = round.boost > 1;
  const result = round.settle();
  if (drop.landed) {
    if (drop.golden) {
      // The ladder runs up first, then doubles while the sign is on.
      hud.climb(drop.step);
      hud.boost();
      await scene.showBonus(drop.step);
    }
    if (close) {
      hud.tell('The house almost fell, but it holds.');
      await scene.showRelief(drop.step);
    }
    scene.showMultiplier(drop.step, drop.golden ? reached * round.bonus.times : reached, boosted || drop.golden);
    hud.climb(drop.step);
    if (drop.goldenNext) hud.tell('A golden house is on the crane. It doubles the multiplier if it lands.');
  }
  if (result) await end(drop.step, result.payout);
  hud.lock(false);
}

async function cashOut() {
  if (round.phase !== 'waiting' || hud.locked) return;
  hud.lock(true);
  const { step } = round;
  await end(step, round.cashOut().payout);
  hud.lock(false);
}

async function end(step: number, payout: number) {
  hud.render();
  // The scene shows the outcome in big letters; this is for screen readers.
  hud.tell(payout > 0 ? `You won $${money(payout)}` : 'The tower fell');
  if (payout > 0) {
    sound.play('win', { echo: 0.3 });
    sound.duck(2.6);
    await Promise.all([scene.celebrate(step, `$${money(payout)}`), pause(1300)]);
  }
  hud.climb(0);
  await scene.reset();
}

const frame = document.querySelector<HTMLElement>('#frame')!;
// GO and Cash out are heard through what they do.
frame.addEventListener('click', (e) => {
  if ((e.target as Element).closest('button:not([data-go], [data-cash]), input')) sound.play('click', { volume: 0.5 });
});

// Scrolling looks down a tall tower. At its ends, and while it is short, the page scrolls as usual.
const overScene = (e: Event) => !(e.target as Element).closest('button, .panel, .sheet, .ladder');
frame.addEventListener(
  'wheel',
  (e) => {
    if (overScene(e) && !e.ctrlKey && scene.scroll(e.deltaY * (e.deltaMode ? 30 : 1))) e.preventDefault();
  },
  { passive: false },
);
let dragY: number | null = null;
frame.addEventListener('pointerdown', (e) => {
  if (e.button === 0 && overScene(e) && scene.depth > 1) dragY = e.clientY;
});
addEventListener('pointermove', (e) => {
  if (dragY === null) return;
  scene.scroll(dragY - e.clientY);
  dragY = e.clientY;
});
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => (dragY = null));
// A finger moves the tower instead of the page once there is something to look at.
frame.addEventListener('touchmove', (e) => dragY !== null && e.cancelable && e.preventDefault(), { passive: false });

try {
  // The canvas draws text with Bungee, so the font has to be there first.
  await document.fonts.load('40px Bungee');
  scene.onProgress = (share) => preloader.progress(share);
  scene.controls = () => hud.footprint();
  await scene.init(document.querySelector<HTMLElement>('#stage')!);
  await preloader.finish();
  document.querySelector<HTMLElement>('#hud')!.inert = false;
  hud.lock(false);
} catch (error) {
  console.error(error);
  preloader.fail();
}
