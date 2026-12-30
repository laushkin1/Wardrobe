import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { studioBacks, studioFronts } from '../public/studio-photos.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const fromRoot = (...parts) => path.join(root, ...parts);
const snapshot = fromRoot('data', 'pages.json');
const read = async (filename) => JSON.parse(await fs.readFile(filename, 'utf8'));
const pick = (record, fields) => Object.fromEntries(fields.filter((key) => Object.hasOwn(record, key))
  .map((key) => [key, record[key]]));
const itemFields = ['id', 'name', 'category', 'brand', 'size', 'color', 'description',
  'style', 'price', 'currency', 'storeUrl', 'coverMode', 'createdAt'];
const lookFields = ['id', 'name', 'notes', 'itemIds', 'createdAt', 'sourceLanguage'];

async function exportSnapshot() {
  const local = await read(fromRoot('data', 'state.json'));
  const published = {
    items: local.items.map((item) => pick(item, itemFields)),
    looks: local.looks.map((look) => {
      const fields = pick(look, lookFields);
      if (look.translations) {
        fields.translations = Object.fromEntries(['en', 'uk'].filter((language) => look.translations[language])
          .map((language) => [language, pick(look.translations[language], ['name', 'notes'])]));
      }
      return fields;
    }),
    dismissedLooks: local.dismissedLooks ?? [],
  };
  await fs.writeFile(snapshot, JSON.stringify(published, null, 2) + '\n');
  console.log(`Exported ${published.items.length} items and ${published.looks.length} saved outfits.`);
}

async function buildPages() {
  const { items, looks } = await read(snapshot);
  const itemsById = new Set(items.map(({ id }) => id));
  for (const look of looks) assert.ok(look.itemIds.every((id) => itemsById.has(id)), look.id);
  const images = new Set();
  for (const { id } of items) {
    for (const image of [studioFronts[id], studioBacks[id]?.src].filter(Boolean)) {
      assert.match(image, /^\/studio\/[\w.-]+$/);
      await fs.access(fromRoot('public', image.slice(1)));
      images.add(image.slice(1));
    }
  }

  const output = fromRoot('pages-dist');
  await fs.rm(output, { recursive: true, force: true });
  await fs.mkdir(path.join(output, 'studio'), { recursive: true });
  const files = ['app.js', 'browser-wardrobe.js', 'catalog-text.js', 'i18n.js', 'look-translations.js',
    'outfit-reorder.js', 'recommendations.js', 'studio-photos.js', 'styles.css', 'wardrobe-mark.png'];
  await Promise.all([...files, ...images].map((name) => fs.copyFile(fromRoot('public', name), path.join(output, name))));
  await fs.copyFile(snapshot, path.join(output, 'wardrobe-data.json'));

  const html = await fs.readFile(fromRoot('public', 'index.html'), 'utf8');
  assert.ok(html.includes('<html lang="ru">'));
  await fs.writeFile(path.join(output, 'index.html'), html.replace('<html lang="ru">', '<html lang="ru" data-wardrobe-storage="browser">'));
  await fs.writeFile(path.join(output, '.nojekyll'), '');
  console.log(`GitHub Pages build: ${items.length} items, ${images.size} studio photos, ${looks.length} saved outfits.`);
}

if (process.argv.includes('--export')) await exportSnapshot();
else await buildPages();
