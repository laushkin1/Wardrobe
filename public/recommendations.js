const categoryRoles = new Map([
  ['tops', 'base'], ['top', 'base'], ['t-shirts', 'base'], ['tees', 'base'],
  ['shirts', 'base'], ['рубашки', 'base'], ['футболки', 'base'], ['верх', 'base'],
  ['knitwear', 'layer'], ['sweaters', 'layer'], ['hoodies', 'layer'],
  ['sweatshirts', 'layer'], ['трикотаж', 'layer'], ['свитеры', 'layer'],
  ['outerwear', 'outer'], ['jackets', 'outer'], ['coats', 'outer'],
  ['верхняя одежда', 'outer'], ['куртки', 'outer'],
  ['bottoms', 'bottom'], ['pants', 'bottom'], ['trousers', 'bottom'], ['jeans', 'bottom'],
  ['shorts', 'bottom'], ['низ', 'bottom'], ['джинсы', 'bottom'], ['брюки', 'bottom'],
  ['shoes', 'shoes'], ['footwear', 'shoes'], ['обувь', 'shoes'],
  ['accessories', 'accessory'], ['аксессуары', 'accessory']
]);

const nameRoles = [
  ['outer', /куртк|пальто|ветровк|пуховик|бомбер|пиджак|тренч|jacket|blazer|coat/],
  ['layer', /худи|свитер|джемпер|толстовк|свитшот|кардиган|жилет|hoodie|sweater|cardigan|sweatshirt/],
  ['bottom', /брюк|штан|джинс|джоггер|шорт|чинос|trousers|jeans|pants|joggers|shorts/],
  ['shoes', /кроссов|кед|туфл|ботин|лофер|сапог|sneaker|boots|loafers/],
  ['accessory', /ремень|шарф|кепк|шапк|очки|сумк|backpack|scarf|belt/],
  ['base', /футболк|рубашк|майк|лонгслив|поло|shirt|polo/]
];

const colorGroups = [
  ['black', /ч[её]рн|графит|black|charcoal/],
  ['white', /бел|молоч|айвори|экрю|white|ivory|ecru/],
  ['gray', /сер(ый|ая|ые|ого|о[- ])|gray|grey|silver|серебр/],
  ['cream', /беж|песоч|крем|beige|sand|cream/],
  ['brown', /корич|шоколад|карамел|brown|camel|tan(?!k)/],
  ['navy', /т[её]мно[- ]син|navy/],
  ['blue', /син|голуб|blue|деним|джинсов/],
  ['green', /зел[её]н|олив|хаки|green|olive|khaki/],
  ['red', /красн|бордо|бордов|red|burgundy|wine/],
  ['pink', /розов|pink|фукси/],
  ['yellow', /ж[её]лт|горчич|yellow|mustard/],
  ['orange', /оранж|рыж|терракот|orange|rust/],
  ['purple', /фиолет|лилов|сирен|лаванд|purple|violet|lilac/]
];

const neutrals = new Set(['black', 'white', 'gray', 'cream', 'brown', 'navy']);
const styleGroups = [
  ['casual', /повседнев|базов|casual|everyday|relaxed/],
  ['street', /городск|уличн|street|workwear|оверсайз|oversize/],
  ['smart', /классик|классич|делов|офис|наряд|smart|formal|tailor|classic/],
  ['sport', /спорт|бег|тренир|sport|athletic|activewear/]
];

const roleReasons = {
  base: 'Создаст основу образа',
  layer: 'Добавит средний слой',
  outer: 'Подойдёт для верхнего слоя',
  bottom: 'Дополнит выбранный верх',
  shoes: 'Завершит образ',
  accessory: 'Добавит акцент'
};

const roleWeights = {
  bottom: 8,
  base: 7,
  shoes: 6,
  layer: 3,
  outer: 3,
  accessory: 1
};

