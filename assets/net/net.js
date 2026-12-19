/* FamousMonsterr: выдвижная панель игр.
   Подключается одной строкой:
   <script src="https://famousmonsterr.github.io/assets/net/net.js" data-net data-net-current="<id игры>" data-net-lang="en"></script>
   Данные берёт из <script type="application/json" id="net-games"> на странице (снимок реестра),
   затем сверяется с games.json на хабе и перерисовывается, если реестр обновился.
   Разметку значков и строки берёт только из реестра студии, текст ставит через textContent. */
(function () {
  'use strict';

  var script = (document.currentScript && document.currentScript.hasAttribute && document.currentScript.hasAttribute('data-net'))
    ? document.currentScript
    : document.querySelector('script[data-net]');
  if (!script) { return; }

  function attr(name, fallback) {
    var v = script.getAttribute(name);
    return v === null || v === '' ? fallback : v;
  }

  var cfg = {
    current: attr('data-net-current', ''),
    lang: attr('data-net-lang', document.documentElement.lang || 'en'),
    hub: attr('data-net-hub', 'https://famousmonsterr.github.io/')
  };

  var root = null;
  var panel = null;
  var trigger = null;
  var lastFocus = null;

  function pick(value) {
    if (value === null || value === undefined) { return ''; }
    if (typeof value === 'string') { return value; }
    return value[cfg.lang] || value.en || '';
  }

  function readSnapshot() {
    var node = document.getElementById('net-games');
    if (!node) { return null; }
    try { return JSON.parse(node.textContent); } catch (e) { return null; }
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) { node.className = className; }
    if (text !== undefined && text !== null) { node.textContent = text; }
    return node;
  }

  function svg(inner, cls) {
    var wrap = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    wrap.setAttribute('viewBox', '0 0 24 24');
    wrap.setAttribute('aria-hidden', 'true');
    wrap.setAttribute('focusable', 'false');
    if (cls) { wrap.setAttribute('class', cls); }
    wrap.innerHTML = inner || '';
    return wrap;
  }

  function strings(data) {
    return (data && data.strings) || {};
  }

  function statusLabel(data, status) {
    var s = strings(data).status || {};
    return s[status] || status;
  }

  function render(data) {
    var s = strings(data);
    var groups = { now: [], wave1: [], wave2: [] };
    var order = ['now', 'wave1', 'wave2'];
    var list = (data && data.games) || [];

    list.forEach(function (game) {
      var key = game.wave === 1 ? 'wave1' : (game.wave === 2 ? 'wave2' : 'now');
      (groups[key] || groups.now).push(game);
    });

    var body = panel.querySelector('.net-body');
    body.textContent = '';
    var index = 0;

    order.forEach(function (key) {
      var games = groups[key];
      if (!games.length) { return; }
      var section = el('section', 'net-group');
      section.setAttribute('aria-label', (s.group || {})[key] || key);
      section.appendChild(el('h2', 'net-group-title', (s.group || {})[key] || key));
      var ul = el('ul', 'net-list');
      games.forEach(function (game) {
        var here = !!cfg.current && game.id === cfg.current;
        var li = el('li');
        var a = el('a', 'net-game');
        a.href = game.url;
        if (here) { a.setAttribute('aria-current', 'page'); }
        a.setAttribute('data-status', game.status || '');
        a.style.setProperty('--i', String(Math.min(index, 10)));
        index += 1;

        var tile = el('span', 'net-tile');
        tile.style.setProperty('--h', String(typeof game.hue === 'number' ? game.hue : 0));
        tile.appendChild(svg(game.icon));
        a.appendChild(tile);

        var text = el('span', 'net-text');
        var name = el('span', 'net-name', pick(game.title));
        if (s.open_site && !here) { name.title = s.open_site; }
        text.appendChild(name);
        var meta = el('span', 'net-meta');
        meta.appendChild(el('span', 'net-status', statusLabel(data, game.status)));
        var langs = pick(game.langs);
        if (langs) { meta.appendChild(el('span', 'net-langs', langs)); }
        text.appendChild(meta);
        if (here) { text.appendChild(el('span', 'net-here', s.here || '')); }
        a.appendChild(text);

        a.appendChild(svg(ICONS.chevron, 'net-go'));
        li.appendChild(a);
        ul.appendChild(li);
      });
      section.appendChild(ul);
      body.appendChild(section);
    });

    if (!index) {
      body.appendChild(el('p', 'net-empty', s.empty || ''));
    }

    trigger.setAttribute('aria-label', (s.open || 'Games') + '. ' + (s.title || ''));
    trigger.title = s.title || '';
    panel.setAttribute('aria-label', s.title || '');
    panel.querySelector('.net-title').textContent = s.title || '';
    var brandName = panel.querySelector('.net-brand-name');
    if (data && data.name) { brandName.textContent = data.name; }
    var brandLink = panel.querySelector('.net-brand');
    brandLink.href = data && data.hub || cfg.hub;
    brandLink.title = s.hub || '';
    panel.querySelector('.net-note').textContent = s.disclosure || '';
  }

  var ICONS = {
    stack: '<path d="M4 7l8-3.5 8 3.5-8 3.5z"/><path d="M4 12l8 3.5 8-3.5"/><path d="M4 17l8 3.5 8-3.5"/>',
    chevron: '<path d="M9 5l7 7-7 7"/>',
    close: '<path d="M6 6l12 12"/><path d="M18 6L6 18"/>',
    voice: '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H9.5L4 20z"/><path d="M8 9.5v1.5"/><path d="M11 8v4.5"/><path d="M14 9v2.5"/><path d="M17 8.5v3.5"/>'
  };

  function build(data) {
    var s = strings(data);
    root = el('div', 'net');
    root.setAttribute('data-net-root', '');
    root.setAttribute('data-audit-skip', ''); // панель и язычок намеренно живут у правого края

    trigger = el('button', 'net-trigger');
    trigger.type = 'button';
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', 'net-panel');
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.appendChild(svg(ICONS.stack));
    var label = el('span', 'net-trigger-label', s.open || 'Games');
    trigger.appendChild(label);

    var backdrop = el('button', 'net-backdrop');
    backdrop.type = 'button';
    backdrop.tabIndex = -1;
    backdrop.setAttribute('aria-hidden', 'true');

    panel = el('aside', 'net-panel');
    panel.id = 'net-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', 'net-title');
    panel.setAttribute('inert', '');

    var head = el('div', 'net-head');
    var brandWrap = el('div');
    var brand = el('a', 'net-brand');
    brand.appendChild(svg(ICONS.voice));
    var brandName = el('span', 'net-brand-name', (data && data.name) || 'FamousMonsterr');
    brand.appendChild(brandName);
    brandWrap.appendChild(brand);
    var title = el('span', 'net-title', s.title || '');
    title.id = 'net-title';
    brandWrap.appendChild(title);
    head.appendChild(brandWrap);

    var close = el('button', 'net-close');
    close.type = 'button';
    close.setAttribute('aria-label', s.close || 'Close');
    close.appendChild(svg(ICONS.close));
    head.appendChild(close);

    var body = el('div', 'net-body');
    var foot = el('div', 'net-foot');
    var links = el('div', 'net-links');
    links.setAttribute('aria-label', s.title || '');
    var linkHome = el('a', '', s.hub || '');
    linkHome.href = (data && data.hub) || cfg.hub;
    links.appendChild(linkHome);
    var dataLinks = (data && data.links) || [];
    dataLinks.forEach(function (item) {
      var a = el('a', '', pick(item.label));
      a.href = item.url;
      a.setAttribute('rel', 'me');
      links.appendChild(a);
    });
    foot.appendChild(links);
    foot.appendChild(el('p', 'net-note', s.disclosure || ''));

    panel.appendChild(head);
    panel.appendChild(body);
    panel.appendChild(foot);

    root.appendChild(trigger);
    root.appendChild(backdrop);
    root.appendChild(panel);
    document.body.appendChild(root);

    trigger.addEventListener('click', open);
    close.addEventListener('click', closePanel);
    backdrop.addEventListener('click', closePanel);
    panel.addEventListener('keydown', onKey);

    render(data);
  }

  function open() {
    lastFocus = document.activeElement;
    root.setAttribute('data-open', '');
    trigger.setAttribute('aria-expanded', 'true');
    panel.removeAttribute('inert');
    document.documentElement.classList.add('net-lock');
    var first = panel.querySelector('.net-game[aria-current]') || panel.querySelector('.net-game') || panel.querySelector('.net-close');
    if (first) {
      first.focus({ preventScroll: true });
      var body = panel.querySelector('.net-body');
      var row = first.getBoundingClientRect();
      var box = body.getBoundingClientRect();
      if (row.top < box.top || row.bottom > box.bottom) { first.scrollIntoView({ block: 'nearest' }); }
    }
  }

  function closePanel() {
    root.removeAttribute('data-open');
    trigger.setAttribute('aria-expanded', 'false');
    panel.setAttribute('inert', '');
    document.documentElement.classList.remove('net-lock');
    if (lastFocus && lastFocus !== document.body && lastFocus.focus) { lastFocus.focus(); } else { trigger.focus(); }
  }

  function isOpen() {
    return root.hasAttribute('data-open');
  }

  function onKey(event) {
    var key = event.key;
    if (key === 'Escape') {
      event.preventDefault();
      closePanel();
      return;
    }
    var items = Array.prototype.slice.call(panel.querySelectorAll('a[href], button:not([disabled])'));
    if (!items.length) { return; }
    var at = items.indexOf(document.activeElement);
    if (key === 'ArrowDown' || key === 'ArrowRight') {
      event.preventDefault();
      items[(at + 1) % items.length].focus();
    } else if (key === 'ArrowUp' || key === 'ArrowLeft') {
      event.preventDefault();
      items[(at - 1 + items.length) % items.length].focus();
    } else if (key === 'Home') {
      event.preventDefault();
      items[0].focus();
    } else if (key === 'End') {
      event.preventDefault();
      items[items.length - 1].focus();
    } else if (key === 'Tab') {
      if (event.shiftKey && document.activeElement === items[0]) {
        event.preventDefault();
        items[items.length - 1].focus();
      } else if (!event.shiftKey && document.activeElement === items[items.length - 1]) {
        event.preventDefault();
        items[0].focus();
      }
    }
  }

  function nudge() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { return; }
    try {
      if (window.sessionStorage.getItem('net-nudged')) { return; }
      window.sessionStorage.setItem('net-nudged', '1');
    } catch (e) { /* без sessionStorage подсказка повторится, это не страшно */ }
    window.setTimeout(function () {
      if (isOpen()) { return; }
      trigger.classList.add('net-nudge');
      window.setTimeout(function () { trigger.classList.remove('net-nudge'); }, 520);
    }, 1200);
  }

  function refresh(snapshot) {
    if (!/^https?:/i.test(cfg.hub)) { return; }
    try {
      fetch(cfg.hub.replace(/\/?$/, '/') + 'games.json', { cache: 'no-store' })
        .then(function (response) { return response.ok ? response.json() : null; })
        .then(function (fresh) {
          if (!fresh || !fresh.games) { return; }
          if (snapshot && snapshot.v && fresh.v === snapshot.v) { return; }
          fresh.strings = (snapshot && snapshot.strings) || fresh.strings;
          fresh.links = fresh.links || (snapshot && snapshot.links);
          render(fresh);
        })
        .catch(function () { /* снимок со страницы остаётся действовать */ });
    } catch (e) { /* fetch недоступен: работает снимок */ }
  }

  var snapshot = readSnapshot();
  if (snapshot && snapshot.games) {
    build(snapshot);
    nudge();
    refresh(snapshot);
    return;
  }
  // без снимка на странице: готовый набор с хаба и своя таблица стилей,
  // так что чужому сайту достаточно одной строки <script>
  if (!/^https?:/i.test(cfg.hub)) { return; }
  var base = cfg.hub.replace(/\/?$/, '/') + 'assets/net/';
  var start = function () {
    try {
      fetch(base + encodeURIComponent(cfg.lang) + '.json', { cache: 'no-store' })
        .then(function (response) { return response.ok ? response.json() : null; })
        .then(function (data) { if (data && data.games) { build(data); nudge(); } })
        .catch(function () { /* хаб недоступен, панели на этой странице нет */ });
    } catch (e) { /* fetch недоступен */ }
  };
  if (document.querySelector('link[href*="/assets/net/net.css"]')) {
    start();
  } else {
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = base + 'net.css';
    link.onload = start;
    link.onerror = start;
    document.head.appendChild(link);
  }
})();
