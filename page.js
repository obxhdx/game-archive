// Searches, filters and sorts the list, and opens one game at a time. The page holds everything:
// nothing is loaded from here. A game's link is the page's address with #<game> after it.
'use strict';
(() => {
  const one = (query) => document.querySelector(query);
  const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const search = one('#search'), genre = one('#genre'), sort = one('#sort'), list = one('#list');
  const tabs = [...document.querySelectorAll('nav button')];
  const articles = new Map([...document.querySelectorAll('article')].map((it) => [it.dataset.id, it]));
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
  let system = '', first = games[0], shown = null, fromList = false;

  // On a phone nothing is open until a game is chosen. A computer has room for the first one.
  const show = () => {
    const chosen = games.find((game) => game.id === location.hash.slice(1));
    const game = chosen || first;
    document.body.classList.toggle('opened', Boolean(chosen));
    if (game === shown) return;
    for (const [old, is] of [[shown, false], [game, true]]) {
      if (!old) continue;
      old.row.classList.toggle('shown', is);
      articles.get(old.id).classList.toggle('shown', is);
    }
    shown = game;
    if (game) articles.get(game.id).scrollTop = 0;
  };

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

  // The browser's Back button closes a game. So does this one, also for a link opened directly.
  const close = () => {
    if (fromList) { history.back(); return; }
    history.replaceState(null, '', location.pathname + location.search);
    show();
  };
  one('main').addEventListener('click', (event) => { if (event.target.closest('.back')) close(); });
  addEventListener('hashchange', (event) => {
    fromList = !new URL(event.oldURL).hash;
    const before = shown;
    show();
    if (document.body.classList.contains('opened')) articles.get(shown.id).querySelector('h2').focus({ preventScroll: true });
    else if (before) before.row.focus({ preventScroll: true });
  });
  choose();
})();