const outfits = [
  {name: 'На каждый день', roles: ['base', 'bottom', 'shoes'], style: 'casual'},
  {name: 'В нейтральных тонах', roles: ['layer', 'bottom', 'shoes', 'base'], palette: 'neutral'},
  {name: 'Городской образ', roles: ['outer', 'base', 'bottom', 'shoes'], requiredRole: 'outer', style: 'street'},
  {name: 'Собранный образ', roles: ['base', 'bottom', 'shoes', 'layer'], style: 'smart', requiredStyle: true},
  {name: 'Спортивный акцент', roles: ['layer', 'bottom', 'shoes', 'base'], style: 'sport', requiredStyle: true},
  {name: 'Слой за слоем', roles: ['layer', 'base', 'outer', 'bottom', 'shoes'], requiredRole: 'layer', layered: true},
  {name: 'Детали образа', roles: ['accessory', 'base', 'bottom', 'shoes'], requiredRole: 'accessory'},
  {name: 'Комплект из гардероба', roles: ['bottom', 'base', 'shoes', 'outer']},
  {name: 'С верхним слоем', roles: ['outer', 'layer', 'bottom', 'shoes'], requiredRole: 'outer'},
  {name: 'Повседневное сочетание', roles: ['shoes', 'bottom', 'base', 'layer'], style: 'casual'}
];

function profilesFor(items) {
  const unique = new Map();
  for (const item of items) {
    if (!item?.id || unique.has(item.id)) continue;
    const category = String(item.category ?? '').trim().toLowerCase();
    const name = String(item.name ?? '').toLowerCase();
    const namedRole = nameRoles.find(([, pattern]) => pattern.test(name))?.[0];
    const listedRole = categoryRoles.get(category);
    const role = listedRole === 'base' && namedRole === 'layer' ? namedRole : listedRole ?? namedRole;
    const colorText = String(item.color ?? '').toLowerCase();
    const color = colorGroups
      .map(([group, pattern]) => ({group, index: colorText.search(pattern)}))
      .filter(match => match.index >= 0)
      .sort((a, b) => a.index - b.index)[0]?.group;
    const styleText = (Array.isArray(item.style) ? item.style.join(' ') : String(item.style ?? '')).toLowerCase();
    const styles = new Set(styleGroups.filter(([, pattern]) => pattern.test(styleText)).map(([style]) => style));
    unique.set(item.id, {item, role, color, styles});
  }
  return [...unique.values()];
}

function colorFit(first, second) {
  if (!first || !second) return 0;
  if (first === second) return 2;
  if (neutrals.has(first) && neutrals.has(second)) return 2;
  if (neutrals.has(first) || neutrals.has(second)) return 1.5;
  if ((first === 'blue' && second === 'green') ||
      (first === 'green' && second === 'blue')) return 1;
  return -1;
}

function sharedStyle(first, second) {
  return [...first.styles].some(style => second.styles.has(style));
}

function styleFit(first, second) {
  if (sharedStyle(first, second)) return 1.7;
  if ((first.styles.has('sport') && second.styles.has('smart')) ||
      (first.styles.has('smart') && second.styles.has('sport'))) return -2;
  return 0;
}

function compatibility(candidate, selected) {
  if (!selected.length) return 0;
  const total = selected.reduce(
    (score, other) => score + colorFit(candidate.color, other.color) + styleFit(candidate, other),
    0
  );
  return total / selected.length;
}

function suggestionReason(candidate, selected) {
  if (selected.some(other => other.color && candidate.color === other.color)) {
    return 'Поддержит выбранную палитру';
  }
  if (selected.some(other => sharedStyle(candidate, other))) {
    return 'Подойдёт по стилю';
  }
  if (selected.some(other => colorFit(candidate.color, other.color) > 0)) {
    return 'Сочетается по цвету';
  }
  if (candidate.role === 'bottom' && !selected.some(other => ['base', 'layer', 'outer'].includes(other.role))) {
    return 'Подойдёт для основы образа';
  }
  return roleReasons[candidate.role];
}

export function suggestItems(items, selectedIds, limit = 8) {
  const profiles = profilesFor(items);
  const ids = new Set(selectedIds);
  const selected = profiles.filter(profile => ids.has(profile.item.id));
  const roles = new Set(selected.map(profile => profile.role));
  const ranked = profiles
    .filter(profile => profile.role && !ids.has(profile.item.id) && !roles.has(profile.role))
    .map(profile => ({
      profile,
      score: roleWeights[profile.role] + compatibility(profile, selected)
    }))
    .sort((a, b) => b.score - a.score);
  const firstInRole = new Map();
  const alternatives = [];
  for (const candidate of ranked) {
    const role = candidate.profile.role;
    if (firstInRole.has(role)) alternatives.push(candidate);
    else firstInRole.set(role, candidate);
  }
  return [...firstInRole.values(), ...alternatives]
    .slice(0, Math.max(0, limit))
    .map(({profile}) => ({item: profile.item, reason: suggestionReason(profile, selected)}));
}

