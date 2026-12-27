import cardCity from './img/card-city.webp';
import cardFruit from './img/card-fruit.webp';
import cardJapan from './img/card-japan.webp';
import logoFruit from './img/logo-fruit-heist.webp';
import logoStack from './img/logo-grand-stack.webp';

export interface Game {
  title: string;
  art: string;
  /** Art taller than the card: enlarged and cropped from the top, as in Figma. */
  tall?: boolean;
  logo: { src: string; width: number; height: number; top: number };
  isNew?: boolean;
  /** Dark fade under the logo. */
  shade?: boolean;
  /** Path from the site root. Without it the card is shown but not clickable. */
  href?: string;
}

const stackLogo = { src: logoStack, width: 156, height: 78, top: 137 };
const city: Game = { title: 'Grand Stack', art: cardCity, logo: stackLogo, shade: true, href: 'games/sumo-stack/' };
const japan: Game = { ...city, art: cardJapan, tall: true };

/** Order and repeats follow the Figma catalogue: replace the repeats as new games appear. */
export const GAMES: Game[] = [
  { ...city, isNew: true },
  { title: 'Fruit Heist', art: cardFruit, logo: { src: logoFruit, width: 166, height: 110, top: 12 }, isNew: true },
  japan,
  japan,
  japan,
  city,
  japan,
  city,
  japan,
];
