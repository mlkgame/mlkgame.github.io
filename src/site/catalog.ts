import './style.css';
import { GAMES, type Game } from './games';
import { mountHeader } from './header';

mountHeader('./');

// Seven words: enough to fill the ribbon while the row slides by one of them.
const RIBBON = `<span class="ribbon"><span class="row"><b>NEW</b>${'<b aria-hidden="true">NEW</b>'.repeat(6)}</span></span>`;

const card = ({ title, art, tall, focus, logo, isNew, shade, href }: Game) => {
  const tag = href ? 'a' : 'div';
  const link = href ? `href="./${href}"` : 'title="Coming soon"';
  return `<li><${tag} class="card${shade ? ' shade' : ''}"${shade ? ` style="--shade:${shade}px"` : ''} ${link}>
    <img class="art${tall ? ' tall' : ''}" src="${art}" alt=""${focus === undefined ? '' : ` style="object-position:${focus}% 0"`} />
    ${isNew ? RIBBON : ''}
    <img class="mark" src="${logo.src}" width="${logo.width}" height="${logo.height}" alt="${title}"
      style="--mark-top:${logo.top}px;--mark-width:${logo.width}px" />
  </${tag}></li>`;
};

document.querySelector('#games')!.innerHTML = GAMES.map(card).join('');
