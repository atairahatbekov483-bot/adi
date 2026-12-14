'use strict';
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
const panel = $('#panel');
const icon = (key) => '<svg aria-hidden="true"><use href="#' + key + '"/></svg>';
const clean = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const money = (n) => '$' + n.toLocaleString('en-US');
let products = offlineProducts;
const get = (id) => products.find((p) => p.id === id);
const usd = (p) =>
  '<span class="price' +
  (p.was ? ' discount' : '') +
  '">' +
  money(p.price) +
  (p.was ? ' <del>' + money(p.was) + '</del>' : '') +
  '</span>';
const nav = ['Shop All', 'New In', 'Women', 'Men', 'Sale'];
const sorting = ['Featured', 'Newest', 'Price low to high', 'Price high to low'];
let rangeMax = 130;
const campaigns = [
  { title: 'Summer Edit', label: 'New collection', items: [1, 2] },
  { title: 'Court Club', label: 'The sport edit', items: [14, 15, 9] },
  { title: 'Denim Days', label: 'The denim edit', items: [13, 3, 19, 33] },
];
function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('offday-v1-' + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key, val) {
  try {
    localStorage.setItem('offday-v1-' + key, JSON.stringify(val));
  } catch {}
}
let selected = read('colors', {}),
  wishlist = read('wishlist', []),
  bag = read('bag', []),
  order = read('order', null);
let slide = 0,
  section = 0,
  category = 0,
  query = '',
  sort = 0,
  visible = 12;
const blank = () => ({ sizes: [], colors: [], max: rangeMax });
let filter = blank(),
  draft,
  active = null,
  fromView = null,
  editLine = null,
  currentView = '',
  restoreFocus = null;
const showColor = (p) => selected[p.id] || 0;
const numBag = () => bag.reduce((n, l) => n + l.qty, 0);
const sum = (ls) => ls.reduce((n, l) => n + l.qty * get(l.id).price, 0);
function header() {
  $('.account-button').classList.toggle('signed-in', !!buyer);
  $('#register-link').hidden = !!buyer;
  $('[data-do="receipt"]').textContent = online ? 'My orders' : 'Last order';
  $('.count').textContent = numBag();
  $('.bagbtn').setAttribute('aria-label', 'Shopping bag, ' + numBag() + ' items');
  $('.dot').hidden = !wishlist.length;
  $('.favebtn').setAttribute('aria-label', 'Wishlist, ' + wishlist.length + ' items');
}
function changeSlide(n) {
  slide = (n + campaigns.length) % campaigns.length;
  $('.eyebrow').textContent = campaigns[slide].label;
  $('h1').textContent = campaigns[slide].title;
  $$('.scene').forEach((el, i) => el.classList.toggle('active', i === slide));
  $$('#dots button').forEach((el, i) => el.setAttribute('aria-current', i === slide));
}
$('#dots').innerHTML = campaigns
  .map(({ title }, i) => `<button data-do="slide" data-val="${i}" aria-label="Show ${title}"></button>`)
  .join('');
changeSlide(0);
let swipeStart;
$('.hero').addEventListener(
  'touchstart',
  (e) => {
    swipeStart = e.touches[0];
  },
  { passive: true },
);
$('.hero').addEventListener(
  'touchend',
  (e) => {
    const t = e.changedTouches[0],
      dx = t.clientX - swipeStart.clientX;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(t.clientY - swipeStart.clientY) * 1.4)
      changeSlide(slide + (dx > 0 ? -1 : 1));
  },
  { passive: true },
);

