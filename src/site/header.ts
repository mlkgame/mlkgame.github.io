import globe from './icons/globe.svg';
import chevron from './icons/chevron-down.svg';

/** `root` is the relative path from the page to the site root. */
export function mountHeader(root: string) {
  // About, language and contact have no destination yet, so they are plain text rather than dead links.
  document.querySelector('#header')!.innerHTML = `
    <div class="wrap bar">
      <a class="logo" href="${root}" aria-label="MLK.GAMES, home"><span>MLK.</span>GAMES</a>
      <nav class="nav" aria-label="Main">
        <a href="${root}">Main</a>
        <a aria-disabled="true" title="Coming soon">About Us</a>
        <a href="${root}" aria-current="page">All Games</a>
      </nav>
      <div class="bar-end">
        <span class="pill"><img src="${globe}" width="16" height="16" alt="" />En<img src="${chevron}" width="16" height="16" alt="" /></span>
        <span class="pill primary" title="Coming soon">Contact Us</span>
      </div>
    </div>`;
}
