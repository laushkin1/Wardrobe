import { translate } from './i18n.js';
import { lookKey, suggestLooks } from './recommendations.js';

const encoder = new TextEncoder();
const itemTextFields = ['name', 'category', 'brand', 'size', 'color', 'description', 'storeUrl'];

async function recommendationId(itemIds) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(lookKey(itemIds)));
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return 'recommendation-' + hex;
}

function savedLooks(base, changes) {
  const publishedIds = new Set(base.looks.map(({ id }) => id));
  const edits = new Map(changes.looks.map((look) => [look.id, look]));
  const hidden = new Set([...base.dismissedLooks, ...changes.dismissedLooks]);
  return [
    ...changes.looks.filter(({ id }) => !publishedIds.has(id)),
    ...base.looks.map((look) => edits.get(look.id) ?? look),
  ].filter(({ id }) => !hidden.has(id));
}

async function wardrobeState(base, changes) {
  const items = base.items.map((item) => ({ ...item, ...changes.items[item.id] }));
  const catalogIds = new Set(items.map(({ id }) => id));
  const saved = savedLooks(base, changes).map((look) => ({
    ...look, itemIds: look.itemIds.filter((id) => catalogIds.has(id)),
  }));
  const hidden = new Set([...saved.map(({ id }) => id), ...base.dismissedLooks, ...changes.dismissedLooks]);
  const recommended = await Promise.all(suggestLooks(items).map(async (look) => ({
    ...look, id: await recommendationId(look.itemIds),
  })));
  return { items, looks: [...saved, ...recommended.filter(({ id }) => !hidden.has(id))] };
}

function itemFields(payload, current, fail) {
  const updated = { ...current };
  for (const field of itemTextFields) {
    if (typeof payload[field] === 'string') updated[field] = payload[field].trim();
  }
  if (!updated.name) fail('Проверьте поле «{label}».', { label: 'Название' });
  if (updated.storeUrl) {
    let url;
    try { url = new URL(updated.storeUrl); }
    catch { fail('Введите полную ссылку на товар.'); }
    if (!['http:', 'https:'].includes(url.protocol)) fail('Ссылка на товар должна начинаться с http:// или https://.');
  }
  if (Object.hasOwn(payload, 'price')) {
    if (payload.price !== null && (!Number.isFinite(payload.price) || payload.price < 0)) {
      fail('Укажите цену числом от нуля.');
    }
    updated.price = payload.price;
    updated.currency = payload.price === null ? '' : 'EUR';
  }
  if (Array.isArray(payload.style)) {
    if (payload.style.length > 12) fail('Укажите до 12 стилей.');
    updated.style = payload.style;
  }
  if (['studio', 'studio-back'].includes(payload.coverMode)) updated.coverMode = payload.coverMode;
  return updated;
}

function lookFields(payload, current, items, fail) {
  const itemIds = payload.itemIds ?? current.itemIds;
  if (!Array.isArray(itemIds) || itemIds.length === 0 || itemIds.length > 100) {
    fail('Добавьте в лук от 1 до 100 вещей.');
  }
  const catalogIds = new Set(items.map(({ id }) => id));
  if (itemIds.some((id) => !catalogIds.has(id))) fail('Некоторых вещей уже нет в каталоге.');

  const name = (payload.name ?? current.name ?? '').trim();
  const notes = (payload.notes ?? current.notes ?? '').trim();
  if (!name || name.length > 120) fail('Проверьте поле «{label}».', { label: 'Название лука' });
  if (notes.length > 2000) fail('Проверьте поле «{label}».', { label: 'Заметки' });
  const sameText = name === current.name && notes === current.notes;
  return {
    id: current.id ?? crypto.randomUUID(),
    createdAt: current.createdAt ?? new Date().toISOString(),
    name, notes, itemIds: [...new Set(itemIds)],
    sourceLanguage: sameText ? current.sourceLanguage : payload.sourceLanguage ?? current.sourceLanguage,
    translations: sameText ? current.translations : undefined,
  };
}

