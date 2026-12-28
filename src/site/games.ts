import cardCity from './img/card-city.webp';
import cardFruit from './img/card-fruit.webp';
import cardJapan from './img/card-japan.webp';
import cardSumo from './img/card-sumo.webp';
import logoFruit from './img/logo-fruit-heist.webp';
import logoStack from './img/logo-grand-stack.webp';
import logoSumo from './img/logo-sumo-stack-card.webp';

export interface Game {
  title: string;
  art: string;
  /** Art taller than the card: enlarged and cropped from the top, as in Figma. */
  tall?: boolean;
  /** Which part of wide art to show when the card crops its sides, in percent from the left. */
  focus?: number;
  logo: { src: string; width: number; height: number; top: number };
  isNew?: boolean;
  /** Height of the dark fade under the logo. */
  shade?: number;
  /** Path from the site root. Without it the card is shown but not clickable. */
  href?: string;
}

const stackLogo = { src: logoStack, width: 156, height: 78, top: 137 };
const city: Game = { title: 'Grand Stack', art: cardCity, logo: stackLogo, shade: 80, href: 'games/sumo-stack/' };
const sumo: Game = { title: 'Sumo Stack', art: cardSumo, focus: 38, logo: { src: logoSumo, width: 231, height: 116, top: 112 }, shade: 108, isNew: true, href: 'games/sumo-stack/' };
const fruit: Game = { title: 'Fruit Heist', art: cardFruit, logo: { src: logoFruit, width: 166, height: 111, top: 122 }, shade: 108, isNew: true, href: 'games/fruit-heist/' };
const japan: Game = { ...city, art: cardJapan, tall: true };

/** Order and repeats follow the Figma catalogue: replace the repeats as new games appear. */
export const GAMES: Game[] = [
  sumo,
  fruit,
  city,
  japan,
  japan,
  city,
  japan,
  city,
  japan,
];
