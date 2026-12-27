import './style.css';
import { GAMES, type Game } from './games';
import { mountHeader } from './header';

mountHeader('./');

const card = ({ title, art, tall, logo, isNew, shade, href }: Game) => {
  const tag = href ? 'a' : 'div';
  const link = href ? `href="./${href}"` : 'title="Coming soon"';
  return `<li><${tag} class="card${shade ? ' shade' : ''}" ${link}>
    <img class="art${tall ? ' tall' : ''}" src="${art}" alt="" />
    ${isNew ? '<span class="ribbon"><span>NEW</span><span aria-hidden="true">NEW</span><span aria-hidden="true">NEW</span></span>' : ''}
    <img class="mark" src="${logo.src}" width="${logo.width}" height="${logo.height}" alt="${title}"
      style="--mark-top:${logo.top}px;--mark-width:${logo.width}px" />
  </${tag}></li>`;
};

document.querySelector('#games')!.innerHTML = GAMES.map(card).join('');
