import '../../site/style.css';
import '../../ui/game.css';
import './fruit.css';
import { mountHeader } from '../../site/header';
import { preloader } from './preloader';

mountHeader('../../');
// The game is large: the loading screen is already moving when it starts to arrive.
import('./main').catch((error: unknown) => {
  console.error(error);
  preloader.fail();
});
