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
  let system = '', listed = [], first = games[0], shown = null, panel = null, left = 0;
  // What is open: the address after its #. The arrow keys run ahead of the browser's, see `settle`.
  let here = location.hash.slice(1), late = 0;
  // Whether a key opened the game, not a tap on its row: the list may then be somewhere else.
  let strayed = false;

  const opened = () => document.body.classList.contains('opened');
  const large = (button, is) => button.setAttribute('aria-pressed', String(is));

  // A title too long for the place that the style keeps for it is made smaller, so that nothing below
  // it moves from one game to another. On a phone the style keeps none, and a title is as it comes.
  const fit = () => {
    const title = panel && panel.querySelector('.heading h2');
    if (!title) return;
    title.style.fontSize = '';
    const heading = title.parentElement, room = parseFloat(getComputedStyle(heading).minHeight);
    for (let size = 42; room && heading.offsetHeight > room && size >= 20; size -= 2) title.style.fontSize = size + 'px';
  };

  // On a phone nothing is open until a game is chosen. A computer has room for the first one.
  const show = () => {
    const [id, part] = here.split('/');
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
    fit();
  };
  addEventListener('resize', fit);
  document.fonts.ready.then(fit);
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
    listed = found;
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
  const clear = () => {
    search.value = genre.value = system = '';
    choose();
  };
  one('#clear').addEventListener('click', clear);

  // The browser's Back button closes the screenshots, and then the game. So does the page's own, also
  // for a link opened directly: each place in the browser's history knows the one it was opened from.
  if (!history.state) history.replaceState({ from: null }, '');
  let leaving = false; // The browser goes back a moment later, and a second Back would leave the page.
  const close = () => {
    if (leaving) return;
    settle();
    const game = gameOf(panel), up = game ? '#' + game.dataset.id : '';
    if (history.state && history.state.from === up) {
      leaving = true;
      history.back();
      return;
    }
    history.replaceState({ from: null }, '', up || location.pathname + location.search);
    here = up.slice(1);
    moved();
  };
  // The browser has put the list back where it was by now, so its row is brought into sight last.
  const moved = () => {
    const before = shown, was = panel;
    show();
    const at = !opened() ? before && before.row
      : was && gameOf(was) === panel ? panel.querySelector('.more') : panel.querySelector('h2');
    if (at) at.focus({ preventScroll: true });
    if (strayed) (opened() ? shown : before).row.scrollIntoView({ block: 'nearest' });
    strayed = strayed && opened();
  };
  list.addEventListener('click', () => { strayed = false; });
  one('main').addEventListener('click', (event) => {
    if (event.target.closest('.back')) { close(); return; }
    const picture = event.target.closest('.wall button');
    if (!picture) return;
    const grows = picture.getAttribute('aria-pressed') === 'false';
    for (const button of picture.parentElement.children) large(button, grows && button === picture);
    picture.scrollIntoView({ block: 'nearest' });
  });
  addEventListener('hashchange', (event) => {
    clearTimeout(late);
    leaving = false;
    here = location.hash.slice(1);
    if (!history.state) history.replaceState({ from: new URL(event.oldURL).hash }, '');
    moved();
  });

  // The arrow keys go through the list as it is now: up and down where it is beside the open game,
  // left and right where the game covers it. A menu keeps its own, and so does the browser (Cmd+Left).
  const wide = matchMedia('(min-width: 900px)'); // As in the style.
  const step = (by) => {
    const at = opened() ? listed.indexOf(shown) : -1;
    const next = listed[at < 0 ? 0 : at + by];
    if (!next) return;
    here = next.id;
    strayed = true;
    moved();
    clearTimeout(late);
    late = setTimeout(settle, 200);
  };
  // The address follows when the keys rest, because Safari refuses more than 100 changes in 10
  // seconds, which a key held down makes. It takes the place of the last one: Back undoes no step.
  const settle = () => {
    clearTimeout(late);
    if (location.hash.slice(1) !== here) history.replaceState(history.state, '', '#' + here);
  };
  // The Konami code opens any game of the whole page, whatever the list was showing.
  const code = 'arrowup arrowup arrowdown arrowdown arrowleft arrowright arrowleft arrowright b a';
  const surprise = () => {
    const others = games.filter((game) => game.id !== here);
    const game = others[crypto.getRandomValues(new Uint32Array(1))[0] % others.length];
    clear();
    settle();
    strayed = true;
    location.hash = game.id;
  };
  let keys = [];
  addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
    keys = [...keys, event.key.toLowerCase()].slice(-10);
    if (keys.join(' ') === code) {
      event.preventDefault();
      surprise();
      return;
    }
    if (event.shiftKey || event.target.closest('select')) return;
    const covered = opened() && !gameOf(panel);
    // Esc is the page's own Back, where there is one. In the search box it empties it.
    if (event.key === 'Escape' && !event.repeat && event.target !== search
      && opened() && (gameOf(panel) || !wide.matches)) {
      event.preventDefault();
      close();
      return;
    }
    const steps = wide.matches ? { ArrowUp: -1, ArrowDown: 1 } : covered ? { ArrowLeft: -1, ArrowRight: 1 } : {};
    if (!steps[event.key]) return;
    event.preventDefault();
    step(steps[event.key]);
  });
  choose();
})();
