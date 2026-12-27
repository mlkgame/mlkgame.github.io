import globe from './icons/globe.svg';
import chevron from './icons/chevron-down.svg';

/** `root` is the relative path from the page to the site root. */
export function mountHeader(root: string) {
  // About, language and contact have no destination yet, so they are plain text rather than dead links.
  const header = document.querySelector<HTMLElement>('#header')!;
  header.innerHTML = `
    <div class="haze" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
    <div class="wrap bar">
      <a class="logo" href="${root}" aria-label="MLK.GAMES, home"><span>MLK.</span>GAMES</a>
      <button class="burger" type="button" aria-label="Menu" aria-controls="nav" aria-expanded="false"><i></i><i></i><i></i></button>
      <nav class="nav" id="nav" aria-label="Main">
        <a href="${root}">Main</a>
        <a aria-disabled="true" title="Coming soon">About Us</a>
        <a href="${root}" aria-current="page">All Games</a>
      </nav>
      <div class="bar-end">
        <span class="pill lang"><img src="${globe}" width="16" height="16" alt="" /><span>En</span><img src="${chevron}" width="16" height="16" alt="" /></span>
        <span class="pill primary" title="Coming soon">Contact Us</span>
      </div>
    </div>`;
  foldMenu(header);
}

/** Hides the menu behind the burger whenever its items do not fit in the row. */
function foldMenu(header: HTMLElement) {
  const bar = header.querySelector<HTMLElement>('.bar')!;
  const burger = header.querySelector<HTMLButtonElement>('.burger')!;
  const nav = header.querySelector<HTMLElement>('.nav')!;
  const isOpen = () => header.classList.contains('open');
  const open = (on: boolean) => {
    header.classList.toggle('open', on);
    burger.setAttribute('aria-expanded', String(on));
  };

  const fit = () => {
    // Laid out in full first, then measured; nothing is painted in between.
    header.classList.remove('compact');
    const tight = bar.scrollWidth > bar.clientWidth;
    header.classList.toggle('compact', tight);
    if (!tight) open(false);
  };
  new ResizeObserver(fit).observe(bar);
  document.fonts.ready.then(fit);

  burger.addEventListener('click', () => open(!isOpen()));
  nav.addEventListener('click', (e) => {
    if ((e.target as Element).closest('a[href]')) open(false);
  });
  document.addEventListener('pointerdown', (e) => {
    if (isOpen() && !nav.contains(e.target as Node) && !burger.contains(e.target as Node)) open(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !isOpen()) return;
    open(false);
    burger.focus();
  });
}
