import { randomLook, suggestItems } from './recommendations.js';
import { studioFronts, studioBacks } from './studio-photos.js';
import { countLabel, formats, resolveLanguage, translate } from './i18n.js';
import { catalogText } from './catalog-text.js';
import { lookTranslation, lookTranslationFields, needsLookTranslation, translateLookTexts } from './look-translations.js';
import { createBrowserWardrobe } from './browser-wardrobe.js';
import { enableOutfitReordering } from './outfit-reorder.js';

const categories = {
  tops: 'Футболки и поло', shirts: 'Рубашки', knitwear: 'Трикотаж',
  outerwear: 'Пиджаки и куртки', bottoms: 'Брюки и джинсы',
  shoes: 'Обувь', accessories: 'Аксессуары',
};
const catalogCategoryOrder = new Map(Object.keys(categories).map((category, index) => [category, index]));
const catalogTypePatterns = {
  tops: [
    /лонгсл[иі]в|футболк\p{L}* (?:с длинным рукавом|із довгим рукавом)|\blong[ -]sleeve/u,
    /футболк|\b(?:t-?shirts?|tees?)\b/,
    /поло|\bpolos?\b/,
    /майк|\b(?:tank tops?|singlets?)\b/,
  ],
  knitwear: [
    /(?:термо)?водолаз|термогольф|свитер\p{L}* с высоким воротом|светр\p{L}* із високим коміром|\bturtlenecks?\b/u,
    /джемпер|свитер|светр|кардиган|\b(?:jumpers?|sweaters?|cardigans?)\b/,
    /худи|худі|толстовк.*капюшон|\bhoodies?\b/,
    /свитшот|світшот|толстовк|\bsweatshirts?\b/,
    /олимпийк|олімпійк|\btrack jackets?\b/,
    /жилет|\b(?:vests?|waistcoats?)\b/,
  ],
  outerwear: [
    /пиджак|піджак|\bblazers?\b/,
    /ветровк|вітрівк|\bwindbreakers?\b/,
    /пуховик|стеган|стьобан|\b(?:puffers?|quilted)\b/,
    /куртк|бомбер|\b(?:jackets?|bombers?)\b/,
    /пальто|тренч|\b(?:coats?|trench)\b/,
  ],
  bottoms: [
    /(?:джинсов\p{L}* )?шорт|\b(?:(?:denim|cargo|jean)[ -]+)?shorts\b/u,
    /джинс|\bjeans\b/,
    /карго|\bcargo\b/,
    /джоггер|джогер|спортивн\p{L}* (?:брюк|штан)|\b(?:joggers?|track pants|sweatpants)\b/u,
    /брюк|штан|чинос|чінос|\b(?:trousers|pants|chinos)\b/,
    /лег[іи]нс|лосин|\b(?:thermal tights|leggings)\b/,
  ],
  shoes: [
    /кроссов|кросів|\b(?:sneakers?|trainers?)\b/,
    /ботин|черевик|сапог|чоб[іо]т|\bboots?\b/,
    /туфл|лофер|\b(?:loafers?|dress shoes)\b/,
  ],
  accessories: [
    /рюкзак|\bbackpacks?\b/,
    /сумк|сумочк|клатч|\b(?:bags?|crossbody|purses?|totes?|clutches?)\b/,
    /(?:^|[^\p{L}])очки(?!\p{L})|окуляр|\b(?:glasses|sunglasses|eyewear|spectacles)\b/u,
    /кепк|бейсболк|шапк|\b(?:caps?|beanies?|hats?)\b/,
    /галстук|краватк|\bties?\b/,
    /ремень|ремн|ремін|пояс|\bbelts?\b/,
    /цеп(?:ь|очк\p{L}*) (?:для|на) джинс|ланцюг\p{L}* (?:для|на) джинс|\b(?:jeans|wallet|pants) chains?\b/u,
    /перчатк|рукавичк|\bgloves?\b/,
    /браслет|\b(?:chain(?:[ -]link)?[ -]+)?bracelets?\b/,
    /кольц|каблучк|\brings?\b/,
    /цеп(?:ь|очк)|ланцю[гж]|чокер|колье|кольє|намист|\b(?:necklaces?|chokers?|chains?)\b/,
  ],
};
const labels = {
  tops: 'Верх', shirts: 'Рубашка', knitwear: 'Трикотаж',
  outerwear: 'Верхний слой', bottoms: 'Низ', shoes: 'Обувь', accessories: 'Аксессуары',
};
const icons = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  search: '<circle cx="10.8" cy="10.8" r="5.8"/><path d="m15 15 4 4"/>',
  filters: '<path d="M4 7h8m4 0h4M4 17h4m4 0h8M12 5v4M8 15v4"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  right: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  left: '<path d="M20 12H5m6-6-6 6 6 6"/>',
  next: '<path d="m9 6 6 6-6 6"/>',
  previous: '<path d="m15 6-6 6 6 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  import: '<path d="M12 15V3m-4 4 4-4 4 4M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/>',
  external: '<path d="M8 16 19 5m-8 0h8v8M17 14v5H5V7h5"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2 6m2-12v6h-6"/>',
  shuffle: '<path d="M3 6h2c5 0 7 12 12 12h4m-4-4 4 4-4 4M3 18h2c1.6 0 2.8-1.2 4-3m6-6c.8-1.8 2-3 4-3h2m-4-4 4 4-4 4"/>',
  hanger: '<path d="M10 6a2 2 0 1 1 3.2 1.6l-1.2.9v2.3l7.5 4.4a1.5 1.5 0 0 1-.7 2.8H5.2a1.5 1.5 0 0 1-.7-2.8l7.5-4.4"/>',
  edit: '<path d="m13 7 4 4M4 20l5-.9L20 8l-4-4L5 15z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="1"/><path d="M16 5V4H4v12h1"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>',
  grip: '<circle cx="9" cy="5" r="1" fill="currentColor"/><circle cx="15" cy="5" r="1" fill="currentColor"/><circle cx="9" cy="12" r="1" fill="currentColor"/><circle cx="15" cy="12" r="1" fill="currentColor"/><circle cx="9" cy="19" r="1" fill="currentColor"/><circle cx="15" cy="19" r="1" fill="currentColor"/>',
};

const main = document.querySelector('#main');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
const draftTray = document.querySelector('#draft-tray');
const languageSelect = document.querySelector('#language-select');
const appUrl = new URL('./', import.meta.url);
const browserWardrobe = document.documentElement.dataset.wardrobeStorage === 'browser'
  ? createBrowserWardrobe(new URL('wardrobe-data.json', appUrl)) : null;
const storageKey = (name) => browserWardrobe ? `wardrobe:${appUrl.pathname}:${name}` : name;
let language = readLanguage();
let loaded = false;
let toastTimer;
let items = [];
let looks = [];
let randomSelection = null;
let draft = readDraft();
let galleryIndex = 0;
let imported = null;
let importError = '';
let importVersion = 0;
let translationRun = 0;
let translationController;
const pendingPaths = new Set();
const defaultCatalogFilters = { category: '', search: '', sort: 'catalog', brand: '', size: '', min: '', max: '' };
const filters = { ...defaultCatalogFilters, open: false };
const t = (source, values) => translate(language, source, values);
const compare = (a, b) => formats[language].compare(a, b);
const catalogCopy = (source) => translate(language, source, undefined, catalogText);
const itemName = (item) => catalogCopy(item.name);
const lookText = (look, field) => lookTranslation(look, field, language);

