import type { Drawn } from '../../engine/sound';
import { RATE } from '../../engine/synth';
import { type SoundName, SOUNDS } from './sounds';

// The ambience is the longest, and nobody waits for it: it comes last in the list.
for (const [name, draw] of Object.entries(SOUNDS) as [SoundName, (typeof SOUNDS)[SoundName]][]) {
  const { data } = draw();
  const drawn: Drawn<SoundName> = { name, rate: RATE, data };
  postMessage(drawn, { transfer: [data.buffer] });
}