function saveLook(changes, updated) {
  const index = changes.looks.findIndex(({ id }) => id === updated.id);
  if (index < 0) changes.looks.unshift(updated);
  else changes.looks[index] = updated;
}

export function createBrowserWardrobe(snapshotUrl) {
  const key = `wardrobe-pages-v1:${new URL('.', snapshotUrl).pathname}`;
  let snapshot;
  let queue = Promise.resolve();

  function readChanges() {
    try {
      const changes = JSON.parse(localStorage.getItem(key)) ?? {};
      return { items: changes.items ?? {}, looks: changes.looks ?? [], dismissedLooks: changes.dismissedLooks ?? [] };
    } catch {
      return { items: {}, looks: [], dismissedLooks: [] };
    }
  }

  async function perform(path, method, payload, language) {
    const fail = (message, values) => {
      const localized = values?.label ? { ...values, label: translate(language, values.label) } : values;
      throw new Error(translate(language, message, localized));
    };
    snapshot ??= fetch(snapshotUrl).then((response) => {
      if (!response.ok) fail('Запрос не выполнен.');
      return response.json();
    }).catch((error) => {
      snapshot = undefined;
      throw error;
    });
    const base = await snapshot;
    const changes = readChanges();
    const current = await wardrobeState(base, changes);
    if (method === 'GET' && path === '/api/state') return current;
    const [, itemId] = path.match(/^\/api\/items\/([\w-]+)$/) ?? [];
    const [, lookId, translation] = path.match(/^\/api\/looks\/([\w-]+)(\/translations)?$/) ?? [];
    let result;

    if (itemId && method === 'PUT') {
      const original = base.items.find(({ id }) => id === itemId);
      const item = current.items.find(({ id }) => id === itemId);
      if (!item) fail('Вещь не найдена.');
      const updated = itemFields(payload, item, fail);
      const fields = Object.fromEntries(Object.entries(updated)
        .filter(([name, value]) => JSON.stringify(value) !== JSON.stringify(original[name])));
      if (Object.keys(fields).length) changes.items[itemId] = fields;
      else delete changes.items[itemId];
    } else if (path === '/api/looks' && method === 'POST') {
      saveLook(changes, lookFields(payload, {}, current.items, fail));
    } else if (lookId && ['PUT', 'DELETE'].includes(method)) {
      const look = current.looks.find(({ id }) => id === lookId);
      if (!look) fail('Лук не найден.');
      if (translation) {
        const { source } = payload;
        if (!look.createdAt || look.name !== source?.name || look.notes !== source?.notes) {
          fail('Образ изменился. Откройте список образов ещё раз.');
        }
        const target = payload.language;
        if (method !== 'PUT' || !['en', 'uk'].includes(target)) fail('Не удалось сохранить перевод.');
        const fields = Object.fromEntries(['name', 'notes'].filter((field) => typeof payload.translation?.[field] === 'string')
          .map((field) => [field, payload.translation[field]]));
        const localized = { ...look.translations?.[target], ...fields };
        result = { ...look, translations: { ...look.translations, [target]: localized } };
        saveLook(changes, result);
      } else if (method === 'PUT') {
        saveLook(changes, lookFields(payload, look, current.items, fail));
      } else {
        changes.looks = changes.looks.filter(({ id }) => id !== lookId);
        if (!changes.dismissedLooks.includes(lookId)) changes.dismissedLooks.push(lookId);
      }
    } else {
      fail('Страница не найдена.');
    }

    try { localStorage.setItem(key, JSON.stringify(changes)); }
    catch { fail('Не удалось сохранить изменения в браузере.'); }
    return result ?? wardrobeState(base, changes);
  }

  return (path, method, payload, language) => {
    const work = () => perform(path, method, payload, language);
    if (method === 'GET') return queue.then(work);
    const operation = queue.then(() => navigator.locks ? navigator.locks.request(key, work) : work());
    queue = operation.catch(() => {});
    return operation;
  };
}
