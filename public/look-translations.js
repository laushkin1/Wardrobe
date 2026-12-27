import { catalogText } from './catalog-text.js';
import { translate } from './i18n.js';

export const lookTranslationFields = ['name', 'notes'];

export function lookTranslation(look, field, target) {
  const original = look[field] ?? '';
  return look.translations?.[target]?.[field]
    ?? translate(target, translate(target, original), undefined, catalogText);
}

function sourceLanguage(text, hint) {
  if (/[іїєґ]/iu.test(text)) return 'uk';
  if (/[ыэёъ]/iu.test(text)) return 'ru';
  if (/\p{Script=Cyrillic}/u.test(text)) return hint === 'uk' ? 'uk' : 'ru';
  if (/\p{Script=Latin}/u.test(text)) return 'en';
}

export function needsLookTranslation(look, field, target) {
  const text = look[field];
  const source = text && sourceLanguage(text, look.sourceLanguage);
  return Boolean(source && source !== target && !Object.hasOwn(look.translations?.[target] ?? {}, field)
    && lookTranslation(look, field, target) === text);
}

export async function translateLookTexts(look, target, translators, signal, onProgress) {
  const result = {};
  for (const field of lookTranslationFields) {
    if (!needsLookTranslation(look, field, target)) continue;
    const source = sourceLanguage(look[field], look.sourceLanguage);
    const key = `${source}:${target}`;
    const options = { sourceLanguage: source, targetLanguage: target };
    if (!translators.has(key)) {
      translators.set(key, (async () => {
        const availability = await Translator.availability(options);
        signal.throwIfAborted();
        if (availability === 'unavailable') throw new DOMException('Unsupported translation', 'NotSupportedError');
        if (availability !== 'available' && !navigator.userActivation?.isActive) {
          throw new DOMException('Translation model requires activation', 'NotAllowedError');
        }
        return Translator.create({
          ...options,
          signal,
          monitor(monitor) {
            monitor.addEventListener('downloadprogress', (event) => onProgress(event.loaded));
          },
        });
      })());
    }
    const translator = await translators.get(key);
    result[field] = (await translator.translate(look[field], { signal })).trim();
    if (!result[field]) delete result[field];
  }
  return result;
}
