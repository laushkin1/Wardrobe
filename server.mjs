import { createHash, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import * as fs from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pipeline } from 'node:stream/promises';
import { lookKey, suggestLooks } from './public/recommendations.js';
import { resolveLanguage, translate } from './public/i18n.js';
import { createPhoneAccess, sameNetwork } from './phone-access.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, 'public');
const studioDir = path.join(publicDir, 'studio');
const faviconFile = path.join(publicDir, 'wardrobe-mark.png');
const clothingDir = path.join(root, 'Clothing');
const dataDir = path.join(root, 'data');
const mediaDir = path.join(dataDir, 'media');
const stateFile = path.join(dataDir, 'state.json');
const port = Number(process.env.PORT ?? 4173);
const maxBodyBytes = 64 * 1024;
const canConvertImages = process.platform === 'darwin';

// Units of each currency per euro, from reference rates on 24–26 December 2026.
const euroRates = new Map([
  ['EUR', 1], ['USD', 1.0695], ['GEL', 2.7686], ['RSD', 117.779],
  ['UAH', 48.0318], ['RUB', 2.7686 / 0.031556],
]);

const webImageTypes = new Map([
  ['.jpg', 'image/jpeg'], ['.jpeg', 'image/jpeg'], ['.png', 'image/png'],
  ['.webp', 'image/webp'], ['.gif', 'image/gif'], ['.avif', 'image/avif'],
]);
const convertibleImageTypes = new Set(['.heic', '.heif', '.tiff', '.tif', '.bmp']);
const staticTypes = new Map([
  ...webImageTypes,
  ['.html', 'text/html; charset=utf-8'], ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'], ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'], ['.svg', 'image/svg+xml'],
  ['.ico', 'image/x-icon'], ['.woff', 'font/woff'], ['.woff2', 'font/woff2'],
]);

class RequestError extends Error {
  constructor(status, message, values) {
    super(message);
    this.status = status;
    this.values = values;
  }
}

const hashCache = new Map();
let mutationQueue = Promise.resolve();

function queueMutation(callback) {
  const operation = mutationQueue.then(callback);
  mutationQueue = operation.catch(() => {});
  return operation;
}