function recipeScore(profile, recipe, counts) {
  const styleScore = recipe.style && profile.styles.has(recipe.style) ? 2 : 0;
  const paletteScore = recipe.palette === 'neutral' && profile.color
    ? (neutrals.has(profile.color) ? 2 : -1)
    : 0;
  return styleScore + paletteScore - (counts.get(profile.item.id) ?? 0) * 2;
}

function combine(pools, recipe, anchor, counts) {
  const selected = [anchor];
  for (const role of recipe.roles) {
    if (role === anchor.role) continue;
    const candidates = pools.get(role) ?? [];
    let best;
    let bestScore = -Infinity;
    for (const candidate of candidates) {
      const score = recipeScore(candidate, recipe, counts) + compatibility(candidate, selected);
      if (score > bestScore) {
        best = candidate;
        bestScore = score;
      }
    }
    if (best) selected.push(best);
  }
  return selected;
}

function qualifies(profiles, recipe) {
  if (profiles.length < 2) return false;
  const roles = new Set(profiles.map(profile => profile.role));
  if (![...roles].some(role => ['base', 'layer', 'outer'].includes(role))) return false;
  if (recipe.requiredRole && !roles.has(recipe.requiredRole)) return false;
  if (recipe.layered && !roles.has('outer') && !roles.has('base')) return false;
  if (recipe.requiredStyle && !profiles.some(profile => profile.styles.has(recipe.style))) return false;
  if (recipe.palette === 'neutral' && profiles.filter(profile => neutrals.has(profile.color)).length < 2) return false;
  return true;
}

function outfitNotes(profiles, recipe) {
  const roles = new Set(profiles.map(profile => profile.role));
  const hasUpper = roles.has('base') || roles.has('layer');
  if (!roles.has('bottom') && !roles.has('shoes')) return 'Добавьте низ и обувь, чтобы завершить образ.';
  if (!roles.has('bottom')) return 'Дополните сочетание вещью из категории «Низ».';
  if (!roles.has('shoes')) return 'Подберите обувь к этому сочетанию.';
  if (!hasUpper) return 'Подберите футболку, рубашку или трикотаж под верхний слой.';
  if (recipe.palette === 'neutral') return 'Вещи в нейтральных оттенках легко сочетать между собой.';
  if (recipe.layered) return 'Несколько слоёв позволяют менять образ в течение дня.';
  if (recipe.requiredRole === 'accessory') return 'Аксессуар дополняет комплект из верха, низа и обуви.';
  if (recipe.style === 'sport') return 'Вещь в спортивном стиле задаёт характер образу.';
  if (recipe.style === 'smart') return 'Вещь в классическом стиле делает сочетание собраннее.';
  if (roles.has('outer')) return 'Верхняя одежда дополняет повседневный комплект.';
  return 'Готовое сочетание верха, низа и обуви из вашего гардероба.';
}

export function lookKey(itemIds) {
  return JSON.stringify([...itemIds].sort());
}

export function suggestLooks(items, limit = 6) {
  const profiles = profilesFor(items);
  const pools = new Map();
  for (const profile of profiles) {
    if (!profile.role) continue;
    if (!pools.has(profile.role)) pools.set(profile.role, []);
    pools.get(profile.role).push(profile);
  }
  const looks = [];
  const counts = new Map();
  const used = new Set();
  for (const recipe of outfits) {
    if (looks.length >= limit) break;
    const anchors = recipe.roles.flatMap(role => pools.get(role) ?? [])
      .sort((a, b) => recipeScore(b, recipe, counts) - recipeScore(a, recipe, counts))
      .slice(0, 40);
    for (const anchor of anchors) {
      const selected = combine(pools, recipe, anchor, counts);
      if (!qualifies(selected, recipe)) continue;
      const itemIds = recipe.roles.map(role => selected.find(profile => profile.role === role)?.item.id).filter(Boolean);
      const key = lookKey(itemIds);
      if (used.has(key)) continue;
      used.add(key);
      for (const id of itemIds) counts.set(id, (counts.get(id) ?? 0) + 1);
      looks.push({name: recipe.name, notes: outfitNotes(selected, recipe), itemIds});
      break;
    }
  }
  return looks;
}

export function randomLook(items, previousIds = []) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  const suggestions = suggestLooks(shuffled, outfits.length);
  const previous = lookKey(previousIds);
  const alternatives = suggestions.filter((look) => lookKey(look.itemIds) !== previous);
  const choices = alternatives.length ? alternatives : suggestions;
  return choices[Math.floor(Math.random() * choices.length)];
}