// A garment's color preview keeps the weave, stripes, prints and natural highlights.
const previewCache = new Map();
const rgb = (hex) => hex.match(/[a-f0-9]{2}/gi).map((x) => parseInt(x, 16));
const luma = (r, g, b) => 0.27 * r + 0.63 * g + 0.1 * b;
// Local file URLs can block canvas pixel access. Use an SVG tone curve instead.
function offlineTone(img, id, n) {
  const key = 'tone-' + id + '-' + n;
  if (!document.getElementById(key)) {
    const p = get(id),
      mid = luma(...rgb(palette[p.colors[0]][0]));
    const target = rgb(palette[p.colors[n]][0]);
    const print = [1, 4, 9, 11, 14, 21, 23, 28, 37].includes(id);
    const end = print ? Math.max(mid + 25, 185) : 250;
    const channels = target.map((t, i) => {
      const table = Array.from({ length: 65 }, (_, step) => {
        const y = (step * 255) / 64;
        const newY = y < mid ? (y * t) / mid : t + ((255 - t) * (y - mid)) / (255 - mid);
        const strength = Math.max(0, Math.min(1, (end - y) / (print ? 52 : 8)));
        return ((strength * newY + (1 - strength) * y) / 255).toFixed(4);
      });
      return '<feFunc' + 'RGB'[i] + ' type="table" tableValues="' + table.join(' ') + '"/>';
    });
    const matrix = '0.27 0.63 0.10 0 0 '.repeat(3) + '0 0 0 1 0';
    $('#offline-colors').insertAdjacentHTML(
      'beforeend',
      '<filter id="' +
        key +
        '" color-interpolation-filters="sRGB">' +
        '<feColorMatrix type="matrix" values="' +
        matrix +
        '"/>' +
        '<feComponentTransfer>' +
        channels.join('') +
        '</feComponentTransfer></filter>',
    );
  }
  img.style.filter = 'url(#' + key + ')';
  img.dataset.shown = img.dataset.tone;
}
function renderTone(img) {
  const key = img.dataset.tone;
  if (!key || img.dataset.shown === key || !img.naturalWidth) return;
  const [id, n] = key.split('-').map(Number);
  if (location.protocol === 'file:') return offlineTone(img, id, n);
  if (!previewCache.has(key)) {
    const c = document.createElement('canvas'),
      w = (c.width = img.naturalWidth),
      h = (c.height = img.naturalHeight);
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const pixels = ctx.getImageData(0, 0, w, h),
      d = pixels.data;
    const target = rgb(palette[get(id).colors[n]][0]);
    const base = rgb(palette[get(id).colors[0]][0]);
    const mid = luma(...base),
      t = luma(...target),
      high = mid < 105 ? 184 : mid < 150 ? 223 : 248;
    const keeps = [1, 4, 9, 11, 14, 21, 23, 28, 37].includes(id);
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i],
        b = d[i + 1],
        v = d[i + 2],
        y = luma(a, b, v);
      if (y >= 249) continue;
      const intensity = Math.min(1, (249 - y) / 8);
      let amount = intensity;
      if (keeps) amount *= Math.max(0, Math.min(1, (high - y) / 60));
      if (id === 1) amount *= Math.min(1, Math.max(0, (a - b) / 32));
      if (id === 6 || id === 22 || id === 24) amount *= Math.max(0, Math.min(1, (y - 80) / 55));
      if (id === 25) amount *= Math.min(1, Math.max(0, (v - a) / 38));
      const delta = y - mid;
      const value =
        delta < 0
          ? t * Math.pow(y / mid, Math.min(1.45, Math.max(0.65, mid / t)))
          : t + (delta * (255 - t)) / (255 - mid);
      for (let k = 0; k < 3; k++) {
        const channel =
          value < t
            ? (value * target[k]) / t
            : target[k] + ((value - t) * (255 - target[k])) / (255 - t);
        d[i + k] = d[i + k] * (1 - amount) + channel * amount;
      }
    }
    ctx.putImageData(pixels, 0, 0);
    if (previewCache.size >= 45) previewCache.delete(previewCache.keys().next().value);
    previewCache.set(key, c.toDataURL('image/webp', 0.94));
  }
  img.dataset.shown = key;
  img.src = previewCache.get(key);
}
document.addEventListener(
  'load',
  (e) => {
    if (e.target instanceof HTMLImageElement && e.target.dataset.tone) renderTone(e.target);
  },
  true,
);
function photo(p, n, lazy = false) {
  const key = n ? p.id + '-' + n : '';
  const cached = previewCache.get(key);
  return `<img width="362" height="362" class="product-img" ${lazy ? 'loading="lazy"' : ''} src="${cached || 'images/' + p.id + '.webp'}" ${key && !cached ? 'data-tone="' + key + '"' : ''} alt="${p.name} in ${p.colors[n]}">`;
}
const colorName = (p, n) => palette[p.colors[n]][1];
function swatches(p, n) {
  return `<div class="swatches" role="group" aria-label="Color for ${p.name}">${p.colors.map((name, i) => `<button class="swatch" aria-pressed="${n === i}" aria-label="${name}" title="${name}" data-do="color" data-id="${p.id}" data-val="${i}" style="--shade:${palette[name][0]}"></button>`).join('')}</div>`;
}
function favorite(p, detail = false) {
  const on = wishlist.includes(p.id);
  return `<button class="${detail ? 'save-pdp' : 'favorite'}" data-do="save" data-id="${p.id}" aria-label="${on ? 'Remove from' : 'Add to'} wishlist, ${p.name}" aria-pressed="${on}">${icon('heart')}</button>`;
}
function card(p, index) {
  const n = showColor(p);
  const badge = p.was
    ? `<span class="badge discount">−${Math.round((1 - p.price / p.was) * 100)}%</span>`
    : p.isNew
      ? '<span class="badge">NEW</span>'
      : '';
  return `<article class="card" data-product="${p.id}">
  <div class="card-photo">
  <button class="media" aria-label="View ${p.name}" data-do="product" data-id="${p.id}">${photo(p, n, index >= 8)}</button>
  ${badge}${favorite(p)}
  <button class="quick" data-do="product" data-id="${p.id}" aria-label="Choose size for ${p.name}">${icon('plus')}</button>
  </div>
  <div class="info-row"><button class="name" data-do="product" data-id="${p.id}">${p.name}</button>${usd(p)}</div>
  ${swatches(p, n)}
 </article>`;
}
function match(p, text) {
  const tokens = (t) =>
    t
      .toLowerCase()
      .replace(/\bt[- ]?shirts?\b/g, 'tee')
      .replaceAll('grey', 'gray')
      .replace(/[’']/g, '')
      .split(/[^a-z0-9]+/)
      .filter(Boolean);
  const terms = tokens(text);
  const words = tokens(
    [
      p.name,
      p.cat,
      p.desc,
      p.dept !== 'M' ? 'women womens' : '',
      p.dept !== 'W' ? 'men mens' : '',
      ...p.colors.flatMap((c) => [c, palette[c][1]]),
    ].join(' '),
  );
  return (
    terms.length > 0 &&
    terms.every((t) => words.some((w) => w.startsWith(t) || w === t.replace(/s$/, '')))
  );
}
function list(f = filter, cat = category) {
  let result = products.filter(
    (p) =>
      (!section || [true, p.isNew, p.dept !== 'M', p.dept !== 'W', p.was][section]) &&
      (!query || match(p, query)) &&
      (!cat || p.cat === categories[cat]) &&
      (!f.colors.length || p.colors.some((c) => f.colors.includes(palette[c][1]))) &&
      (!f.sizes.length || f.sizes.some((s) => p.sizes.includes(s))) &&
      p.price <= f.max,
  );
  if (sort === 1) result.sort((a, b) => Number(b.isNew) - Number(a.isNew) || b.id - a.id);
  if (sort > 1) result.sort((a, b) => (a.price - b.price) * (sort === 2 ? 1 : -1));
  return result;
}
function selectMatchingColor(p) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (c) =>
    filter.colors.length
      ? filter.colors.includes(palette[c][1])
      : terms.some((t) => [c, palette[c][1]].join(' ').toLowerCase().split(' ').includes(t));
  if (!matches(p.colors[showColor(p)])) {
    const idx = p.colors.findIndex(matches);
    if (idx >= 0) selected[p.id] = idx;
  }
}
const navHTML = () =>
  nav
    .map(
      (v, i) =>
        `<button class="${i === 4 ? 'sale ' : ''}${section === i && !query ? 'chosen' : ''}" aria-pressed="${section === i && !query}" data-do="nav" data-val="${i}">${v}</button>`,
    )
    .join('');
const totalFilter = (f) => f.colors.length + f.sizes.length + (f.max < rangeMax ? 1 : 0);
function catalog(reset = true) {
  if (reset) visible = 12;
  const result = list();
  const navEl = $('.main-nav');
  navEl.innerHTML = navHTML();
  $('.hero').hidden = !!(section || query);
  const head = $('.view-head');
  head.hidden = !(section || query);
  head.innerHTML = `<h2>${query ? 'Results for “' + clean(query) + '”' : nav[section]}</h2><span>${result.length} ${result.length === 1 ? 'style' : 'styles'}</span>`;
  $('.categories').innerHTML = categories
    .map(
      (c, i) =>
        `<button data-do="category" data-val="${i}" class="${category === i ? 'chosen' : ''}" aria-pressed="${category === i}">${c}</button>`,
    )
    .join('');
  const n = totalFilter(filter);
  $('#filter-title').textContent = 'Filters' + (n ? ' (' + n + ')' : '');
  $('#sort-title').textContent = sort ? sorting[sort] : 'Sort by';
  $('#chips').hidden = !n;
  $('#chips').innerHTML =
    [...filter.colors, ...filter.sizes, ...(filter.max < rangeMax ? ['Up to $' + filter.max] : [])]
      .map(
        (k) =>
          `<button class="chip" data-do="unfilter" data-val="${k}" aria-label="Remove ${k} filter">${k} ${icon('close')}</button>`,
      )
      .join('') + '<button class="textlink" data-do="clear">Clear filters</button>';
  $('#live').textContent = result.length + ' styles found';
  result.forEach(selectMatchingColor);
  $('.grid').innerHTML =
    result.slice(0, visible).map(card).join('') ||
    empty(
      'No styles found',
      'Try another search or clear your selections.',
      'reset',
      'Shop all styles',
      'search',
    );
  $('#more').hidden = !result.length;
  $('#more').innerHTML =
    `<p>Showing ${Math.min(visible, result.length)} of ${result.length} styles</p>` +
    (visible < result.length
      ? '<button class="secondary" data-do="more">Load more</button>'
      : '<button class="textlink" data-do="top">Back to top</button>');
}
function browse(i = 0, q = '') {
  section = i;
  category = sort = 0;
  filter = blank();
  query = q;
  closePanel();
  catalog();
  $('.categories').scrollLeft = 0;
  window.scrollTo(0, 0);
}
const empty = (title, copy, action, label, ico) =>
  `<div class="empty">${icon(ico)}<h3>${title}</h3><p>${copy}</p><button class="primary" data-do="${action}">${label}</button></div>`;
const closeButton =
  '<button class="x" data-do="close" aria-label="Close">' + icon('close') + '</button>';
function closePanel() {
  if (panel.open) panel.close();
  document.body.classList.remove('locked');
  currentView = '';
  active = null;
  fromView = null;
  editLine = null;
  if (restoreFocus?.isConnected) restoreFocus.focus({ preventScroll: true });
  restoreFocus = null;
}
function modal(view, html, shape = 'drawer', focus = true) {
  const fresh = !panel.open;
  if (fresh) restoreFocus = document.activeElement;
  currentView = view;
  panel.className = shape;
  panel.innerHTML = html;
  if (fresh) {
    document.body.classList.add('locked');
    panel.showModal();
  }
  if (focus) {
    panel.scrollTop = 0;
    ($('[autofocus]', panel) || $('button', panel))?.focus({ preventScroll: true });
  }
}
function drawer(view, title, inner, foot = '', back = false) {
  const backBtn = back
    ? '<button data-do="back" class="x" aria-label="Go back">' + icon('left') + '</button>'
    : '';
  modal(
    view,
    `<div class="panel-head">${backBtn}<h2 id="panel-title">${title}</h2>${closeButton}</div><div class="panel-content">${inner}</div>${foot ? '<div class="panel-end">' + foot + '</div>' : ''}`,
  );
}
function tile(p, n = showColor(p), remove = false) {
  return `<div class="tile"><button data-do="product" data-id="${p.id}"><span class="thumb">${photo(p, n)}</span><span class="tile-copy"><strong>${p.name}</strong><span class="minor">${p.colors[n]} · ${p.cat}</span>${usd(p)}</span></button>${remove ? favorite(p) : icon('right')}</div>`;
}
function showList(type) {
  const isLook = type === 'look';
  const items = isLook ? campaigns[slide].items : wishlist;
  const title = isLook ? 'Shop the look' : 'Wishlist (' + items.length + ')';
  const hero = isLook
    ? `<img class="look-shot" src="images/${['coast', 'court', 'denim'][slide]}.webp" alt="${campaigns[slide].title}">`
    : '';
  drawer(
    type,
    title,
    hero +
      (items.length
        ? items.map((i) => tile(get(i), isLook ? 0 : showColor(get(i)), !isLook)).join('')
        : empty(
            'Your wishlist is empty',
            'Tap the heart on a style to save it here.',
            'close',
            'Browse styles',
            'heart',
          )),
  );
}
function searchResults(s) {
  const results = products.filter((p) => match(p, s));
  $('#suggestions').innerHTML = s
    ? results.length
      ? `<div class="line"><strong>${results.length} matching ${results.length === 1 ? 'style' : 'styles'}</strong><button class="textlink" data-do="results">View all results</button></div>` +
        results
          .slice(0, 6)
          .map((p) => tile(p))
          .join('')
      : '<p>No matches. Try a color, fabric or style.</p>'
    : '<h3>Popular searches</h3><div class="popular">' +
      ['Denim', 'Track jacket', 'Linen', 'Hoodies', 'Knitwear', 'Dresses']
        .map((x) => `<button class="choice" data-do="suggest" data-val="${x}">${x}</button>`)
        .join('') +
      '</div>';
}
let searchText = '';
function searchPanel(s = '') {
  searchText = s;
  drawer(
    'search',
    'Search',
    `<form id="search-form" role="search">${icon('search')}<input type="search" aria-label="Search products" autocomplete="off" maxlength="75" placeholder="Search clothes, colors and more" value="${clean(s)}" autofocus></form><div id="suggestions" aria-live="polite"></div>`,
  );
  searchResults(s);
}
function showMenu() {
  drawer('menu', 'Menu', '<nav class="drawer-nav">' + navHTML() + '</nav>');
}
function updateFavorite(id) {
  const p = get(id);
  if (wishlist.includes(id)) wishlist = wishlist.filter((i) => i !== id);
  else wishlist.unshift(id);
  save('wishlist', wishlist);
  header();
  $$('[data-do="save"][data-id="' + id + '"]').forEach((el) => {
    el.outerHTML = favorite(p, el.classList.contains('save-pdp'));
  });
  if (currentView === 'wishlist') showList('wishlist');
}
function changeColor(id, n) {
  const p = get(id);
  selected[id] = n;
  save('colors', selected);
  const cardEl = $('[data-product="' + id + '"]');
  if (cardEl) {
    $('.media', cardEl).innerHTML = photo(p, n);
    $$('.swatch', cardEl).forEach((b, i) => b.setAttribute('aria-pressed', i === n));
  }
  if (currentView === 'product') {
    active.n = n;
    $('.detail-photo', panel).innerHTML = photo(p, n) + icon('expand');
    $('.colorName', panel).textContent = p.colors[n];
    $$('.swatch', panel).forEach((b, i) => b.setAttribute('aria-pressed', i === n));
  }
}

function product(id, line = null) {
  const p = get(id);
  const item = line === null ? null : bag[line];
  fromView = currentView;
  const n = item ? item.n : fromView === 'look' ? 0 : showColor(p);
  editLine = line;
  active = { p, n, size: item?.size || '', qty: item?.qty || 1 };
  productDetails();
}
const stepper = (qty, index = '') =>
  `<div class="stepper"><button data-do="minus" aria-label="Reduce quantity" data-val="${index}" ${qty === 1 ? 'disabled' : ''}>${icon('minus')}</button><span>${qty}</span><button data-do="plus" ${qty >= 99 ? 'disabled' : ''} aria-label="Increase quantity" data-val="${index}">${icon('plus')}</button></div>`;
function productDetails() {
  const { p, n, size, qty } = active;
  modal(
    'product',
    `<div class="detail">
 ${fromView ? '<button data-do="back" aria-label="Go back" class="x return">' + icon('left') + '</button>' : ''}${closeButton}
 <button class="detail-photo" data-do="zoom" aria-label="Enlarge product image">${photo(p, n)}${icon('expand')}</button>
 <div class="options">
 <div class="minor">${{ M: 'Men', W: 'Women', U: 'Unisex' }[p.dept]} / ${p.cat}</div>
 <h2 id="panel-title">${p.name}</h2>${usd(p)}
 <div class="color-label">Color <span class="colorName">${p.colors[n]}</span></div>
 ${swatches(p, n)}
 <div class="line size-label"><span>Size</span><button class="textlink" data-do="guide">Size guide</button></div>
 <div class="sizes" role="group" aria-label="Size">${sizes.map((s) => `<button data-do="size" data-val="${s}" aria-pressed="${size === s}" class="${size === s ? 'chosen' : ''}" ${p.sizes.includes(s) ? '' : 'disabled title="Unavailable"'}>${s}</button>`).join('')}</div>
 <p aria-live="polite" class="size-error"></p>
 <div class="line qtyline">Quantity ${stepper(qty)}</div>
 <div class="line add"><button class="primary" data-do="add">${editLine !== null ? 'Update bag' : 'Add to bag'} · ${money(qty * p.price)}</button>${favorite(p, true)}</div>
 <p class="description">${p.desc}</p>
 </div></div>`,
    'product-modal',
  );
}
function updateDetailQuantity(q) {
  active.qty += q;
  $('.stepper', panel).outerHTML = stepper(active.qty);
  $('.add .primary').textContent =
    (editLine !== null ? 'Update bag' : 'Add to bag') + ' · ' + money(active.qty * active.p.price);
}
function zoom() {
  const { p, n } = active;
  modal(
    'zoom',
    `<h2 id="panel-title" class="sr">${p.name}</h2><button data-do="back" aria-label="Back to details" class="x">${icon('close')}</button><button data-do="back" class="zoomed" aria-label="Reduce image">${photo(p, n)}</button>`,
    'zoom',
  );
}
function goBack() {
  if (['guide', 'zoom'].includes(currentView) && active) {
    productDetails();
    return;
  }
  if (currentView === 'checkout') {
    showBag();
    return;
  }
  const previous = fromView;
  active = null;
  editLine = null;
  fromView = null;
  if (previous === 'search') searchPanel(searchText);
  else if (previous === 'bag') showBag();
  else if (previous === 'look' || previous === 'wishlist') showList(previous);
  else closePanel();
}
let metric = false;
function sizeGuide() {
  const us = [
    [31, 33, 24, 26, 33, 35],
    [34, 36, 27, 29, 36, 38],
    [37, 39, 30, 32, 39, 41],
    [40, 42, 33, 35, 42, 44],
    [43, 46, 36, 39, 45, 48],
    [47, 50, 40, 43, 49, 52],
  ];
  const rows = us
    .map((r, i) => {
      const f = (v) => (metric ? Math.round(v * 2.54) : v);
      return (
        '<tr><th>' +
        sizes[i] +
        '</th>' +
        [0, 2, 4].map((k) => '<td>' + f(r[k]) + '–' + f(r[k + 1]) + '</td>').join('') +
        '</tr>'
      );
    })
    .join('');
  const html = `<p>Measure around your body with the tape held flat. Use your chest for tops, waist and hips for bottoms, and all three for dresses.</p>
 <div class="guide-tools">${['Inches', 'Centimeters'].map((u, i) => `<button class="choice ${metric === !!i ? 'chosen' : ''}" data-do="unit" data-val="${i}">${u}</button>`).join('')}</div>
 <table><thead><tr><th>Size</th><th>Chest</th><th>Waist</th><th>Hip</th></tr></thead><tbody>${rows}</tbody></table>
 <p class="minor">These are approximate body measurements. If you’re between sizes, choose the larger size for a relaxed fit.</p>`;
  drawer(
    'guide',
    'Size guide',
    html,
    active ? '<button class="primary" data-do="back">Back to product</button>' : '',
    !!active,
  );
}
function add() {
  const { p, n, size, qty } = active;
  if (!size) {
    $('.size-error').textContent = 'Select a size to continue.';
    $('.sizes button:not(:disabled)').focus();
    return;
  }
  const found = bag.find((l, i) => i !== editLine && l.id === p.id && l.n === n && l.size === size);
  if ((found?.qty || 0) + qty > 99) {
    $('.size-error').textContent = 'Your bag can hold up to 99 of this color and size.';
    return;
  }
  if (editLine !== null) bag.splice(editLine, 1);
  if (found) found.qty += qty;
  else bag.unshift({ id: p.id, n, size, qty });
  changeColor(p.id, n);
  active = null;
  fromView = null;
  editLine = null;
  syncBag();
}
function syncBag(scroll = 0) {
  save('bag', bag);
  header();
  showBag();
  $('.panel-content').scrollTop = scroll;
}
function bagRows(lines, editable) {
  return lines
    .map((line, index) => {
      const p = get(line.id);
      return `<div class="cart-row"><div class="thumb">${photo(p, line.n)}</div>
 <div class="cart-item"><div class="line"><strong>${p.name}</strong><span>${money(line.qty * p.price)}</span></div>
 <div class="minor">${p.colors[line.n]} / ${line.size} ${editable ? '' : '× ' + line.qty}</div>
 ${editable ? `<div class="cart-actions">${stepper(line.qty, index)}<button class="textlink" data-do="edit" data-val="${index}">Edit</button><button class="textlink" data-do="remove" data-val="${index}">Remove</button></div>` : ''}
 </div></div>`;
    })
    .join('');
}
function showBag() {
  if (!bag.length) {
    drawer(
      'bag',
      'Shopping bag (0)',
      empty(
        'Your bag is empty',
        'Choose a color and size to add your first piece.',
        'close',
        'Continue shopping',
        'bag',
      ),
    );
    return;
  }
  drawer(
    'bag',
    'Shopping bag (' + numBag() + ')',
    bagRows(bag, true),
    `
 <div class="line subtotal"><span>Subtotal</span>${money(sum(bag))}</div>
 <p class="minor">USD · ${online ? 'Demo checkout' : 'Offline demo checkout'}</p>
 <button class="primary" data-do="checkout">Checkout</button>
 <button class="textlink" data-do="close">Continue shopping</button>`,
  );
}
let shipping = 0;
function checkout() {
  const lines = bagRows(bag, false);
  drawer(
    'checkout',
    'Checkout',
    `<div class="notice"><strong>Demo checkout</strong><p>No payment will be taken and no items will be shipped.</p></div><h3>Delivery</h3>
 ${[
   ['Standard', '4–6 business days', 'Free'],
   ['Express', '1–2 business days', '$12'],
 ]
   .map(
     ([method, delay, price], i) =>
       `<label class="method"><input type="radio" name="shipping" value="${i * 12}" ${shipping === i * 12 ? 'checked' : ''}><span>${method}<small>${delay}</small></span>${price}</label>`,
   )
   .join('')}
 <h3>Order summary</h3>${lines}`,
    `<div class="line">Subtotal <span>${money(sum(bag))}</span></div><div class="line">Delivery <span id="shipping">${shipping ? '$12' : 'Free'}</span></div><div class="line subtotal">Total <span id="total">${money(sum(bag) + shipping)}</span></div><p id="order-error" role="alert"></p>
        <button class="primary" data-do="place">${online && !buyer ? 'Sign in to place order' : 'Place demo order'}</button>`,
    true,
  );
}
function receipt(just = false) {
  if (!order) {
    drawer(
      'receipt',
      'Last order',
      empty(
        'No orders yet',
        'Your last demo order will appear here on this device.',
        'close',
        'Continue shopping',
        'bag',
      ),
    );
    return;
  }
  drawer(
    'receipt',
    just ? 'Demo order complete' : 'Last order',
    `<div class="notice"><strong>Demo order #${order.code}</strong><p>Saved on this device. No payment or shipment was made.</p></div>
 ${bagRows(order.lines, false)}<div class="line">${order.shipping ? 'Express' : 'Standard'} delivery <span>${order.shipping ? '$12' : 'Free'}</span></div><div class="line subtotal">Total <span>${money(sum(order.lines) + order.shipping)}</span></div>`,
    '<button class="primary" data-do="close">Continue shopping</button>',
  );
}
function info() {
  drawer(
    'info',
    'Shopping help',
    `<div class="help"><h3>About OFFDAY</h3><p>OFFDAY is a demo clothing shop. Prices are in US dollars. The catalog uses illustrative images, and alternate colors are digital previews.</p><h3>Choosing a size</h3><p>Check the size guide on each product. A crossed-out size is unavailable for that style.</p><h3>Saving your picks</h3><p>Your wishlist and bag stay in this browser. ${online ? 'Signed-in orders are saved to your account.' : 'Offline mode saves only the last demo receipt on this device.'}</p><h3>Orders and delivery</h3><p>Checkout lets you try delivery options and review a sample order. No real goods are sold, charged or shipped.</p></div>`,
  );
}
const colorGroups = Object.fromEntries(Object.values(palette).map(([hex, group]) => [group, hex]));
Object.assign(colorGroups, {
  Neutral: '#e4d8c3',
  Blue: '#678abc',
  Red: '#bd2433',
  Green: '#506444',
  Pink: '#e8a8bc',
  Brown: '#8e5f42',
  Grey: '#a6a5a4',
});
function filters() {
  const chips = Object.entries(colorGroups)
    .map(
      ([g, hex]) =>
        `<button class="choice ${draft.colors.includes(g) ? 'chosen' : ''}" data-do="filter-color" aria-pressed="${draft.colors.includes(g)}" data-val="${g}"><i style="background:${hex}"></i>${g}</button>`,
    )
    .join('');
  drawer(
    'filters',
    'Filters',
    `<div class="filter-group"><h3>Size</h3><div class="sizes">${sizes.map((s) => `<button data-do="filter-size" aria-pressed="${draft.sizes.includes(s)}" data-val="${s}" class="${draft.sizes.includes(s) ? 'chosen' : ''}">${s}</button>`).join('')}</div></div>
 <div class="filter-group"><h3>Color</h3><div class="choices">${chips}</div></div>
 <div class="filter-group"><div class="line"><h3>Maximum price</h3><strong id="max-label">${money(draft.max)}</strong></div>
 <input id="max-price" type="range" min="20" max="${rangeMax}" step="5" value="${draft.max}" aria-label="Maximum price"><div class="line minor"><span>$20</span><span>${money(rangeMax)}</span></div></div>`,
    '<div class="line"><button class="textlink" data-do="filter-reset">Clear all</button><button class="primary" data-do="apply"></button></div>',
  );
  filterCount();
}
function filterCount() {
  const b = $('[data-do="apply"]');
  const count = list(draft).length;
  b.textContent = count ? 'Show ' + count + (count === 1 ? ' style' : ' styles') : 'No matching styles';
  b.disabled = !count;
}
function sortMenu(open) {
  const pop = $('#sort-menu');
  pop.hidden = !open;
  $('[data-do="sort"]').setAttribute('aria-expanded', open);
  if (open)
    pop.innerHTML = sorting
      .map(
        (v, i) =>
          `<button data-val="${i}" data-do="sort-set">${v} ${i === sort ? icon('check') : ''}</button>`,
      )
      .join('');
}
function toCatalog() {
  if ($('#shop').getBoundingClientRect().top < $('.topbar').offsetHeight - 2)
    $('#shop').scrollIntoView();
}
document.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-do]');
  if (!e.target.closest('.sortbox')) sortMenu(false);
  if (!btn) return;
  const { do: action, val } = btn.dataset,
    num = Number(val),
    id = Number(btn.dataset.id);
  switch (action) {
    case 'menu':
      showMenu();
      break;
    case 'next':
    case 'previous':
      changeSlide(slide + (action === 'next' ? 1 : -1));
      break;
    case 'slide':
      changeSlide(num);
      break;
    case 'nav':
      browse(num);
      break;
    case 'look':
    case 'wishlist':
      showList(action);
      break;
    case 'search':
      searchPanel(query);
      break;
    case 'suggest':
      browse(0, val);
      break;
    case 'results':
      browse(0, searchText.trim());
      break;
    case 'save':
      updateFavorite(id);
      break;
    case 'color':
      changeColor(id, num);
      break;
    case 'category':
      category = num;
      catalog();
      toCatalog();
      $('.categories .chosen').scrollIntoView({ block: 'nearest', inline: 'nearest' });
      break;
    case 'filters':
      draft = structuredClone(filter);
      filters();
      break;
    case 'filter-color':
    case 'filter-size': {
      const arr = action === 'filter-size' ? draft.sizes : draft.colors;
      if (arr.includes(val)) arr.splice(arr.indexOf(val), 1);
      else arr.push(val);
      btn.classList.toggle('chosen', arr.includes(val));
      btn.setAttribute('aria-pressed', arr.includes(val));
      filterCount();
      break;
    }
    case 'filter-reset':
      draft = blank();
      filters();
      break;
    case 'apply':
      filter = draft;
      closePanel();
      catalog();
      toCatalog();
      break;
    case 'clear':
      filter = blank();
      catalog();
      toCatalog();
      break;
    case 'unfilter':
      if (val.startsWith('Up to')) filter.max = rangeMax;
      else for (let k of ['sizes', 'colors']) filter[k] = filter[k].filter((v) => v !== val);
      catalog();
      toCatalog();
      break;
    case 'sort':
      sortMenu($('#sort-menu').hidden);
      break;
    case 'sort-set':
      sort = num;
      sortMenu(false);
      catalog();
      toCatalog();
      break;
    case 'top':
      window.scrollTo({ top: 0, behavior: 'smooth' });
      break;
    case 'more': {
      const pos = visible;
      visible += 12;
      catalog(false);
      $$('.grid .media')[pos]?.focus({ preventScroll: true });
      break;
    }
    case 'reset':
      browse();
      $('#shop').scrollIntoView();
      break;
    case 'close':
      closePanel();
      break;
    case 'back':
      goBack();
      break;
    case 'product':
      product(id);
      break;
    case 'zoom':
      zoom();
      break;
    case 'unit':
      metric = !!num;
      sizeGuide();
      break;
    case 'guide':
      sizeGuide();
      break;
    case 'size':
      active.size = val;
      $$('.sizes button', panel).forEach((b) => {
        b.classList.toggle('chosen', b === btn);
        b.setAttribute('aria-pressed', b === btn);
      });
      $('.size-error').textContent = '';
      break;
    case 'add':
      add();
      break;
    case 'bag':
      showBag();
      break;
    case 'edit':
      product(bag[num].id, num);
      break;
    case 'plus':
    case 'minus': {
      const q = action === 'plus' ? 1 : -1;
      if (currentView === 'product') updateDetailQuantity(q);
      else {
        bag[num].qty += q;
        syncBag($('.panel-content').scrollTop);
      }
      break;
    }
    case 'remove':
      bag.splice(num, 1);
      syncBag($('.panel-content').scrollTop);
      break;
    case 'checkout':
      shipping = 0;
      checkout();
      break;
    case 'place':
      place(btn);
      break;
    case 'account':
      account();
      break;
    case 'logout':
      ShopAPI.logout()
        .then(() => {
          buyer = null;
          header();
          closePanel();
        })
        .catch((error) =>
          drawer('account', 'Sign out', '<p role="alert">' + clean(error.message) + '</p>'),
        );
      break;
    case 'receipt':
      if (online) account();
      else receipt();
      break;
    case 'info':
      info();
      break;
  }
});
panel.addEventListener('submit', (e) => {
  e.preventDefault();
  browse(0, searchText.trim());
});
panel.addEventListener('input', (e) => {
  if (e.target.type === 'search') {
    searchText = e.target.value;
    searchResults(searchText.trim());
  }
  if (e.target.id === 'max-price') {
    draft.max = Number(e.target.value);
    $('#max-label').textContent = money(draft.max);
    filterCount();
  }
  if (e.target.name === 'shipping') {
    shipping = Number(e.target.value);
    $('#shipping').textContent = shipping ? '$12' : 'Free';
    $('#total').textContent = money(sum(bag) + shipping);
  }
});
panel.addEventListener('cancel', (e) => {
  e.preventDefault();
  if (active && ['guide', 'zoom'].includes(currentView)) goBack();
  else closePanel();
});
panel.addEventListener('click', (e) => {
  if (e.target !== panel) return;
  const r = panel.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
    closePanel();
});
document.addEventListener('keydown', (e) => {
  if (panel.open) return;
  if (e.key === 'Escape') sortMenu(false);
  if (e.key === '/' && !e.ctrlKey && !e.metaKey) {
    e.preventDefault();
    searchPanel(query);
  }
});
// With server.py the catalog, account and completed orders come from SQLite.
// Local HTML files still have the original offline demo.
let online = false;
let buyer = null;