function relativeInside(directory, filename) {
  const relative = path.relative(directory, filename);
  return relative && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function safeResolve(directory, relative) {
  if (typeof relative !== 'string' || relative.includes('\0') || path.isAbsolute(relative)) {
    throw new RequestError(400, 'Недопустимый путь к файлу.');
  }
  const target = path.resolve(directory, relative);
  if (!relativeInside(directory, target)) {
    throw new RequestError(400, 'Недопустимый путь к файлу.');
  }
  return target;
}

function imageExtension(filename) {
  const extension = path.extname(filename).toLowerCase();
  return webImageTypes.has(extension) || (canConvertImages && convertibleImageTypes.has(extension))
    ? extension
    : null;
}

async function sha256(filename) {
  const digest = createHash('sha256');
  for await (const chunk of createReadStream(filename)) digest.update(chunk);
  return digest.digest('hex');
}

async function cachedHash(filename, fileStat) {
  const fingerprint = `${fileStat.dev}:${fileStat.ino}:${fileStat.size}:${fileStat.mtimeMs}:${fileStat.ctimeMs}`;
  const cached = hashCache.get(filename);
  if (cached?.fingerprint === fingerprint) return cached.hash;
  const hash = await sha256(filename);
  hashCache.set(filename, { fingerprint, hash });
  return hash;
}

async function readJsonFile(filename, fallback) {
  try {
    return JSON.parse(await fs.readFile(filename, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return fallback;
    throw error;
  }
}

async function writeState(contents) {
  const temporary = path.join(dataDir, `.state-${randomUUID()}.json`);
  try {
    await fs.writeFile(temporary, `${JSON.stringify(contents, null, 2)}\n`, { flag: 'wx' });
    await fs.rename(temporary, stateFile);
  } finally {
    await fs.rm(temporary, { force: true }).catch(() => {});
  }
}

async function loadState() {
  await fs.mkdir(dataDir, { recursive: true });
  const saved = await readJsonFile(stateFile, null);
  if (saved) {
    const items = saved.items.map(migrateItemPrice);
    if (items.every((item, index) => item === saved.items[index])) return saved;
    const migrated = { ...saved, items };
    await writeState(migrated);
    return migrated;
  }

  const seed = await readJsonFile(path.join(dataDir, 'seed.json'), []);
  const items = seed.map(migrateItemPrice);
  const receipts = {};
  for (const item of items) {
    for (const photo of item.photos ?? []) {
      if (!photo.source) continue;
      try {
        const filename = safeResolve(clothingDir, photo.source);
        let hash = photo.hash;
        if (!/^[a-f0-9]{64}$/.test(hash ?? '')) {
          const stat = await fs.lstat(filename);
          if (!stat.isFile()) continue;
          hash = await cachedHash(filename, stat);
        }
        receipts[hash] ??= { path: photo.source, itemId: item.id };
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
  }
  const initial = { items, looks: [], receipts };
  await writeState(initial);
  return initial;
}

let state = await loadState();

const recommendationPrefix = 'recommendation-';

function wardrobeLooks({ items, looks, dismissedLooks = [] }) {
  const hidden = new Set([...looks.map(({ id }) => id), ...dismissedLooks]);
  const recommended = suggestLooks(items).map((look) => ({
    ...look,
    id: recommendationPrefix + createHash('sha256').update(lookKey(look.itemIds)).digest('hex'),
  }));
  return [...looks, ...recommended.filter(({ id }) => !hidden.has(id))];
}

function publicState() {
  return {
    items: state.items.map(({ photos, coverMode, ...item }) => ({
      ...item,
      coverMode: coverMode === 'studio-back' ? 'studio-back' : 'studio',
    })),
    looks: wardrobeLooks(state),
  };
}

async function commit(nextState) {
  await writeState(nextState);
  state = nextState;
  return publicState();
}

function textValue(value, label, limit, required = false) {
  const result = value == null ? '' : value;
  if (typeof result !== 'string' || result.length > limit || (required && !result.trim())) {
    throw new RequestError(400, 'Проверьте поле «{label}».', { label });
  }
  return result.trim();
}

function priceValue(value) {
  if (value == null || value === '') return null;
  if ((typeof value !== 'number' && typeof value !== 'string') ||
    (typeof value === 'string' && !value.trim())) {
    throw new RequestError(400, 'Укажите цену числом от нуля.');
  }
  const price = Number(value);
  if (!Number.isFinite(price) || price < 0) {
    throw new RequestError(400, 'Укажите цену числом от нуля.');
  }
  return price;
}

function toEuros(amount, currency) {
  return Number((amount / euroRates.get(currency)).toFixed(2));
}

function migrateItemPrice(item) {
  if (item.price == null || item.currency === 'EUR') return item;
  const currency = item.currency || 'RUB';
  if (!euroRates.has(currency)) {
    return { ...item, price: null, currency: '', legacyPrice: { amount: item.price, currency } };
  }
  return { ...item, price: toEuros(item.price, currency), currency: 'EUR' };
}

function itemFields(payload, existing = {}) {
  const value = (key) => Object.hasOwn(payload, key) ? payload[key] : existing[key];
  const price = priceValue(value('price'));
  const currency = textValue(payload.currency, 'Валюта', 3).toUpperCase() || 'EUR';
  if (!euroRates.has(currency)) {
    throw new RequestError(400, 'Укажите цену в евро.');
  }
  const storeUrl = textValue(value('storeUrl'), 'Ссылка на магазин', 1000);
  if (storeUrl) {
    let url;
    try {
      url = new URL(storeUrl);
    } catch {
      throw new RequestError(400, 'Введите полную ссылку на товар.');
    }
    if (!['http:', 'https:'].includes(url.protocol)) {
      throw new RequestError(400, 'Ссылка на товар должна начинаться с http:// или https://.');
    }
  }
  const style = value('style');
  if (Array.isArray(style) && style.length > 12) {
    throw new RequestError(400, 'Укажите до 12 стилей.');
  }
  return {
    name: textValue(value('name'), 'Название', 120, true),
    category: textValue(value('category'), 'Категория', 80, true),
    brand: textValue(value('brand'), 'Бренд', 100),
    size: textValue(value('size'), 'Размер', 50),
    color: textValue(value('color'), 'Цвет', 80),
    description: textValue(value('description'), 'Описание', 2000),
    price: price === null ? null : toEuros(price, currency),
    currency: price === null ? '' : 'EUR',
    storeUrl,
    style: Array.isArray(style) ? style.map((entry) => textValue(entry, 'Стиль', 80)).filter(Boolean)
      : textValue(style, 'Стиль', 120),
  };
}

function lookFields(payload, existing = {}) {
  const itemIds = payload.itemIds ?? existing.itemIds;
  if (!Array.isArray(itemIds) || itemIds.length === 0 || itemIds.length > 100) {
    throw new RequestError(400, 'Добавьте в лук от 1 до 100 вещей.');
  }
  const ids = [...new Set(itemIds)];
  const catalogIds = new Set(state.items.map((item) => item.id));
  if (ids.some((id) => !catalogIds.has(id))) {
    throw new RequestError(400, 'Некоторых вещей уже нет в каталоге.');
  }
  const name = textValue(payload.name ?? existing.name, 'Название лука', 120, true);
  const notes = textValue(payload.notes ?? existing.notes, 'Заметки', 2000);
  const sameText = name === existing.name && notes === existing.notes;
  const sourceLanguage = !sameText && ['ru', 'en', 'uk'].includes(payload.sourceLanguage)
    ? payload.sourceLanguage : existing.sourceLanguage;
  return { name, notes, itemIds: ids, sourceLanguage, translations: sameText ? existing.translations : undefined };
}

async function collectImages(directory, entries = []) {
  const children = await fs.readdir(directory, { withFileTypes: true });
  for (const child of children) {
    if (child.name.startsWith('.')) continue;
    const filename = path.join(directory, child.name);
    if (child.isDirectory()) {
      await collectImages(filename, entries);
    } else if (child.isFile() && imageExtension(child.name)) {
      const stat = await fs.lstat(filename);
      if (!stat.isFile()) continue;
      const hash = await cachedHash(filename, stat);
      entries.push({ path: path.relative(clothingDir, filename).split(path.sep).join('/'), filename, hash });
    }
  }
  return entries;
}

async function scanImports() {
  let files;
  try {
    const directory = await fs.lstat(clothingDir);
    if (!directory.isDirectory()) throw new RequestError(400, 'Clothing должна быть обычной папкой.');
  } catch (error) {
    if (error.code === 'ENOENT') return { available: false, pending: [], duplicateCount: 0 };
    throw error;
  }
  try {
    files = await collectImages(clothingDir);
  } catch {
    throw new RequestError(503, 'Содержимое папки Clothing изменилось или сейчас недоступно. Проверьте папку ещё раз.');
  }
  files.sort((first, second) => first.path.localeCompare(second.path, 'ru', { numeric: true }));
  const seenPending = new Set();
  const pending = [];
  let duplicateCount = 0;
  for (const entry of files) {
    const receipt = state.receipts[entry.hash];
    if (receipt) {
      if (receipt.path !== entry.path) duplicateCount++;
      continue;
    }
    if (seenPending.has(entry.hash)) {
      duplicateCount++;
      continue;
    }
    seenPending.add(entry.hash);
    pending.push(entry);
  }
  return { available: true, pending, duplicateCount };
}

async function importStatus() {
  const { available, pending, duplicateCount } = await scanImports();
  const itemsBySource = new Map();
  for (const item of state.items) {
    for (const { hash } of item.photos ?? []) {
      if (!hash) continue;
      if (!itemsBySource.has(hash)) itemsBySource.set(hash, new Set());
      itemsBySource.get(hash).add(item.id);
    }
  }
  const imported = Object.entries(state.receipts).map(([hash, receipt]) => {
    const itemIds = new Set([receipt.itemId, ...(itemsBySource.get(hash) ?? [])]);
    return itemIds.size > 1 ? { ...receipt, itemIds: [...itemIds] } : receipt;
  });
  return {
    available,
    importedCount: imported.length,
    duplicateCount,
    imported,
    pending: pending.map(({ path }) => ({ path })),
  };
}

async function convertImage(source, target) {
  const child = spawn('/usr/bin/sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '85',
    '-Z', '1600', source, '--out', target], { stdio: 'ignore', timeout: 25000 });
  await new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (code) => code === 0 ? resolve() : reject(new Error('sips failed')));
  });
  await fs.access(target);
}

async function importPhotos(payload) {
  const paths = payload.paths;
  if (!Array.isArray(paths) || paths.length === 0 || paths.length > 100 ||
    paths.some((entry) => typeof entry !== 'string') || new Set(paths).size !== paths.length) {
    throw new RequestError(400, 'Выберите от 1 до 100 разных фото одной вещи.');
  }
  const currentItem = state.items.find((item) => item.id === payload.itemId);
  if (payload.itemId && !currentItem) throw new RequestError(404, 'Вещь не найдена.');
  if (!currentItem && (!payload.item || typeof payload.item !== 'object' || Array.isArray(payload.item))) {
    throw new RequestError(400, 'Заполните данные новой вещи.');
  }
  const fields = currentItem ?? itemFields(payload.item);
  const itemId = currentItem?.id ?? randomUUID();
  const { pending } = await scanImports();
  const pendingByPath = new Map(pending.map((entry) => [entry.path, entry]));
  const selected = paths.map((photo) => pendingByPath.get(photo));
  if (selected.some((entry) => !entry)) {
    throw new RequestError(409, 'Часть выбранных фото уже добавлена или перемещена. Проверьте папку ещё раз.');
  }

  const staging = await fs.mkdtemp(path.join(dataDir, '.import-'));
  const installed = [];
  let committed = false;
  try {
    const photos = [];
    const receipts = { ...state.receipts };
    await fs.mkdir(mediaDir, { recursive: true });
    for (const entry of selected) {
      const extension = imageExtension(entry.filename);
      const copiedSource = path.join(staging, `source-${randomUUID()}${extension}`);
      try {
        await fs.copyFile(entry.filename, copiedSource);
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        throw new RequestError(409, 'Фото «{path}» было перемещено. Проверьте папку ещё раз.', { path: entry.path });
      }
      if (await sha256(copiedSource) !== entry.hash) {
        throw new RequestError(409, 'Фото «{path}» изменилось. Проверьте папку ещё раз.', { path: entry.path });
      }
      const basename = `${randomUUID()}${canConvertImages ? '.jpg' : extension}`;
      const destination = path.join(mediaDir, basename);
      if (canConvertImages) {
        try {
          const converted = path.join(staging, basename);
          await convertImage(copiedSource, converted);
          await fs.rename(converted, destination);
        } catch {
          throw new RequestError(400, 'Не удалось открыть «{path}». Проверьте, что это фото в поддерживаемом формате.', { path: entry.path });
        }
      } else {
        await fs.rename(copiedSource, destination);
      }
      installed.push(destination);
      photos.push({ src: `/media/${basename}`, source: entry.path });
      receipts[entry.hash] = { path: entry.path, itemId };
    }
    const updated = currentItem
      ? { ...currentItem, photos: [...currentItem.photos, ...photos] }
      : { id: itemId, ...fields, photos, createdAt: new Date().toISOString() };
    const items = currentItem
      ? state.items.map((item) => item.id === itemId ? updated : item)
      : [updated, ...state.items];
    const response = await commit({ ...state, items, receipts });
    committed = true;
    return response;
  } finally {
    if (!committed) await Promise.allSettled(installed.map((file) => fs.rm(file, { force: true })));
    await fs.rm(staging, { recursive: true, force: true }).catch(() => {});
  }
}

async function bodyJson(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')) {
    throw new RequestError(415, 'Ожидаются данные в формате JSON.');
  }
  if (Number(req.headers['content-length']) > maxBodyBytes) {
    req.resume();
    throw new RequestError(413, 'Слишком большой запрос.');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBodyBytes) throw new RequestError(413, 'Слишком большой запрос.');
    chunks.push(chunk);
  }
  try {
    const result = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (result && typeof result === 'object' && !Array.isArray(result)) return result;
  } catch {
    // The response below also covers well-formed JSON with an invalid shape.
  }
  throw new RequestError(400, 'Не удалось прочитать данные запроса.');
}

