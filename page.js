// Searches, filters and sorts the list, and opens one game at a time. The page holds everything:
// nothing is loaded from here. A game's link is the page's address with #<game> after it, and its
// screenshots' is that with /screenshots after it.
'use strict';
(() => {
  const one = (query) => document.querySelector(query);
  const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const search = one('#search'), genre = one('#genre'), sort = one('#sort'), list = one('#list');
  const tabs = [...document.querySelectorAll('nav button')];
  const panels = new Map([...document.querySelectorAll('main > *')].map((it) => [it.dataset.id, it]));
  const games = [...list.children].map((row, place) => {
    const title = plain(row.querySelector('.name').textContent);
    return {
      row, place, title,
      id: row.hash.slice(1),
      name: title.replace(/^(the|an?) /, ''),
      system: row.dataset.s,
      genres: row.dataset.g.split('|'),
      year: Number(row.dataset.y) || 9999,
    };
  });
  const byName = (a, b) => a.name.localeCompare(b.name);
  // The page is made in the order of the ratings, so "best rated" is the order it came in.
  const orders = { best: (a, b) => a.place - b.place, name: byName, year: (a, b) => a.year - b.year || byName(a, b) };
  let system = '', first = games[0], shown = null, panel = null, left = 0;

  const large = (button, is) => button.setAttribute('aria-pressed', String(is));

  // On a phone nothing is open until a game is chosen. A computer has room for the first one.
  const show = () => {
    const [id, part] = location.hash.slice(1).split('/');
    const chosen = games.find((game) => game.id === id);
    const game = chosen || first;
    const next = (chosen && part && panels.get(id + '/' + part)) || (game && panels.get(game.id));
    document.body.classList.toggle('opened', Boolean(chosen));
    if (game !== shown) {
      if (shown) shown.row.classList.remove('shown');
      if (game) game.row.classList.add('shown');
      shown = game;
    }
    if (!next || next === panel) return;
    // Its screenshots are left for the place in the game's page they were opened from.
    const opens = panel && gameOf(next) === panel, closes = panel && gameOf(panel) === next;
    if (opens) left = panel.scrollTop;
    if (panel) panel.classList.remove('shown');
    next.classList.add('shown');
    next.scrollTop = closes ? left : 0;
    const pictures = next.querySelectorAll('.wall button');
    for (const button of pictures) large(button, pictures.length === 1);
    panel = next;
  };
  // The page of the game that a panel of screenshots is of, and nothing for a game's own.
  const gameOf = (it) => it.matches('section') && panels.get(it.dataset.id.split('/')[0]);

  const choose = () => {
    const words = plain(search.value.trim());
    const found = games.filter((game) => (!system || game.system === system)
      && (!genre.value || game.genres.includes(genre.value)) && game.title.includes(words));
    found.sort(orders[sort.value]);
    const kept = new Set(found);
    for (const game of games) game.row.hidden = !kept.has(game);
    list.append(...found.map((game) => game.row));
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.s === system));
    one('#count').textContent = found.length + (found.length === 1 ? ' game' : ' games');
    one('#none').hidden = found.length > 0;
    first = found[0] || first;
    show();
  };

  // Another choice starts at the top of its list, not in the middle of it.
  const chooseAgain = () => {
    choose();
    if (one('#top').getBoundingClientRect().top < 0) one('#top').scrollIntoView();
  };

  one('nav').addEventListener('click', (event) => {
    const tab = event.target.closest('button');
    if (!tab) return;
    system = tab.dataset.s;
    chooseAgain();
  });
  search.addEventListener('input', choose);
  genre.addEventListener('change', chooseAgain);
  sort.addEventListener('change', chooseAgain);
  one('#clear').addEventListener('click', () => {
    search.value = genre.value = system = '';
    choose();
  });

  // The browser's Back button closes the screenshots, and then the game. So does the page's own, also
  // for a link opened directly: each place in the browser's history knows the one it was opened from.
  if (!history.state) history.replaceState({ from: null }, '');
  const close = () => {
    const game = gameOf(panel), up = game ? '#' + game.dataset.id : '';
    if (history.state && history.state.from === up) { history.back(); return; }
    history.replaceState({ from: null }, '', up || location.pathname + location.search);
    moved();
  };
  const moved = () => {
    const before = shown, was = panel;
    show();
    const opened = document.body.classList.contains('opened');
    const at = !opened ? before && before.row
      : was && gameOf(was) === panel ? panel.querySelector('.more') : panel.querySelector('h2');
    if (at) at.focus({ preventScroll: true });
  };
  one('main').addEventListener('click', (event) => {
    if (event.target.closest('.back')) { close(); return; }
    const picture = event.target.closest('.wall button');
    if (!picture) return;
    const grows = picture.getAttribute('aria-pressed') === 'false';
    for (const button of picture.parentElement.children) large(button, grows && button === picture);
    picture.scrollIntoView({ block: 'nearest' });
  });
  addEventListener('hashchange', (event) => {
    if (!history.state) history.replaceState({ from: new URL(event.oldURL).hash }, '');
    moved();
  });
  choose();
})();