function readLanguage() {
  try { return resolveLanguage(localStorage.getItem(storageKey('wardrobe-language'))); }
  catch { return 'ru'; }
}

function translateShell() {
  document.documentElement.lang = language;
  document.title = t('Wardrobe Studio — личный гардероб');
  const description = document.querySelector('meta[name="description"]');
  description.content = t('Личный каталог одежды, готовые сочетания и конструктор образов.');
  languageSelect.value = language;
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-label]').forEach((node) => {
    node.setAttribute('aria-label', t(node.dataset.i18nLabel));
    if (node.hasAttribute('title')) node.title = t(node.dataset.i18nLabel);
  });
}

function readDraft() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey('svoe-draft')));
    if (saved && Array.isArray(saved.itemIds)) {
      return {
        ...(typeof saved.id === 'string' ? { id: saved.id } : {}),
        name: typeof saved.name === 'string' ? saved.name : '',
        notes: typeof saved.notes === 'string' ? saved.notes : '',
        itemIds: [...new Set(saved.itemIds.filter((id) => typeof id === 'string'))],
      };
    }
  } catch { /* The wardrobe still works when storage is disabled. */ }
  return { name: '', notes: '', itemIds: [] };
}

function persistDraft() {
  try { localStorage.setItem(storageKey('svoe-draft'), JSON.stringify(draft)); } catch {}
  const count = document.querySelector('#draft-count');
  count.hidden = !draft.itemIds.length;
  count.textContent = draft.itemIds.length;
}