function sendJson(res, data, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

async function sendFile(req, res, filename, type) {
  const real = await fs.realpath(filename);
  if (real !== filename) throw new RequestError(404, 'Файл не найден.');
  const stat = await fs.stat(filename);
  if (!stat.isFile()) throw new RequestError(404, 'Файл не найден.');
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': stat.size, 'Cache-Control': 'no-cache' });
  if (req.method === 'HEAD') return res.end();
  await pipeline(createReadStream(filename), res);
}

async function handleApi(req, res, url) {
  const pathname = url.pathname;
  const { method } = req;
  if (method === 'GET' && pathname === '/api/state') return sendJson(res, publicState());
  if (method === 'GET' && pathname === '/api/import') return sendJson(res, await importStatus());
  if (method === 'POST' && pathname === '/api/import') {
    const payload = await bodyJson(req);
    return sendJson(res, await queueMutation(() => importPhotos(payload)));
  }
  if (method === 'POST' && pathname === '/api/looks') {
    const payload = await bodyJson(req);
    const result = await queueMutation(() => {
      const look = { id: randomUUID(), ...lookFields(payload), createdAt: new Date().toISOString() };
      return commit({ ...state, looks: [look, ...state.looks] });
    });
    return sendJson(res, result, 201);
  }
  const translationMatch = pathname.match(/^\/api\/looks\/([\w-]+)\/translations$/);
  if (translationMatch && method === 'PUT') {
    const { language, source, translation } = await bodyJson(req);
    if (!['en', 'uk'].includes(language) || !translation || typeof translation !== 'object') {
      throw new RequestError(400, 'Не удалось сохранить перевод.');
    }
    const fields = {};
    if (Object.hasOwn(translation, 'name')) fields.name = textValue(translation.name, 'Название лука', 480, true);
    if (Object.hasOwn(translation, 'notes')) fields.notes = textValue(translation.notes, 'Заметки', 6000, true);
    if (!Object.keys(fields).length) throw new RequestError(400, 'Не удалось сохранить перевод.');
    const updated = await queueMutation(async () => {
      const look = state.looks.find(({ id }) => id === translationMatch[1]);
      if (!look) throw new RequestError(404, 'Лук не найден.');
      if (look.name !== source?.name || look.notes !== source?.notes) {
        throw new RequestError(409, 'Образ изменился. Откройте список образов ещё раз.');
      }
      const translation = { ...look.translations?.[language], ...fields };
      const updated = { ...look, translations: { ...look.translations, [language]: translation } };
      await commit({ ...state, looks: state.looks.map((entry) => entry === look ? updated : entry) });
      return updated;
    });
    return sendJson(res, updated);
  }
  const itemMatch = pathname.match(/^\/api\/items\/([\w-]+)$/);
  if (itemMatch && method === 'PUT') {
    const payload = await bodyJson(req);
    const result = await queueMutation(() => {
      const item = state.items.find((entry) => entry.id === itemMatch[1]);
      if (!item) throw new RequestError(404, 'Вещь не найдена.');
      const fields = itemFields(payload, item);
      const { coverMode } = payload;
      if (coverMode !== undefined && !['studio', 'studio-back'].includes(coverMode)) {
        throw new RequestError(400, 'Обложка не найдена.');
      }
      const updatedItem = { ...item, ...fields, ...(coverMode ? { coverMode } : {}) };
      const items = state.items.map((entry) => entry === item ? updatedItem : entry);
      return commit({ ...state, items });
    });
    return sendJson(res, result);
  }
  const lookMatch = pathname.match(/^\/api\/looks\/([\w-]+)$/);
  if (lookMatch && ['PUT', 'DELETE'].includes(method)) {
    const payload = method === 'PUT' ? await bodyJson(req) : null;
    const result = await queueMutation(() => {
      const id = lookMatch[1];
      const saved = state.looks.find((entry) => entry.id === id);
      const look = saved ?? wardrobeLooks(state).find((entry) => entry.id === id);
      if (!look) throw new RequestError(404, 'Лук не найден.');
      if (payload) {
        const updated = { ...look, ...lookFields(payload, look) };
        const looks = saved ? state.looks.map((entry) => entry === saved ? updated : entry)
          : [{ ...updated, createdAt: new Date().toISOString() }, ...state.looks];
        return commit({ ...state, looks });
      }
      const looks = state.looks.filter((entry) => entry !== saved);
      const nextState = { ...state, looks };
      if (id.startsWith(recommendationPrefix)) {
        nextState.dismissedLooks = [...(state.dismissedLooks ?? []), id];
      }
      return commit(nextState);
    });
    return sendJson(res, result);
  }
  throw new RequestError(404, 'Страница не найдена.');
}

async function route(req, res, network) {
  const actualPort = req.socket.localPort;
  const hosts = network ? [`${network.address}:${actualPort}`] : [`127.0.0.1:${actualPort}`, `localhost:${actualPort}`];
  if (!hosts.includes(req.headers.host) || (network && !sameNetwork(req.socket.remoteAddress, network))) {
    throw new RequestError(403, 'Откройте приложение по локальному адресу.');
  }
  const origin = `http://${req.headers.host}`;
  if (!['GET', 'HEAD'].includes(req.method) && req.headers.origin && req.headers.origin !== origin) {
    throw new RequestError(403, 'Этот запрос должен поступить из приложения.');
  }
  const url = new URL(req.url, origin);
  if (network) {
    if (req.method === 'GET' && url.pathname === '/' && phoneAccess.pair(url.searchParams.get('phone'), res)) return;
    if (!phoneAccess.authorized(req.headers.cookie)) {
      throw new RequestError(401, 'Откройте ссылку из раздела «С телефона» на компьютере.');
    }
  }
  if (!network && req.method === 'GET' && url.pathname === '/api/phone') {
    return sendJson(res, { enabled: Boolean(phoneAccess), links: phoneAccess?.links(actualPort) ?? [] });
  }
  if (url.pathname.startsWith('/api/')) return handleApi(req, res, url);
  if (!['GET', 'HEAD'].includes(req.method)) throw new RequestError(405, 'Метод не поддерживается.');
  let resource;
  try {
    resource = decodeURIComponent(url.pathname);
  } catch {
    throw new RequestError(400, 'Недопустимый адрес.');
  }
  if (resource === '/') resource = '/index.html';
  const type = staticTypes.get(path.extname(resource).toLowerCase());
  if (!type) throw new RequestError(404, 'Страница не найдена.');
  const filename = safeResolve(publicDir, resource.slice(1));
  if (type.startsWith('image/') && filename !== faviconFile && !relativeInside(studioDir, filename)) {
    throw new RequestError(404, 'Изображение не найдено.');
  }
  return sendFile(req, res, filename, type);
}

function handleRequest(req, res, network) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  route(req, res, network).catch((error) => {
    if (res.destroyed || res.headersSent) return;
    const language = resolveLanguage(req.headers['accept-language']);
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') {
      return sendJson(res, { error: translate(language, 'Файл не найден.') }, 404);
    }
    if (!(error instanceof RequestError)) console.error(error);
    const message = error instanceof RequestError ? error.message : 'Не удалось выполнить запрос.';
    const values = error.values?.label
      ? { ...error.values, label: translate(language, error.values.label) }
      : error.values;
    sendJson(res, { error: translate(language, message, values) }, error.status ?? 500);
  });
}

const phoneAccess = process.argv.includes('--phone') ? createPhoneAccess(handleRequest) : null;
const server = createServer(handleRequest);
server.listen(port, '127.0.0.1', () => {
  const actualPort = server.address().port;
  console.log(`Гардероб открыт по адресу http://127.0.0.1:${actualPort}`);
  phoneAccess?.listen(actualPort);
});