function signInPanel(returnToCheckout = false) {
  const next = returnToCheckout ? '?next=checkout' : '';
  const login = 'register.html?mode=login' + (returnToCheckout ? '&next=checkout' : '');
  drawer(
    'account',
    'Your account',
    `
    <div class="account-invite">
      <h3>${returnToCheckout ? 'Sign in to finish checkout' : 'Save your orders'}</h3>
      <p>${returnToCheckout ? 'Your bag will be here when you return.' : 'Keep the colors and sizes from every demo order in one place.'}</p>
      <a class="primary" href="${login}">Sign in</a>
      <a class="secondary" href="register.html${next}">Register</a>
    </div>`,
  );
}

function orderSummary(record) {
  const lines = record.lines
    .map((line) => {
      const p = get(line.id);
      const n = p.colors.indexOf(line.color);
      return `<div class="cart-row"><div class="thumb">${photo(p, Math.max(n, 0))}</div>
      <div class="cart-item"><strong>${clean(line.name)}</strong>
      <div class="minor">${clean(line.color)} / ${clean(line.size)} × ${line.qty}</div>
      <span>${money(line.qty * line.price)}</span></div></div>`;
    })
    .join('');
  return `<section class="past-order">
    <h3>Order #${clean(record.code)}</h3><p class="minor">${clean(record.date)} UTC</p>
    ${lines}
    <div class="line minor">${record.shipping ? 'Express' : 'Standard'} delivery <span>${record.shipping ? money(record.shipping) : 'Free'}</span></div>
    <div class="line subtotal">Total <span>${money(record.total)}</span></div>
  </section>`;
}