function sanitize(text) {
  return String(text ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function icon(name, size = 18) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
}

const itemCount = (value) => countLabel(language, value, 'item');
const photoCount = (value) => countLabel(language, value, 'photo');
const byId = (id) => items.find((item) => item.id === id);
const itemHref = (id) => `#item/${encodeURIComponent(id)}`;
const lookHref = (id) => `#look/${encodeURIComponent(id)}`;
const lookItems = (ids) => ids.map(byId).filter(Boolean);

function money(item) {
  return Number.isFinite(item.price) ? formats[language].euro.format(item.price) : '';
}

function galleryPhotos(item) {
  if (!item) return [];
  const front = studioFronts[item.id];
  const back = studioBacks[item.id];
  const studio = [
    ...(front ? [{ src: front, mode: 'studio', title: t('Вид спереди'), note: t('Студийная визуализация') }] : []),
    ...(back?.src ? [{ ...back, mode: 'studio-back', title: t(back.title), note: t(back.note) }] : []),
  ];
  return item.coverMode === 'studio-back' ? studio.reverse() : studio;
}

function productImage(item, { photo = galleryPhotos(item)[0], eager = false } = {}) {
  if (!photo) return `<span class="frame-placeholder" role="img" aria-label="${t('Студийное изображение пока недоступно')}">${icon('hanger', 36)}</span>`;
  const name = itemName(item);
  const alt = photo.title ? `${name} · ${photo.title}` : name;
  const src = new URL(photo.src.replace(/^\//, ''), appUrl).pathname;
  return `<img class="studio-photo" src="${sanitize(src)}" alt="${sanitize(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
}

function reorderHandle(item) {
  const label = sanitize(t('Переместить {name}', { name: itemName(item) }));
  return `<button class="reorder-handle" type="button" aria-label="${label}" title="${label}"
    aria-pressed="false" aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight">${icon('grip', 16)}</button>`;
}

function moveDraftItem(id, targetId) {
  const from = draft.itemIds.indexOf(id);
  const to = draft.itemIds.indexOf(targetId);
  if (from < 0 || to < 0 || from === to) return;
  draft.itemIds.splice(from, 1);
  draft.itemIds.splice(to, 0, id);
  persistDraft();
  for (const list of document.querySelectorAll('[data-reorder-list]')) {
    const entries = Array.from(list.children);
    if (from < to) entries[to].after(entries[from]);
    else entries[to].before(entries[from]);
  }
  showToast(t('{name} теперь на позиции {position} из {total}', {
    name: itemName(byId(id)), position: to + 1, total: draft.itemIds.length,
  }));
}

function renderDraftTray(revealLast = false) {
  const selected = lookItems(draft.itemIds);
  const scrollTop = draftTray.querySelector('.draft-thumbnails')?.scrollTop ?? 0;
  draftTray.hidden = !selected.length;
  if (!selected.length) {
    draftTray.replaceChildren();
    return;
  }
  draftTray.innerHTML = `<div class="draft-thumbnails" data-reorder-list>${selected.map((item) => {
    const name = itemName(item);
    const removeLabel = sanitize(t('Убрать {name}', { name }));
    return `<div class="draft-entry" data-reorder-item="${sanitize(item.id)}">
      ${selected.length > 1 ? reorderHandle(item) : ''}
      <a class="draft-thumbnail" href="${itemHref(item.id)}" aria-label="${sanitize(name)}" title="${sanitize(name)}">${productImage(item)}</a>
      <button class="draft-remove" type="button" data-action="remove" data-id="${sanitize(item.id)}" aria-label="${removeLabel}" title="${removeLabel}">${icon('close', 13)}</button>
    </div>`;
  }).join('')}</div>
    <a class="draft-open" href="#builder"><span><strong>${t('Черновик')}</strong><small>${itemCount(selected.length)}</small></span></a>`;
  const thumbnails = draftTray.querySelector('.draft-thumbnails');
  thumbnails.scrollTop = revealLast ? thumbnails.scrollHeight : scrollTop;
}

function showToast(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add('visible');
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 3200);
}

async function request(path, method = 'GET', body) {
  if (browserWardrobe) return browserWardrobe(path, method, body, language);
  const response = await fetch(path, {
    method,
    headers: {
      'Accept-Language': language,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || t('Запрос не выполнен.'));
  return result;
}

function applyState(state) {
  items = state.items;
  looks = state.looks;
  loaded = true;
  draft.itemIds = draft.itemIds.filter(byId);
  persistDraft();
}

function route() {
  const [page, id = ''] = (location.hash.slice(1) || 'catalog').split('/');
  if (browserWardrobe && page === 'import') return { page: 'catalog', id: '' };
  try { return { page: page === 'inspiration' ? 'looks' : page, id: decodeURIComponent(id) }; }
  catch { return { page: 'catalog', id: '' }; }
}

function empty(title, copy, action = '') {
  return `<div class="empty"><h2>${title}</h2><p>${copy}</p>${action}</div>`;
}

function uniqueValues(key) {
  return [...new Set(items.map((item) => item[key]).filter(Boolean))].sort(compare);
}

function option(value, text, selected) {
  return `<option value="${sanitize(value)}"${value === selected ? ' selected' : ''}>${sanitize(text)}</option>`;
}

function select(name, options, value, attrs = '') {
  return `<span class="select-shell"><select name="${sanitize(name)}" ${attrs}>${options.map(([id, label]) => option(id, label, value)).join('')}</select>${icon('down', 14)}</span>`;
}

function catalog() {
  const used = new Set(items.map((item) => item.category));
  const order = Object.entries(categories).filter(([id]) => used.has(id)).map(([id, name]) => [id, t(name)]);
  const sorting = [
    ['catalog', t('По умолчанию')], ['new', t('Сначала новые')], ['name', t('Название: А–Я')],
    ['category', t('По категории')], ['brand', t('По бренду')], ['size', t('По размеру')],
    ['price-low', t('Цена по возрастанию')], ['price-high', t('Цена по убыванию')],
  ];
  return `<section class="catalog" aria-labelledby="catalog-title">
    <div class="section-head"><h1 class="section-title" id="catalog-title">${t('Каталог')}</h1><span class="count" id="results-count" aria-live="polite"></span></div>
    <div class="catalog-toolbar">
      <div class="categories" aria-label="${t('Категории')}">${[['', t('Все вещи')], ...order].map(([id, name]) =>
        `<button class="category" type="button" data-action="category" data-id="${id}" aria-pressed="${id === filters.category}">${name}</button>`).join('')}</div>
      <div class="catalog-actions">
        <label class="search">${icon('search', 16)}<input type="search" data-filter="search" aria-label="${t('Поиск по каталогу')}" placeholder="${t('Поиск вещей')}" value="${sanitize(filters.search)}"></label>
        <button class="button tool-button" type="button" data-action="filters" aria-expanded="${filters.open}" aria-controls="filter-panel">${icon('filters', 16)}<span>${t('Фильтры')}</span><span class="filter-count" id="active-filter-count"></span></button>
        ${select('sort', sorting, filters.sort, `class="sort-select" aria-label="${t('Сортировка')}" data-filter="sort"`)}
      </div>
    </div>
    <div class="filter-panel" id="filter-panel"${filters.open ? '' : ' hidden'}>
      ${[['brand', t('Бренд')], ['size', t('Размер')]].map(([id, label]) => `<label class="field">${label}
        ${select(id, [['', t('Все')], ...uniqueValues(id).map((value) => [value, value])], filters[id], `data-filter="${id}"`)}
      </label>`).join('')}
      <label class="field">${t('Цена от, €')}<input type="number" min="0" step="any" data-filter="min" value="${sanitize(filters.min)}"></label>
      <label class="field">${t('Цена до, €')}<input type="number" min="0" step="any" data-filter="max" value="${sanitize(filters.max)}"></label>
      <button class="text-link filter-reset" data-action="reset" type="button">${t('Сбросить фильтры')}</button>
    </div>
    <div id="catalog-results"></div>
  </section>`;
}

function normalized(value) {
  return String(value ?? '').toLocaleLowerCase('ru').replace(/ё/g, 'е');
}

function catalogTypeRank({ category, name }) {
  const patterns = Object.hasOwn(catalogTypePatterns, category) ? catalogTypePatterns[category] : [];
  const title = normalized(name);
  let rank = patterns.length;
  let firstMatch = Infinity;
  for (const [index, pattern] of patterns.entries()) {
    const position = title.search(pattern);
    if (position >= 0 && position < firstMatch) {
      firstMatch = position;
      rank = index;
    }
  }
  return rank;
}

function sortCatalogGroups(output, alphabetical) {
  return output.map((item) => ({
    item,
    categoryRank: catalogCategoryOrder.get(item.category) ?? catalogCategoryOrder.size,
    typeRank: catalogTypeRank(item),
  })).sort((a, b) => {
    const categoryOrder = alphabetical
      ? compare(t(categories[a.item.category] || ''), t(categories[b.item.category] || ''))
      : a.categoryRank - b.categoryRank;
    return categoryOrder || a.typeRank - b.typeRank
      || (alphabetical ? compare(itemName(a.item), itemName(b.item)) : 0);
  }).map(({ item }) => item);
}

function filteredItems() {
  const query = normalized(filters.search).trim().split(/\s+/).filter(Boolean);
  const output = items.filter((item) => {
    if (filters.category && item.category !== filters.category) return false;
    if (['brand', 'size'].some((key) => filters[key] && item[key] !== filters[key])) return false;
    if (filters.min !== '' && (!money(item) || item.price < Number(filters.min))) return false;
    if (filters.max !== '' && (!money(item) || item.price > Number(filters.max))) return false;
    const category = categories[item.category] || '';
    const searchable = normalized([
      item.name, itemName(item), item.brand, item.size, category, t(category),
      item.color, t(item.color), item.description, catalogCopy(item.description), money(item), item.price,
    ].join(' '));
    return query.every((term) => searchable.includes(term));
  });
  if (filters.sort === 'catalog' || filters.sort === 'category') {
    return sortCatalogGroups(output, filters.sort === 'category');
  }
  if (filters.sort === 'new') output.sort((a, b) => compare(b.createdAt || '', a.createdAt || ''));
  if (filters.sort === 'name') output.sort((a, b) => compare(itemName(a), itemName(b)));
  if (['size', 'brand'].includes(filters.sort)) output.sort((a, b) => Number(!a[filters.sort]) - Number(!b[filters.sort]) || compare(a[filters.sort] || '', b[filters.sort] || '') || compare(itemName(a), itemName(b)));
  if (filters.sort.startsWith('price')) {
    const direction = filters.sort === 'price-low' ? 1 : -1;
    output.sort((a, b) => Number(!money(a)) - Number(!money(b)) || direction * (a.price - b.price));
  }
  return output;
}

const itemMeta = (item) => [item.brand, item.size, t(item.color)].filter(Boolean).join(' · ') || t(categories[item.category] || '');

function addButton(item, style = 'card') {
  const added = draft.itemIds.includes(item.id);
  if (style === 'detail') {
    return `<button type="button" class="button ${added ? '' : 'button-dark'}" data-action="add" data-id="${sanitize(item.id)}" ${added ? 'disabled' : ''}>${icon(added ? 'check' : 'plus')} ${added ? t('Уже в образе') : t('Добавить в образ')}</button>`;
  }
  return `<button class="product-add${added ? ' is-added' : ''}" type="button" data-action="add" data-id="${sanitize(item.id)}" aria-label="${sanitize(t(added ? 'Уже в образе: {name}' : 'Добавить в образ: {name}', { name: itemName(item) }))}" ${added ? 'disabled' : ''}>${icon(added ? 'check' : 'plus', 17)}</button>`;
}

function productCard(item, eager = false, reason = '') {
  return `<article class="product-card">
    <a class="product-link" href="${itemHref(item.id)}"><div class="product-photo">${productImage(item, { eager })}</div>
    <div class="product-info"><h3 class="product-title">${sanitize(itemName(item))}</h3>${money(item) ? `<span class="product-price">${sanitize(money(item))}</span>` : ''}</div>
    <p class="product-meta">${sanitize(itemMeta(item))}</p></a>
    ${addButton(item)}${reason ? `<p class="suggestion-reason">${sanitize(t(reason))}</p>` : ''}
  </article>`;
}

function updateCatalog() {
  const matches = filteredItems();
  document.querySelector('#results-count').textContent = itemCount(matches.length);
  const count = ['brand', 'size', 'min', 'max'].filter((key) => filters[key]).length;
  document.querySelector('#active-filter-count').textContent = count || '';
  document.querySelector('#catalog-results').innerHTML = matches.length
    ? `<div class="catalog-grid">${matches.map((item, index) => productCard(item, index < 4)).join('')}</div>`
    : empty(t('Ничего не найдено'), t('Измените запрос или сбросьте фильтры.'), `<button class="button" type="button" data-action="reset">${t('Сбросить фильтры')}</button>`);
}

function safeRetailLink(url) {
  try { return ['http:', 'https:'].includes(new URL(url).protocol) ? url : ''; } catch { return ''; }
}

function itemPage(id) {
  const item = byId(id);
  if (!item) return empty(t('Вещь не найдена'), t('Вернитесь в каталог.'), `<a class="button" href="#catalog">${t('Каталог')}</a>`);
  const photos = galleryPhotos(item);
  const photoTotal = photos.length;
  const currentPhoto = photos[galleryIndex];
  const storeUrl = safeRetailLink(item.storeUrl);
  const rows = [
    [t('Бренд'), item.brand || t('Не указан')], [t('Размер'), item.size || t('Не указан')],
    [t('Цвет'), t(item.color || 'Не указан')], [t('Цена новой вещи'), money(item) || t('Не подтверждена')],
  ];
  return `<div class="breadcrumbs"><a href="#catalog">${t('Каталог')}</a><span>/</span><span>${sanitize(t(categories[item.category] || 'Вещь'))}</span></div>
    <div class="item-layout">
      <section class="gallery" aria-label="${t('Студийные изображения')}">
        <div class="gallery-frame">
          <div class="gallery-main" id="gallery-main">${productImage(item, { photo: currentPhoto, eager: true })}</div>
          ${currentPhoto ? `<div class="gallery-meta">
            <span class="photo-caption">${sanitize(currentPhoto.title)}${currentPhoto.note ? ` <small>${sanitize(currentPhoto.note)}</small>` : ''}</span>
            ${photoTotal > 1 ? `<div class="gallery-controls">
              <button type="button" class="icon-button" data-action="previous-photo" aria-label="${t('Предыдущее фото')}">${icon('previous')}</button>
              <span>${galleryIndex + 1} / ${photoTotal}</span>
              <button type="button" class="icon-button" data-action="next-photo" aria-label="${t('Следующее фото')}">${icon('next')}</button>
            </div>` : ''}
          </div>` : ''}
        </div>
        ${photoTotal > 1 ? `<div class="gallery-thumbs">${photos.map((photo, index) => `<button class="thumb" type="button" data-action="photo" data-id="${index}" aria-label="${sanitize(photo.title)}" title="${sanitize(photo.title)}" aria-pressed="${index === galleryIndex}">${productImage(item, { photo })}</button>`).join('')}</div>` : ''}
      </section>
      <section class="item-copy">
        <div class="section-head item-category"><span>${sanitize(t(categories[item.category] || 'Вещь'))}</span>
          <button type="button" class="text-link" data-action="edit-item" data-id="${sanitize(id)}">${icon('edit', 14)} ${t('Редактировать')}</button></div>
        <h1>${sanitize(itemName(item))}</h1>
        ${item.description ? `<p class="item-description">${sanitize(catalogCopy(item.description))}</p>` : ''}
        <dl class="specs">${rows.map(([name, value]) => `<div><dt>${name}</dt><dd>${sanitize(value)}</dd></div>`).join('')}</dl>
        ${storeUrl ? `<a class="text-link store-link" href="${sanitize(storeUrl)}" target="_blank" rel="noopener noreferrer">${t('Открыть в магазине')} ${icon('external', 15)}</a>` : `<p class="store-link missing">${t('Ссылка на новую вещь не подтверждена')}</p>`}
        <div class="item-actions">${addButton(item, 'detail')}<a class="button" href="#builder">${t('К образу')} ${icon('right', 15)}</a></div>
      </section>
    </div>`;
}

function pageHeading(title, copy, action = '') {
  return `<div class="page-top section-head"><div><h1>${title}</h1>${copy ? `<p class="section-subtitle">${copy}</p>` : ''}</div>${action}</div>`;
}

function montage(pieces) {
  const preview = pieces.slice(0, 4);
  return `<div class="montage" data-count="${preview.length}" aria-hidden="true">${preview.map((item) => `<div class="montage-piece">${productImage(item)}</div>`).join('')}
    ${pieces.length > preview.length ? `<span class="montage-extra">+${formats[language].number.format(pieces.length - preview.length)}</span>` : ''}</div>`;
}

function lookActions(look) {
  const id = sanitize(look.id);
  return `<div class="look-actions">
    <button class="button" type="button" data-action="edit-look" data-id="${id}">${icon('edit', 15)} ${t('Редактировать')}</button>
    <button class="icon-button" type="button" data-action="copy-look" data-id="${id}" aria-label="${t('Копировать образ')}" title="${t('Копировать образ')}">${icon('copy', 15)}</button>
    <button class="icon-button" type="button" data-action="delete-look" data-id="${id}" aria-label="${t('Удалить образ')}" title="${t('Удалить образ')}">${icon('trash', 15)}</button>
  </div>`;
}

function lookCard(look) {
  const pieces = lookItems(look.itemIds);
  const id = sanitize(look.id);
  return `<article class="look-card" data-look-id="${id}">
    <a class="look-card-link" href="${lookHref(look.id)}" aria-labelledby="look-title-${id}" aria-describedby="look-count-${id}">${montage(pieces)}
      <div class="look-card-content"><span id="look-count-${id}" class="count">${itemCount(pieces.length)}</span>
        <h2 id="look-title-${id}" data-look-name>${sanitize(lookText(look, 'name'))}</h2>
        ${look.notes ? `<p data-look-notes>${sanitize(lookText(look, 'notes'))}</p>` : ''}
      </div>
    </a>
    ${lookActions(look)}
  </article>`;
}

const lookTranslationStatus = '<div id="look-translation-status" class="look-translation-status" aria-live="polite" hidden></div>';

function lookPage(id) {
  const look = getLook(id);
  const back = `<a href="#looks">${t('Образы')}</a>`;
  if (!look) return empty(t('Образ не найден'), t('Вернитесь в список образов.'), `<a class="button" href="#looks">${t('Образы')}</a>`);
  const pieces = lookItems(look.itemIds);
  return `<div class="breadcrumbs">${back}</div>
    <article class="look-detail" data-look-id="${sanitize(look.id)}">
      <header class="page-top section-head look-detail-header">
        <div><h1 data-look-name>${sanitize(lookText(look, 'name'))}</h1>
        ${look.notes ? `<p class="section-subtitle" data-look-notes>${sanitize(lookText(look, 'notes'))}</p>` : ''}</div>
        ${lookActions(look)}
      </header>
      ${lookTranslationStatus}
      <section aria-labelledby="look-items-title">
        <div class="section-head"><h2 id="look-items-title" class="section-title">${t('В образе')}</h2><span class="count">${itemCount(pieces.length)}</span></div>
        ${pieces.length ? `<div class="catalog-grid">${pieces.map((item, index) => productCard(item, index < 4)).join('')}</div>`
          : empty(t('В этом образе пока нет вещей'), '')}
      </section>
    </article>`;
}

function randomResult() {
  if (!randomSelection) return '';
  const { look, itemId } = randomSelection;
  const pieces = lookItems(look?.itemIds ?? [itemId]);
  if (!pieces.length) return '';
  return `<div class="random-preview" data-kind="${look ? 'look' : 'item'}">
    <div class="random-summary">
      <h2>${sanitize(look ? lookText(look, 'name') : itemName(pieces[0]))}</h2>
      ${look?.notes ? `<p>${sanitize(lookText(look, 'notes'))}</p>` : ''}
      ${look
        ? `<button type="button" class="button button-dark" data-action="open-random-look">${t('Открыть в конструкторе')} ${icon('right', 15)}</button>`
        : addButton(pieces[0], 'detail')}
    </div>
    <div class="random-pieces">${pieces.map((item) => `<a href="${itemHref(item.id)}" aria-label="${sanitize(itemName(item))}">
      <div class="product-photo">${productImage(item)}</div>${look ? `<span>${sanitize(itemName(item))}</span>` : ''}
    </a>`).join('')}</div>
  </div>`;
}

function looksPage() {
  return `${pageHeading(t('Образы'), '', `<a class="button button-dark" href="#builder">${icon('plus', 16)} ${t('Конструктор')}</a>`)}
    <section class="randomizer" aria-label="${t('Случайный выбор')}">
      <div class="randomizer-actions">
        <button class="button" type="button" data-action="random-look"${items.length < 2 ? ' disabled' : ''}>${icon('shuffle', 16)} ${t('Случайный образ')}</button>
        <button class="button" type="button" data-action="random-item"${items.length ? '' : ' disabled'}>${icon('hanger', 16)} ${t('Случайная вещь')}</button>
      </div>
      <div id="random-result" aria-live="polite">${randomResult()}</div>
    </section>
    ${lookTranslationStatus}
    ${looks.length ? `<div class="look-grid">${looks.map(lookCard).join('')}</div>`
    : empty(t('Здесь будут ваши образы'), t('Выберите вещи из каталога и сохраните первое сочетание.'), `<a href="#builder" class="button">${t('Собрать образ')}</a>`)}`;
}

function showLookTranslationStatus(message = '', retry = false, values) {
  const status = document.querySelector('#look-translation-status');
  if (!status) return;
  status.hidden = !message;
  status.innerHTML = message ? `<span>${t(message, values)}</span>${retry
    ? ` <button type="button" class="text-link" data-action="translate-looks">${t('Перевести образы')}</button>`
    : ''}` : '';
}

async function refreshLookTranslations() {
  const run = ++translationRun;
  translationController?.abort();
  translationController = undefined;
  const target = language;
  const { page, id } = route();
  if (target === 'ru' || (page !== 'looks' && page !== 'look')) return;
  const initialHash = location.hash;
  const stillCurrent = () => run === translationRun && location.hash === initialHash;
  const pending = looks.filter((look) => (page === 'looks' || look.id === id) && look.createdAt
    && lookTranslationFields.some((field) => needsLookTranslation(look, field, target)));
  if (!pending.length) return showLookTranslationStatus();
  if (typeof globalThis.Translator === 'undefined') {
    return showLookTranslationStatus('Автоматический перевод доступен в браузерах со встроенным переводчиком.');
  }

  showLookTranslationStatus('Переводим названия и заметки…');
  const translators = new Map();
  const controller = new AbortController();
  translationController = controller;
  let idleTimer;
  const resetIdleTimer = () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => controller.abort(new DOMException('Translation stalled', 'TimeoutError')), 90_000);
  };
  let downloadStep = -1;
  let failure;
  for (const look of pending) {
    if (controller.signal.aborted || !stillCurrent()) break;
    try {
      resetIdleTimer();
      const translation = await translateLookTexts(look, target, translators, controller.signal, (progress) => {
        if (controller.signal.aborted || !stillCurrent()) return;
        resetIdleTimer();
        const step = Math.floor(progress * 10);
        if (step === downloadStep) return;
        downloadStep = step;
        if (step === 10) showLookTranslationStatus('Переводим названия и заметки…');
        else showLookTranslationStatus('Загружаем языковой пакет: {progress}', false, { progress: `${step * 10}%` });
      });
      if (!stillCurrent()) break;
      if (!Object.keys(translation).length) continue;
      const updated = await request(`/api/looks/${encodeURIComponent(look.id)}/translations`, 'PUT', {
        language: target, source: { name: look.name, notes: look.notes }, translation,
      });
      looks = looks.map((entry) => entry.id === updated.id && entry.name === look.name && entry.notes === look.notes
        ? updated : entry);
      if (!stillCurrent()) break;
      const card = main.querySelector(`[data-look-id="${CSS.escape(updated.id)}"]`);
      if (card) {
        card.querySelector('[data-look-name]').textContent = lookText(updated, 'name');
        const note = card.querySelector('[data-look-notes]');
        if (note) note.textContent = lookText(updated, 'notes');
      }
    } catch (error) {
      failure ??= error;
    }
  }
  clearTimeout(idleTimer);
  for (const translator of translators.values()) translator.then((session) => session.destroy()).catch(() => {});
  if (!stillCurrent()) return;
  if (!failure) showLookTranslationStatus();
  else showLookTranslationStatus(failure.name === 'NotAllowedError'
    ? 'Для перевода нужны языковые пакеты браузера.' : 'Не удалось перевести часть образов.', true);
}

function builder() {
  const selected = lookItems(draft.itemIds);
  const suggested = suggestItems(items, draft.itemIds);
  return `${pageHeading(draft.id ? t('Редактировать образ') : t('Собрать образ'), '')}
    <div class="builder-layout">
      <section class="builder-main" aria-labelledby="selected-title">
        <div class="section-head"><h2 class="section-title" id="selected-title">${t('В образе')}</h2><span class="count">${itemCount(selected.length)}</span></div>
        ${selected.length > 1 ? `<p class="reorder-help">${t('Удерживайте ручку и перетаскивайте вещи, чтобы изменить порядок.')}</p>` : ''}
        ${selected.length ? `<div class="selected-grid" data-reorder-list>${selected.map((item) => `<article class="selected-item" data-reorder-item="${sanitize(item.id)}">
          <a href="${itemHref(item.id)}"><div class="product-photo">${productImage(item)}</div>
          <h3>${sanitize(itemName(item))}</h3><span>${sanitize(t(labels[item.category] || ''))}</span></a>
          ${selected.length > 1 ? reorderHandle(item) : ''}
          <button class="remove-piece icon-button" data-action="remove" data-id="${sanitize(item.id)}" type="button" aria-label="${sanitize(t('Убрать {name}', { name: itemName(item) }))}">${icon('close', 15)}</button>
        </article>`).join('')}</div>` : empty(t('Начните с одной вещи'), t('Выберите её в каталоге или из подборки ниже.'), `<a href="#catalog" class="button">${t('Открыть каталог')}</a>`)}
      </section>
      <form class="builder-form" id="look-form">
        <label class="field">${t('Название образа')}<input name="name" maxlength="120" placeholder="${t('Например, суббота в городе')}" value="${sanitize(draft.name)}" required></label>
        <label class="field">${t('Заметка')}<textarea name="notes" rows="3" maxlength="1000" placeholder="${t('Куда надеть или что попробовать')}">${sanitize(draft.notes)}</textarea></label>
        <button class="button button-dark" type="submit"${selected.length ? '' : ' disabled'}>${icon('check', 17)} ${t('Сохранить образ')}</button>
        ${draft.itemIds.length || draft.id ? `<button class="text-link" data-action="clear-draft" type="button">${t('Начать новый образ')}</button>` : ''}
      </form>
    </div>
    <section class="suggestions" aria-labelledby="suggestions-title">
      <div class="section-head"><div><h2 class="section-title" id="suggestions-title">${selected.length ? t('Подойдёт к образу') : t('С чего начать')}</h2>
      <p class="section-subtitle">${selected.length ? t('Подборка меняется по мере того, как вы добавляете вещи.') : t('Выберите первую вещь, чтобы увидеть подходящие к ней сочетания.')}</p></div><a href="#catalog" class="text-link">${t('Весь каталог')} ${icon('right', 14)}</a></div>
      ${suggested.length ? `<div class="catalog-grid">${suggested.map(({ item, reason }) => productCard(item, false, reason)).join('')}</div>` : empty(t('Подборка пока пуста'), t('Посмотрите другие вещи в каталоге.'))}
    </section>`;
}

function importPage() {
  return `${pageHeading(t('Импорт вещей'), t('Добавьте фотографии в папку Clothing. Выберите файлы одной вещи и создайте карточку или привяжите их к существующей.'),
    `<button class="button" type="button" data-action="scan">${icon('refresh', 16)} ${t('Проверить папку')}</button>`)}
    <div id="import-content">${importContent()}</div>`;
}

function importHistoryRow({ path, itemId, itemIds }) {
  if (!itemIds?.length) {
    const item = byId(itemId);
    if (!item) return `<li><span>${sanitize(path)}</span></li>`;
    return `<li><a href="${itemHref(item.id)}">${sanitize(path)}</a><span>${sanitize(itemName(item))}</span></li>`;
  }
  const links = lookItems(itemIds).map((item) => `<a href="${itemHref(item.id)}">${sanitize(itemName(item))}</a>`);
  return `<li><span>${sanitize(path)}</span><div class="import-history-items">${links.join('')}</div></li>`;
}

function importContent() {
  if (importError) return empty(t('Не удалось проверить папку'), sanitize(importError), `<button type="button" class="button" data-action="scan">${t('Повторить')}</button>`);
  if (!imported) return `<div class="loading" role="status">${t('Проверяем фотографии…')}</div>`;
  if (imported.available === false) return empty(t('Папка Clothing не найдена'), t('Создайте её рядом с приложением и положите туда фотографии.'));
  return `<div class="import-toolbar">
    <div class="import-summary"><span><strong>${formats[language].number.format(imported.pending.length)}</strong> ${t('новых')}</span><span><strong>${formats[language].number.format(imported.importedCount)}</strong> ${t('учтено')}</span>${imported.duplicateCount ? `<span>${countLabel(language, imported.duplicateCount, 'duplicate')}</span>` : ''}</div>
    <button class="button button-dark" id="group-import" type="button" data-action="group-import"${pendingPaths.size ? '' : ' disabled'}>${icon('plus', 16)} ${t('Продолжить')}<span id="import-selection">${pendingPaths.size ? ` (${pendingPaths.size})` : ''}</span></button></div>
    ${imported.pending.length ? `<div class="import-grid">${imported.pending.map(({ path }) =>
      `<label class="import-file"><input type="checkbox" data-import-path value="${sanitize(path)}"${pendingPaths.has(path) ? ' checked' : ''}>
      <span>${sanitize(path)}</span></label>`
    ).join('')}</div>` : empty(t('Все фотографии учтены'), t('Когда появятся новые файлы, они отобразятся здесь.'))}
    ${imported.imported?.length ? `<details class="import-history"><summary>${t('Учтённые файлы в папке')}</summary><ul>${imported.imported.map(importHistoryRow).join('')}</ul></details>` : ''}`;
}

async function scanImports() {
  if (route().page !== 'import') return;
  const version = ++importVersion;
  importError = '';
  imported = null;
  document.querySelector('#import-content').innerHTML = importContent();
  try {
    const result = await request('/api/import');
    if (version !== importVersion) return;
    imported = result;
    for (const path of pendingPaths) if (!imported.pending.some((photo) => photo.path === path)) pendingPaths.delete(path);
  } catch (error) {
    if (version !== importVersion) return;
    importError = error.message;
  }
  if (route().page === 'import') document.querySelector('#import-content').innerHTML = importContent();
}

function render({ revealLast = false } = {}) {
  const { page, id } = route();
  const activeSection = page === 'item' ? 'catalog' : page === 'look' ? 'looks' : page;
  document.querySelectorAll('[data-nav]').forEach((link) => {
    if (link.dataset.nav === activeSection) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  const pages = { item: () => itemPage(id), look: () => lookPage(id), looks: looksPage, builder, import: importPage };
  main.innerHTML = (pages[page] || catalog)();
  if (!pages[page]) updateCatalog();
  renderDraftTray(revealLast);
}

function openDialog(title, content) {
  dialog.innerHTML = `<div class="dialog-heading"><h2 id="dialog-title">${title}</h2><button class="icon-button clear" type="button" data-action="close-dialog" aria-label="${t('Закрыть')}">${icon('close')}</button></div>${content}`;
  if (!dialog.open) dialog.showModal();
}

async function openPhoneDialog() {
  const { enabled, links } = await request('/api/phone');
  const message = links.length
    ? 'Откройте ссылку на телефоне в той же сети. Оставьте Wardrobe Studio запущенным на компьютере.'
    : enabled ? 'Подключите компьютер и телефон к одной частной сети Wi-Fi. Ссылка появится, когда компьютер получит локальный адрес.'
      : 'Доступ с телефона можно включить командой npm run phone.';
  const fields = links.map((url) => `<div class="phone-link"><label class="field">${t('Ссылка для телефона')}
    <input type="url" readonly value="${sanitize(url)}"></label>
    <button class="button" type="button" data-action="copy-phone-link">${icon('copy', 15)} ${t('Скопировать ссылку')}</button></div>`).join('');
  openDialog(t('Гардероб на телефоне'), `<p class="dialog-message">${t(message)}</p>${fields}
    ${enabled ? `<button class="button" type="button" data-action="phone-access">${icon('refresh', 15)} ${t('Проверить сеть')}</button>` : ''}`);
}

function confirmation(title, message, action, callback) {
  openDialog(title, `<p class="dialog-message">${message}</p><div class="dialog-actions">
    <button class="button" type="button" data-action="close-dialog">${t('Отмена')}</button>
    <button class="button button-danger" type="button" id="confirm-action">${action}</button></div>`);
  dialog.querySelector('#confirm-action').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await callback();
      if (dialog.open) dialog.close();
    } catch (error) {
      showToast(error.message);
      button.disabled = false;
    }
  });
}

function updateDraft(next) {
  draft = next;
  persistDraft();
  if (route().page === 'builder') render();
  else location.hash = 'builder';
}

function itemFields(item = {}) {
  const values = Array.isArray(item.style) ? item.style.join(', ') : item.style || '';
  const input = (key, label, attrs = '') => `<label class="field">${label}<input name="${key}" value="${sanitize(item[key])}" ${attrs}></label>`;
  return `<div class="form-grid">
    <label class="field span-2">${t('Название')}<input name="name" maxlength="120" required value="${sanitize(item.name)}"></label>
    <label class="field">${t('Категория')}${select('category', Object.entries(categories).map(([id, name]) => [id, t(name)]), item.category || 'tops')}</label>
    ${input('brand', t('Бренд'), 'maxlength="100"')}
    ${input('size', t('Размер'), 'maxlength="50"')}${input('color', t('Цвет'), 'maxlength="80"')}
    ${input('price', t('Цена новой вещи, €'), `type="number" min="0" step="0.01" placeholder="${t('Например, 35.90')}"`)}
    <label class="field span-2">${t('Ссылка на товар в магазине')}<input type="url" name="storeUrl" value="${sanitize(item.storeUrl)}"></label>
    <label class="field span-2">${t('Стиль через запятую')}<input name="style" maxlength="120" value="${sanitize(values)}" placeholder="${t('Например, повседневный, классический')}"></label>
    <label class="field span-2">${t('Описание')}<textarea name="description" rows="3" maxlength="1200">${sanitize(item.description)}</textarea></label>
  </div>`;
}

function itemPayload(form) {
  const data = Object.fromEntries(new FormData(form));
  data.price = data.price === '' ? null : Number(data.price);
  data.style = data.style.split(',').map((entry) => entry.trim()).filter(Boolean);
  return data;
}

function formEnd(label) {
  return `<p class="form-error" role="alert"></p><div class="dialog-actions">
    <button class="button" data-action="close-dialog" type="button">${t('Отмена')}</button>
    <button class="button button-dark" type="submit">${label}</button></div>`;
}

function openItemEditor(item) {
  const photos = galleryPhotos(item);
  const covers = photos.length > 1 ? `<fieldset class="cover-choices"><legend>${t('Обложка')}</legend>
    ${photos.map((photo, index) => `<label title="${sanitize(photo.title)}">
    <input type="radio" name="coverMode" value="${photo.mode}" aria-label="${sanitize(photo.title)}"${index === 0 ? ' checked' : ''}>
    ${productImage(item, { photo })}</label>`).join('')}</fieldset>` : '';
  openDialog(t('Редактировать вещь'), `<form id="item-form" data-id="${sanitize(item.id)}">${itemFields(item)}${covers}${formEnd(t('Сохранить'))}</form>`);
}

function openImportEditor(existing = false) {
  const selection = `<p class="dialog-message">${t('Выбрано {count}.', { count: photoCount(pendingPaths.size) })}${existing ? '' : ` ${t('Студийные изображения добавляются отдельно.')}`}</p>`;
  openDialog(t('Добавить фотографии'), `<div class="import-tabs">
    <button type="button" class="button ${existing ? '' : 'button-dark'}" data-action="new-import" aria-pressed="${!existing}">${t('Новая вещь')}</button>
    <button type="button" class="button ${existing ? 'button-dark' : ''}" data-action="existing-import" aria-pressed="${existing}"${items.length ? '' : ' disabled'}>${t('К существующей')}</button>
    </div><form id="import-form" data-mode="${existing ? 'existing' : 'new'}">${selection}
    ${existing
      ? `<label class="field">${t('Вещь в каталоге')}${select('itemId', items.map((item) => [item.id, `${itemName(item)}${item.brand ? ' · ' + item.brand : ''}`]), '', 'required')}</label>`
      : itemFields()}
    ${formEnd(existing ? t('Привязать файлы') : t('Создать карточку'))}</form>`);
}

function getLook(id) {
  return looks.find((look) => look.id === id);
}

function replaceDraft(next) {
  const changed = draft.id || draft.name.trim() || draft.notes.trim() || draft.itemIds.length;
  if (changed) confirmation(t('Открыть другой образ?'), t('Текущий черновик будет заменён.'), t('Открыть'), () => updateDraft(next));
  else updateDraft(next);
}

function rerenderAt(action, id) {
  render();
  [...main.querySelectorAll(`[data-action="${action}"]`)].find((button) => button.dataset.id === id)?.focus();
}

async function act(button) {
  const { action, id } = button.dataset;
  if (action === 'category') {
    filters.category = id;
    main.querySelectorAll('[data-action="category"]').forEach((tab) => tab.setAttribute('aria-pressed', String(tab.dataset.id === id)));
    updateCatalog();
  } else if (action === 'filters') {
    filters.open = !filters.open;
    button.setAttribute('aria-expanded', String(filters.open));
    document.querySelector('#filter-panel').hidden = !filters.open;
  } else if (action === 'reset') {
    Object.assign(filters, defaultCatalogFilters);
    render();
    main.querySelector('[data-filter="search"]').focus();
  } else if (action === 'add' && byId(id) && !draft.itemIds.includes(id)) {
    draft.itemIds.push(id);
    persistDraft();
    if (route().page === 'builder') {
      render({ revealLast: true });
    } else {
      button.outerHTML = addButton(byId(id), button.classList.contains('product-add') ? 'card' : 'detail');
      renderDraftTray(true);
    }
    showToast(t('Вещь добавлена в образ'));
  } else if (action === 'remove') {
    const position = draftTray.contains(button) ? draft.itemIds.indexOf(id) : -1;
    draft.itemIds = draft.itemIds.filter((value) => value !== id);
    persistDraft();
    render();
    if (position >= 0) {
      const buttons = draftTray.querySelectorAll('.draft-remove');
      const next = buttons[Math.min(position, buttons.length - 1)] ?? document.querySelector('.header-build');
      next.focus({ preventScroll: true });
    }
    showToast(t('Вещь убрана из черновика'));
  } else if (action === 'clear-draft') {
    confirmation(t('Начать новый образ?'), t('Текущий черновик будет очищен.'), t('Начать заново'), () => updateDraft({ name: '', notes: '', itemIds: [] }));
  } else if (['photo', 'next-photo', 'previous-photo'].includes(action)) {
    const count = galleryPhotos(byId(route().id)).length;
    if (!count) return;
    galleryIndex = action === 'photo' ? Number(id) : (galleryIndex + count + (action === 'next-photo' ? 1 : -1)) % count;
    rerenderAt(action, id);
  } else if (action === 'edit-item' && byId(id)) {
    openItemEditor(byId(id));
  } else if (action === 'random-look') {
    const look = randomLook(items, randomSelection?.look?.itemIds);
    if (!look) return showToast(t('Пока мало вещей для случайного образа'));
    randomSelection = { look };
    document.querySelector('#random-result').innerHTML = randomResult();
  } else if (action === 'random-item') {
    const choices = items.length > 1 ? items.filter((item) => item.id !== randomSelection?.itemId) : items;
    const item = choices[Math.floor(Math.random() * choices.length)];
    if (item) {
      randomSelection = { itemId: item.id };
      document.querySelector('#random-result').innerHTML = randomResult();
    }
  } else if (action === 'open-random-look' && randomSelection?.look) {
    const { look } = randomSelection;
    replaceDraft({ name: lookText(look, 'name'), notes: lookText(look, 'notes'), itemIds: [...look.itemIds] });
  } else if (action === 'edit-look' && getLook(id)) {
    const look = getLook(id);
    if (draft.id === id) location.hash = 'builder';
    else {
      const fields = look.createdAt ? look : { ...look, name: lookText(look, 'name'), notes: lookText(look, 'notes') };
      replaceDraft({ ...fields, itemIds: [...look.itemIds] });
    }
  } else if (action === 'copy-look' && getLook(id)) {
    const look = getLook(id);
    button.disabled = true;
    applyState(await request('/api/looks', 'POST', {
      name: `${lookText(look, 'name').slice(0, 110)} ${t('(копия)')}`, notes: lookText(look, 'notes'),
      itemIds: look.itemIds, sourceLanguage: language,
    }));
    render();
    refreshLookTranslations();
    showToast(t('Копия сохранена'));
  } else if (action === 'delete-look' && getLook(id)) {
    confirmation(t('Удалить образ?'), sanitize(t('«{name}» будет удалён из ваших образов.', { name: lookText(getLook(id), 'name') })), t('Удалить'), async () => {
      applyState(await request(`/api/looks/${encodeURIComponent(id)}`, 'DELETE'));
      if (draft.id === id) {
        delete draft.id;
        persistDraft();
      }
      const active = route();
      if (active.page === 'look' && active.id === id) location.hash = 'looks';
      else {
        render();
        refreshLookTranslations();
      }
      showToast(t('Образ удалён'));
    });
  } else if (action === 'translate-looks') {
    await refreshLookTranslations();
  } else if (action === 'phone-access') {
    await openPhoneDialog();
  } else if (action === 'copy-phone-link') {
    const input = button.closest('.phone-link').querySelector('input');
    try {
      await navigator.clipboard.writeText(input.value);
      button.innerHTML = `${icon('check', 15)} ${t('Ссылка скопирована')}`;
    } catch {
      input.focus();
      input.select();
    }
  } else if (action === 'scan') {
    await scanImports();
  } else if (action === 'group-import' && pendingPaths.size) {
    openImportEditor();
  } else if (action === 'existing-import' || action === 'new-import') {
    openImportEditor(action === 'existing-import');
  } else if (action === 'close-dialog') {
    dialog.close();
  } else if (action === 'retry') {
    await initialize();
  }
}

async function submitForm(form) {
  if (!['look-form', 'item-form', 'import-form'].includes(form.id)) return;
  const button = form.querySelector('[type="submit"]');
  if (button.disabled) return;
  button.disabled = true;
  const errorOutput = form.querySelector('.form-error');
  if (errorOutput) errorOutput.textContent = '';
  try {
    if (form.id === 'look-form') {
      const wasEditing = Boolean(draft.id);
      applyState(await request(wasEditing ? `/api/looks/${encodeURIComponent(draft.id)}` : '/api/looks', wasEditing ? 'PUT' : 'POST',
        { name: draft.name.trim(), notes: draft.notes, itemIds: draft.itemIds, sourceLanguage: language }));
      draft = { name: '', notes: '', itemIds: [] };
      persistDraft();
      location.hash = 'looks';
      showToast(t('Образ сохранён'));
    } else if (form.id === 'item-form') {
      applyState(await request(`/api/items/${encodeURIComponent(form.dataset.id)}`, 'PUT', itemPayload(form)));
      galleryIndex = 0;
      dialog.close();
      render();
      showToast(t('Карточка обновлена'));
    } else {
      const paths = imported.pending.filter(({ path }) => pendingPaths.has(path)).map(({ path }) => path);
      const existing = form.dataset.mode === 'existing';
      const fields = existing ? { itemId: form.elements.itemId.value } : { item: itemPayload(form) };
      applyState(await request('/api/import', 'POST', { paths, ...fields }));
      pendingPaths.clear();
      dialog.close();
      await scanImports();
      showToast(existing ? t('Файлы привязаны к вещи') : t('Карточка добавлена в каталог'));
    }
  } catch (error) {
    if (errorOutput) errorOutput.textContent = error.message;
    else showToast(error.message);
  } finally {
    button.disabled = false;
  }
}

enableOutfitReordering(moveDraftItem);

document.addEventListener('click', (event) => {
  const logo = event.target.closest('a[data-catalog-home]');
  if (logo) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    Object.assign(filters, defaultCatalogFilters, { open: false });
    if (location.hash === logo.hash) {
      event.preventDefault();
      renderRoute();
    }
    return;
  }
  const button = event.target.closest('button[data-action]');
  if (!button || button.disabled) return;
  act(button).catch((error) => {
    button.disabled = false;
    showToast(error.message);
  });
});

