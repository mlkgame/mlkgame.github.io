import type { Drawn } from '../../engine/sound';
import { type SoundName, SOUNDS } from './sounds';

/** The music takes the longest and must not wait for the rest, so it has a worker of its own, called "music". */
const tune = self.name === 'music';

for (const [name, draw] of Object.entries(SOUNDS) as [SoundName, (typeof SOUNDS)[SoundName]][]) {
  if ((name === 'music') !== tune) continue;
  const { data, rate } = draw();
  const drawn: Drawn<SoundName> = { name, rate, data };
  postMessage(drawn, { transfer: [data.buffer] });
}