async function account() {
  if (!online) {
    drawer(
      'account',
      'Offline preview',
      '<p>Start <strong>server.py</strong> and open <strong>http://127.0.0.1:3000</strong> to register and save orders. You can still browse and try demo checkout here.</p>',
    );
    return;
  }
  if (!buyer) return signInPanel();
  drawer('account', 'My orders', '<p role="status">Loading orders…</p>');
  try {
    const orders = await ShopAPI.orders();
    if (currentView !== 'account') return;
    const content = orders.length
      ? orders.map(orderSummary).join('')
      : empty(
          'No orders yet',
          'Your first demo order will appear here.',
          'close',
          'Browse the shop',
          'bag',
        );
    drawer(
      'account',
      'My orders',
      '<div class="line"><span>Signed in as <strong>' +
        clean(buyer.username) +
        '</strong></span><button class="textlink" data-do="logout">Sign out</button></div>' +
        content,
    );
  } catch (error) {
    if (currentView !== 'account') return;
    if (error.status === 401) {
      buyer = null;
      header();
      signInPanel();
    } else drawer('account', 'My orders', '<p role="alert">' + clean(error.message) + '</p>');
  }
}

async function place(button) {
  if (button.disabled || !bag.length) return;
  if (online && !buyer) return signInPanel(true);
  button.disabled = true;
  let saved;
  if (online) {
    const items = bag.map((line) => ({
      id: line.id,
      color: get(line.id).colors[line.n],
      size: line.size,
      qty: line.qty,
    }));
    try {
      saved = await ShopAPI.placeOrder(items, shipping ? 'express' : 'standard');
    } catch (error) {
      if (error.status === 401) {
        buyer = null;
        header();
        return signInPanel(true);
      }
      button.disabled = false;
      const warning = $('#order-error');
      if (warning) warning.textContent = error.message;
      return;
    }
  } else {
    order = { lines: bag, shipping, code: 'OD' + String(Date.now()).slice(-6) };
    save('order', order);
  }
  bag = [];
  save('bag', bag);
  header();
  if (!online) return receipt(true);
  drawer(
    'confirmation',
    'Demo order complete',
    '<div class="notice">Your order was saved. No payment or shipment was made.</div>' +
      orderSummary(saved),
    '<button class="primary" data-do="account">View my orders</button><button class="textlink" data-do="close">Continue shopping</button>',
  );
}

async function startShop() {
  if (location.protocol !== 'file:') {
    try {
      const [rows, user] = await Promise.all([ShopAPI.products(), ShopAPI.me()]);
      products = rows;
      online = true;
      buyer = user;
    } catch (error) {
      console.info('Using the offline demo.', error.message);
    }
  }
  rangeMax = Math.max(130, ...products.map((p) => p.price));
  filter = blank();
  header();
  catalog();
  const params = new URLSearchParams(location.search);
  if (params.has('checkout') || params.has('account')) {
    history.replaceState(null, '', location.pathname);
    if (params.has('checkout') && bag.length) checkout();
    else account();
  }
}
startShop();