document.addEventListener('input', (event) => {
  const input = event.target;
  const key = input.dataset.filter;
  if (key) {
    filters[key] = input.value;
    updateCatalog();
  }
  if (input.form?.id === 'look-form' && ['name', 'notes'].includes(input.name)) {
    draft[input.name] = input.value;
    persistDraft();
  }
});

document.addEventListener('change', (event) => {
  const input = event.target;
  if (!input.hasAttribute('data-import-path')) return;
  if (input.checked) pendingPaths.add(input.value);
  else pendingPaths.delete(input.value);
  document.querySelector('#group-import').disabled = !pendingPaths.size;
  document.querySelector('#import-selection').textContent = pendingPaths.size ? ` (${pendingPaths.size})` : '';
});

document.addEventListener('submit', (event) => {
  event.preventDefault();
  submitForm(event.target);
});

languageSelect.addEventListener('change', () => {
  language = resolveLanguage(languageSelect.value);
  try { localStorage.setItem(storageKey('wardrobe-language'), language); } catch {}
  translateShell();
  toast.classList.remove('visible');
  if (!loaded) return initialize();
  render();
  refreshLookTranslations();
  if (route().page === 'import') scanImports();
});

function renderRoute() {
  if (dialog.open) dialog.close();
  galleryIndex = 0;
  render();
  scrollTo(0, 0);
  main.focus({ preventScroll: true });
  refreshLookTranslations();
  if (route().page === 'import') scanImports();
}

window.addEventListener('hashchange', renderRoute);

async function initialize() {
  try {
    applyState(await request('/api/state'));
    render();
    refreshLookTranslations();
    if (route().page === 'import') await scanImports();
  } catch (error) {
    main.innerHTML = empty(t('Гардероб не открылся'), sanitize(error.message), `<button class="button" data-action="retry">${t('Повторить')}</button>`);
  }
}

document.querySelector('#header-import').innerHTML = icon('import', 19);
document.querySelector('#header-import').hidden = Boolean(browserWardrobe);
document.querySelector('#header-plus').innerHTML = icon('plus', 16);
document.querySelector('#phone-access').hidden = Boolean(browserWardrobe) || !['127.0.0.1', 'localhost'].includes(location.hostname);
translateShell();
initialize();
