import '../../site/style.css';
import './game.css';
import { mountHeader } from '../../site/header';
import { CrashRound } from '../../engine/round';
import { Sound } from '../../engine/sound';
import { DIFFICULTIES, START_BALANCE, START_BET } from './config';
import { Hud } from './hud';
import { SumoScene } from './scene';

mountHeader('../../');

const round = new CrashRound(START_BALANCE, START_BET, DIFFICULTIES[1]!);
const scene = new SumoScene();
const sound = new Sound();
scene.onImpact = (landed) => sound.play(landed ? 'land' : 'crash');
const hud = new Hud(round, { go, cashOut, setSound: (on) => (sound.enabled = on), setCalm: (on) => (scene.calm = on) }, scene.calm);

/** ?crash=3 makes the third drop fail: for showing the collapse without waiting for luck. */
const forced = Number(new URLSearchParams(location.search).get('crash')) || undefined;
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function go() {
  if (!round.canDrop || hud.locked) return;
  const drop = round.drop(forced);
  hud.lock(true);
  await scene.drop(drop.step, drop.landed);
  const reached = round.multipliers[drop.step - 1]!;
  const result = round.settle();
  if (drop.landed) scene.showMultiplier(drop.step, reached);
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
  hud.announce(payout);
  if (payout > 0) {
    sound.play('win');
    scene.celebrate(step);
    await pause(1300);
  }
  await scene.reset();
}

try {
  // The canvas draws text with Bungee, so the font has to be there first.
  await document.fonts.load('40px Bungee');
  await scene.init(document.querySelector<HTMLElement>('#stage')!);
  hud.lock(false);
} catch (error) {
  console.error(error);
  hud.fail();
}
