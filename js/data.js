// Редкости и каталог (цены фиксированные; при наличии API можно подтянуть актуальные)
const RAR = {
  common:   { c: '#7b8aa8', n: 'Обычный' },
  uncommon: { c: '#4aa3ff', n: 'Необычный' },
  rare:     { c: '#8b5cf6', n: 'Редкий' },
  epic:     { c: '#d946ef', n: 'Эпический' },
  legend:   { c: '#ef4444', n: 'Легендарный' },
  knife:    { c: '#fbbf24', n: 'Нож' }
};
const rarOf = (p, s) => s === 'knife' ? 'knife' : p < 10 ? 'common' : p < 40 ? 'uncommon' : p < 150 ? 'rare' : p < 500 ? 'epic' : 'legend';

const CASE_RETURN_RATE = 0.8;
const CASE_SPECIAL_CHANCE = 0.0026;
const CASE_STICKER_CHANCE = 0.05;

function weightsForAverage(items, target) {
  if (!items.length) {
    throw new RangeError('Нельзя сбалансировать пустой список предметов');
  }

  const maxWeight = Math.max(0.1, 1 / items.length);
  const extremeAverage = descending => {
    let remaining = 1;
    let total = 0;
    for (const item of items.slice().sort((a, b) =>
      descending ? b.price - a.price : a.price - b.price
    )) {
      const weight = Math.min(maxWeight, remaining);
      total += item.price * weight;
      remaining -= weight;
      if (remaining <= 1e-12) break;
    }
    return total;
  };
  const minAverage = extremeAverage(false);
  const maxAverage = extremeAverage(true);
  if (target < minAverage || target > maxAverage) {
    throw new RangeError(
      `Целевая выплата ${target.toFixed(2)} вне сбалансированного диапазона ` +
      `${minAverage.toFixed(2)}–${maxAverage.toFixed(2)}`
    );
  }

  const weightsAt = exponent => {
    const logs = items.map(i => -exponent * Math.log(i.price));
    const maxLog = Math.max(...logs);
    const raw = logs.map(x => Math.exp(Math.max(-700, x - maxLog)));
    let low = 0;
    let high = 1;
    while (raw.reduce((sum, weight) => sum + Math.min(maxWeight, high * weight), 0) < 1) {
      high *= 2;
    }
    for (let i = 0; i < 80; i++) {
      const mid = (low + high) / 2;
      const total = raw.reduce((sum, weight) => sum + Math.min(maxWeight, mid * weight), 0);
      if (total < 1) low = mid;
      else high = mid;
    }
    return raw.map(weight => Math.min(maxWeight, high * weight));
  };
  const averageAt = exponent => {
    const weights = weightsAt(exponent);
    const total = weights.reduce((sum, w) => sum + w, 0);
    return weights.reduce((sum, w, i) => sum + items[i].price * w, 0) / total;
  };

  let low = -20, high = 20;
  for (let i = 0; i < 80; i++) {
    const mid = (low + high) / 2;
    if (averageAt(mid) > target) low = mid;
    else high = mid;
  }

  const weights = weightsAt((low + high) / 2);
  const total = weights.reduce((sum, w) => sum + w, 0);
  return weights.map(w => w / total);
}

function caseDrops(casePrice, items, options = {}) {
  const special = items.filter(i => i.shape === 'knife' || i.shape === 'gloves');
  const stickers = items.filter(i => i.shape === 'sticker');
  const standard = items.filter(i => i.shape !== 'knife' && i.shape !== 'gloves' && i.shape !== 'sticker');
  const specialChance = special.length ? (options.specialChance ?? CASE_SPECIAL_CHANCE) : 0;
  const stickerChance = stickers.length ? (options.stickerChance ?? CASE_STICKER_CHANCE) : 0;
  if (specialChance < 0 || stickerChance < 0 || specialChance + stickerChance >= 1) {
    throw new RangeError('Некорректные шансы специальных предметов кейса');
  }
  const specialRaw = special.map(i => 1 / Math.sqrt(i.price));
  const specialTotal = specialRaw.reduce((sum, w) => sum + w, 0);
  const specialAverage = special.length
    ? special.reduce((sum, i, idx) => sum + i.price * specialRaw[idx], 0) / specialTotal
    : 0;
  const stickerRaw = stickers.map(i => 1 / Math.sqrt(i.price));
  const stickerTotal = stickerRaw.reduce((sum, w) => sum + w, 0);
  const stickerAverage = stickers.length
    ? stickers.reduce((sum, i, idx) => sum + i.price * stickerRaw[idx], 0) / stickerTotal
    : 0;
  const standardChance = 1 - specialChance - stickerChance;
  const standardTarget = (
    casePrice * CASE_RETURN_RATE
    - specialChance * specialAverage
    - stickerChance * stickerAverage
  ) / standardChance;
  const standardWeights = weightsForAverage(standard, standardTarget);

  return [
    ...standard.map((item, i) => ({ ...item, w: standardWeights[i] * standardChance })),
    ...special.map((item, i) => ({ ...item, w: specialRaw[i] / specialTotal * specialChance })),
    ...stickers.map((item, i) => ({ ...item, w: stickerRaw[i] / stickerTotal * stickerChance }))
  ];
}

// Базовый шанс зелёной зоны (1.5%) и спад на каждом шаге стрика
function greenChanceForStep(step) {
  const base = 1.5;
  return Math.max(0.15, base / Math.pow(1.65, Math.max(0, step)));
}

const BASE_CATALOG = [
  ['P250 | Sand Dune', 3, 'pistol'],
  ['USP-S | Torque', 4, 'pistol'],
  ['MP9 | Bioleak', 5, 'rifle'],
  ['Five-SeveN | Scumbria', 6, 'pistol'],
  ['Nova | Koi', 8, 'rifle'],
  ['Tec-9 | Isaac', 10, 'pistol'],
  ['MP9 | Goo', 12, 'rifle'],
  ['Galil AR | Stone Cold', 14, 'rifle'],
  ['MAC-10 | Neon Rider', 16, 'rifle'],
  ['FAMAS | Mecha Industries', 18, 'rifle'],
  ['Glock-18 | Vogue', 20, 'pistol'],
  ['UMP-45 | Primal Saber', 24, 'rifle'],
  ['P90 | Asiimov', 30, 'rifle'],
  ['MP7 | Bloodsport', 34, 'rifle'],
  ['USP-S | Neo-Noir', 38, 'pistol'],
  ['AK-47 | Redline', 45, 'rifle'],
  ['M4A1-S | Decimator', 52, 'rifle'],
  ['Desert Eagle | Kumicho Dragon', 60, 'pistol'],
  ['SG 553 | Integrale', 70, 'rifle'],
  ['AUG | Akihabara Accept', 78, 'rifle'],
  ['M4A4 | Desolate Space', 85, 'rifle'],
  ['M4A1-S | Nightmare', 90, 'rifle'],
  ['AWP | Atheris', 105, 'rifle'],
  ['SSG 08 | Dragonfire', 120, 'rifle'],
  ['AK-47 | Frontside Misty', 140, 'rifle'],
  ['Desert Eagle | Printstream', 165, 'pistol'],
  ['AK-47 | Neon Revolution', 190, 'rifle'],
  ['M4A4 | Emperor', 215, 'rifle'],
  ['AWP | Wildfire', 240, 'rifle'],
  ['USP-S | Kill Confirmed', 270, 'pistol'],
  ['AWP | Asiimov', 300, 'rifle'],
  ['AK-47 | Bloodsport', 320, 'rifle'],
  ['M4A1-S | Printstream', 350, 'rifle'],
  ['★ Navaja Knife | Ultraviolet', 380, 'knife'],
  ['AWP | Neo-Noir', 420, 'rifle'],
  ['AK-47 | Vulcan', 470, 'rifle'],
  ['★ Falchion Knife | Ultraviolet', 620, 'knife'],
  ['AWP | Containment Breach', 700, 'rifle'],
  ['Sport Gloves | Vice', 700, 'gloves'],
  ['Bayonet | Autotronic', 800, 'knife'],
  ['Gut Knife | Gamma Doppler', 950, 'knife'],
  ['Huntsman Knife | Crimson Web', 1020, 'knife'],
  ['Kukri Knife | Fade', 1100, 'knife'],
  ['Shadow Daggers | Fade', 1280, 'knife'],
  ['Bowie Knife | Doppler', 1500, 'knife'],
  ['Ursus Knife | Doppler', 1750, 'knife'],
  ['Specialist Gloves | Crimson Kimono', 2400, 'gloves'],
  ['Talon Knife | Tiger Tooth', 3600, 'knife'],
  ['Karambit | Doppler', 5400, 'knife'],
  ['M4A4 | Howl', 28000, 'rifle'],
  ['AWP | Dragon Lore', 52000, 'rifle'],
  ['Butterfly Knife | Fade', 58000, 'knife'],
  ['Karambit | Case Hardened', 6000000, 'knife']
].map(([name, price, shape]) => ({ name, price, shape, r: rarOf(price, shape) }));

const EXTRA_CATALOG = [
  ["AK-47 | Asiimov", 240, "rifle"],
  ["AK-47 | Aquamarine Revenge", 180, "rifle"],
  ["AK-47 | Elite Build", 18, "rifle"],
  ["AK-47 | Fire Serpent", 700, "rifle"],
  ["AK-47 | Fuel Injector", 220, "rifle"],
  ["AK-47 | Gold Arabesque", 850, "rifle"],
  ["AK-47 | Head Shot", 80, "rifle"],
  ["AK-47 | Ice Coaled", 35, "rifle"],
  ["AK-47 | Jaguar", 150, "rifle"],
  ["AK-47 | Legion of Anubis", 95, "rifle"],
  ["AK-47 | Nightwish", 260, "rifle"],
  ["AK-47 | Orbit Mk01", 24, "rifle"],
  ["AK-47 | Panthera onca", 420, "rifle"],
  ["AK-47 | Point Disarray", 90, "rifle"],
  ["AK-47 | Slate", 16, "rifle"],
  ["AK-47 | The Empress", 280, "rifle"],
  ["AK-47 | Wild Lotus", 1200, "rifle"],
  ["M4A4 | Asiimov", 480, "rifle"],
  ["M4A4 | Bullet Rain", 110, "rifle"],
  ["M4A4 | Buzz Kill", 260, "rifle"],
  ["M4A4 | Dragon King", 95, "rifle"],
  ["M4A4 | Eye of Horus", 900, "rifle"],
  ["M4A4 | In Living Color", 280, "rifle"],
  ["M4A4 | Neo-Noir", 240, "rifle"],
  ["M4A4 | Poseidon", 700, "rifle"],
  ["M4A4 | Temukau", 220, "rifle"],
  ["M4A4 | Royal Paladin", 240, "rifle"],
  ["M4A1-S | Atomic Alloy", 180, "rifle"],
  ["M4A1-S | Chantico's Fire", 260, "rifle"],
  ["M4A1-S | Cyrex", 70, "rifle"],
  ["M4A1-S | Golden Coil", 250, "rifle"],
  ["M4A1-S | Hyper Beast", 240, "rifle"],
  ["M4A1-S | Player Two", 280, "rifle"],
  ["M4A1-S | Blue Phosphor", 900, "rifle"],
  ["M4A1-S | Welcome to the Jungle", 1100, "rifle"],
  ["AWP | Fever Dream", 55, "rifle"],
  ["AWP | Gungnir", 1800, "rifle"],
  ["AWP | Medusa", 1500, "rifle"],
  ["AWP | Oni Taiji", 500, "rifle"],
  ["AWP | Lightning Strike", 1200, "rifle"],
  ["AWP | Mortis", 45, "rifle"],
  ["AWP | The Prince", 1400, "rifle"],
  ["AUG | Chameleon", 85, "rifle"],
  ["AUG | Momentum", 80, "rifle"],
  ["AUG | Syd Mead", 50, "rifle"],
  ["SG 553 | Cyrex", 65, "rifle"],
  ["SG 553 | Dragon Tech", 35, "rifle"],
  ["FAMAS | Commemoration", 240, "rifle"],
  ["FAMAS | Roll Cage", 280, "rifle"],
  ["Galil AR | Chatterbox", 260, "rifle"],
  ["Galil AR | Eco", 75, "rifle"],
  ["Galil AR | Sugar Rush", 140, "rifle"],
  ["Galil AR | Cerberus", 65, "rifle"],
  ["SSG 08 | Blood in the Water", 260, "rifle"],
  ["SSG 08 | Turbo Peek", 130, "rifle"],
  ["SCAR-20 | Cyrex", 100, "rifle"],
  ["SCAR-20 | Bloodsport", 120, "rifle"],
  ["G3SG1 | Flux", 65, "rifle"],
  ["Negev | Mjölnir", 850, "rifle"],
  ["MAC-10 | Stalker", 220, "rifle"],
  ["MAC-10 | Disco Tech", 45, "rifle"],
  ["MAC-10 | Fade", 400, "rifle"],
  ["MAC-10 | Heat", 55, "rifle"],
  ["MAC-10 | Propaganda", 80, "rifle"],
  ["MP9 | Starlight Protector", 110, "rifle"],
  ["MP9 | Airlock", 220, "rifle"],
  ["MP9 | Hydra", 130, "rifle"],
  ["MP9 | Mount Fuji", 80, "rifle"],
  ["MP7 | Nemesis", 120, "rifle"],
  ["MP7 | Abyssal Apparition", 50, "rifle"],
  ["P90 | Death by Kitty", 200, "rifle"],
  ["P90 | Emerald Dragon", 450, "rifle"],
  ["P90 | Trigon", 100, "rifle"],
  ["PP-Bizon | Judgement of Anubis", 150, "rifle"],
  ["Glock-18 | Fade", 1600, "pistol"],
  ["Glock-18 | Water Elemental", 85, "pistol"],
  ["Glock-18 | Bullet Queen", 160, "pistol"],
  ["Glock-18 | Twilight Galaxy", 1100, "pistol"],
  ["Glock-18 | Franklin", 40, "pistol"],
  ["Glock-18 | Gamma Doppler", 1500, "pistol"],
  ["USP-S | Cortex", 100, "pistol"],
  ["USP-S | Orion", 500, "pistol"],
  ["USP-S | Printstream", 500, "pistol"],
  ["USP-S | The Traitor", 230, "pistol"],
  ["USP-S | Ticket to Hell", 50, "pistol"],
  ["Desert Eagle | Blaze", 1100, "pistol"],
  ["Desert Eagle | Code Red", 300, "pistol"],
  ["Desert Eagle | Mecha Industries", 140, "pistol"],
  ["Desert Eagle | Ocean Drive", 240, "pistol"],
  ["P250 | Asiimov", 100, "pistol"],
  ["P250 | See Ya Later", 130, "pistol"],
  ["P250 | Mehndi", 95, "pistol"],
  ["P250 | Muertos", 35, "pistol"],
  ["Five-SeveN | Monkey Business", 55, "pistol"],
  ["Five-SeveN | Hyper Beast", 160, "pistol"],
  ["Five-SeveN | Angry Mob", 70, "pistol"],
  ["Five-SeveN | Fowl Play", 40, "pistol"],
  ["Tec-9 | Fuel Injector", 95, "pistol"],
  ["Tec-9 | Avalanche", 40, "pistol"],
  ["CZ75-Auto | Victoria", 300, "pistol"],
  ["CZ75-Auto | Xiangliu", 90, "pistol"],
  ["CZ75-Auto | Tigris", 35, "pistol"],
  ["Dual Berettas | Cobra Strike", 65, "pistol"],
  ["R8 Revolver | Fade", 220, "pistol"],
  ["R8 Revolver | Llama Cannon", 95, "pistol"],
  ["★ Karambit | Fade", 1800, "knife"],
  ["★ Karambit | Autotronic", 1000, "knife"],
  ["★ Karambit | Lore", 1400, "knife"],
  ["★ Karambit | Marble Fade", 1500, "knife"],
  ["★ Butterfly Knife | Doppler", 3000, "knife"],
  ["★ Butterfly Knife | Tiger Tooth", 2000, "knife"],
  ["★ Butterfly Knife | Slaughter", 1800, "knife"],
  ["★ Butterfly Knife | Marble Fade", 2300, "knife"],
  ["★ M9 Bayonet | Doppler", 2400, "knife"],
  ["★ M9 Bayonet | Fade", 2200, "knife"],
  ["★ M9 Bayonet | Tiger Tooth", 1900, "knife"],
  ["★ M9 Bayonet | Lore", 2500, "knife"],
  ["★ M9 Bayonet | Crimson Web", 1300, "knife"],
  ["★ Bayonet | Doppler", 1800, "knife"],
  ["★ Bayonet | Fade", 1700, "knife"],
  ["★ Bayonet | Tiger Tooth", 1300, "knife"],
  ["★ Talon Knife | Fade", 1500, "knife"],
  ["★ Talon Knife | Doppler", 1800, "knife"],
  ["★ Stiletto Knife | Doppler", 1100, "knife"],
  ["★ Stiletto Knife | Fade", 900, "knife"],
  ["★ Stiletto Knife | Tiger Tooth", 1100, "knife"],
  ["★ Skeleton Knife | Fade", 1500, "knife"],
  ["★ Skeleton Knife | Slaughter", 1200, "knife"],
  ["★ Skeleton Knife | Case Hardened", 1000, "knife"],
  ["★ Nomad Knife | Fade", 900, "knife"],
  ["★ Ursus Knife | Tiger Tooth", 900, "knife"],
  ["★ Ursus Knife | Fade", 800, "knife"],
  ["★ Navaja Knife | Doppler", 500, "knife"],
  ["★ Huntsman Knife | Doppler", 1000, "knife"],
  ["★ Huntsman Knife | Fade", 800, "knife"],
  ["★ Gut Knife | Doppler", 550, "knife"],
  ["★ Shadow Daggers | Doppler", 500, "knife"],
  ["★ Bowie Knife | Marble Fade", 900, "knife"],
  ["★ Driver Gloves | King Snake", 1100, "gloves"],
  ["★ Driver Gloves | Crimson Weave", 800, "gloves"],
  ["★ Driver Gloves | Imperial Plaid", 1000, "gloves"],
  ["★ Sport Gloves | Pandora's Box", 3500, "gloves"],
  ["★ Sport Gloves | Omega", 1800, "gloves"],
  ["★ Specialist Gloves | Fade", 1300, "gloves"],
  ["★ Specialist Gloves | Emerald Web", 800, "gloves"],
  ["★ Moto Gloves | Spearmint", 1400, "gloves"],
  ["★ Moto Gloves | Turtle", 600, "gloves"],
  ["★ Hand Wraps | Cobalt Skulls", 900, "gloves"]
].map(([name, price, shape]) => ({ name, price, shape, r: rarOf(price, shape) }));

const ULTRAVIOLET_SKIN_DEFS = [
  ['★ Bowie Knife | Ultraviolet', 700, 'knife'],
  ['★ Butterfly Knife | Ultraviolet', 3600, 'knife'],
  ['★ Flip Knife | Ultraviolet', 800, 'knife'],
  ['★ Gut Knife | Ultraviolet', 400, 'knife'],
  ['★ Huntsman Knife | Ultraviolet', 900, 'knife'],
  ['★ Karambit | Ultraviolet', 3500, 'knife'],
  ['★ M9 Bayonet | Ultraviolet', 2400, 'knife'],
  ['★ Nomad Knife | Ultraviolet', 1200, 'knife'],
  ['★ Paracord Knife | Ultraviolet', 600, 'knife'],
  ['★ Shadow Daggers | Ultraviolet', 350, 'knife'],
  ['★ Skeleton Knife | Ultraviolet', 1800, 'knife'],
  ['★ Stiletto Knife | Ultraviolet', 1000, 'knife'],
  ['★ Survival Knife | Ultraviolet', 550, 'knife'],
  ['★ Talon Knife | Ultraviolet', 2100, 'knife'],
  ['★ Ursus Knife | Ultraviolet', 750, 'knife'],
  ['MAC-10 | Ultraviolet', 20, 'rifle'],
  ['SG 553 | Ultraviolet', 30, 'rifle']
].map(([name, price, shape]) => ({ name, price, shape, r: rarOf(price, shape) }));

const KNIFE_CASE_SKIN_DEFS = [
  ['★ Survival Knife | Slaughter', 1100, 'knife'],
  ['★ Shadow Daggers | Doppler Phase 3', 650, 'knife'],
  ['★ Paracord Knife | Marble Fade', 1300, 'knife'],
  ['★ Shadow Daggers | Gamma Doppler Phase 3', 1200, 'knife'],
  ['★ Survival Knife | Case Hardened', 900, 'knife'],
  ['★ Paracord Knife | Tiger Tooth', 1200, 'knife'],
  ['★ Navaja Knife | Case Hardened', 550, 'knife']
].map(([name, price, shape]) => ({ name, price, shape, r: rarOf(price, shape) }));

BASE_CATALOG.push(
  ...EXTRA_CATALOG,
  ...ULTRAVIOLET_SKIN_DEFS,
  ...KNIFE_CASE_SKIN_DEFS,
  ...API_EXTRA_CATALOG.map(([name, price, shape]) => ({ name, price, shape, r: rarOf(price, shape) }))
);

const skinKey = name => String(name).toLowerCase().replace(/^★\s*/, '').replace(/\s+/g, ' ').trim();
const API_SKIN_META_BY_KEY = new Map(
  [...API_SKIN_META].map(([apiName, meta]) => [skinKey(apiName), { ...meta, apiName }])
);
const emperorMeta = API_SKIN_META_BY_KEY.get(skinKey('M4A4 | The Emperor'));
if (emperorMeta) API_SKIN_META_BY_KEY.set(skinKey('M4A4 | Emperor'), emperorMeta);
const dragonKingMeta = API_SKIN_META_BY_KEY.get(skinKey('M4A4 | 龍王 (Dragon King)'));
if (dragonKingMeta) API_SKIN_META_BY_KEY.set(skinKey('M4A4 | Dragon King'), dragonKingMeta);

const wearPriceMultiplier = {
  'Factory New': 1.5,
  'Minimal Wear': 1.15,
  'Field-Tested': 0.85,
  'Well-Worn': 0.65,
  'Battle-Scarred': 0.5
};
const skinVariants = base => {
  const meta = API_SKIN_META_BY_KEY.get(skinKey(base.name));
  const wears = meta && meta.wears.length ? meta.wears : [null];
  const stattrakOptions = meta && meta.stattrak ? [false, true] : [false];
  return wears.flatMap(wear => stattrakOptions.map(stattrak => {
    const multiplier = (wear ? wearPriceMultiplier[wear] : 1) * (stattrak ? 1.65 : 1);
    const price = Math.round(base.price * multiplier * 100) / 100;
    const stattrakName = stattrak
      ? base.shape === 'knife' || base.name.startsWith('★ ')
        ? `★ StatTrak™ ${base.name.replace(/^★\s*/, '')}`
        : `StatTrak™ ${base.name}`
      : base.name;
    return {
      ...base,
      name: `${stattrakName}${wear ? ` (${wear})` : ''}`,
      baseName: base.name,
      basePrice: base.price,
      price,
      wear,
      stattrak,
      imageName: meta ? meta.imageName || meta.apiName : base.name,
      minFloat: meta ? meta.minFloat : undefined,
      maxFloat: meta ? meta.maxFloat : undefined,
      r: rarOf(price, base.shape)
    };
  }));
};

const BASE_SKIN_COUNT = BASE_CATALOG.length;
const CATALOG = [
  ...BASE_CATALOG.flatMap(skinVariants),
  ...STICKER_CATALOG.map(item => ({
    ...item,
    baseName: item.name,
    shape: 'sticker',
    stattrak: false,
    wear: null,
    r: rarOf(item.price, 'sticker')
  }))
];
const VARIANTS_BY_BASE = new Map();
for (const item of CATALOG) {
  if (item.shape === 'sticker') continue;
  const variants = VARIANTS_BY_BASE.get(item.baseName) || [];
  variants.push(item);
  VARIANTS_BY_BASE.set(item.baseName, variants);
}
const ULTRAVIOLET_BASE_NAMES = new Set(
  BASE_CATALOG
    .filter(item => item.name.endsWith(' | Ultraviolet'))
    .map(item => skinKey(item.name))
);

const NEW_YEAR_CASE_DEFS = [
  { id: 'xmas', name: 'Xmas', price: 39, tint: '#e64a4a', themes: ['red', 'green', 'christmas', 'holiday', 'candy', 'fire', 'redline', 'scarlet', 'ruby', 'howling'] },
  { id: 'frozen', name: 'Frozen', price: 99, tint: '#60a5fa', themes: ['blue', 'ice', 'frost', 'snow', 'winter', 'arctic', 'glacier', 'cobalt', 'ocean', 'crystal'] },
  { id: 'gingy', name: 'Gingy', price: 299, tint: '#d97706', themes: ['orange', 'amber', 'copper', 'brown', 'ginger', 'fire', 'magma', 'rust', 'sand', 'honey'] },
  { id: 'grinch', name: 'Grinch', price: 699, tint: '#65a30d', themes: ['green', 'emerald', 'lime', 'forest', 'jungle', 'toxic', 'monster', 'hydra', 'moss', 'nature'] },
  { id: 'santa', name: 'Santa', price: 699, tint: '#dc2626', buttonText: '#ffffff', themes: ['red', 'crimson', 'scarlet', 'gold', 'ruby', 'fire', 'candy', 'santa', 'slaughter', 'blood'] },
  { id: 'lights', name: 'Christmas lights', price: 1499, tint: '#22c55e', themes: ['neon', 'light', 'prism', 'disco', 'spectrum', 'fade', 'bright', 'starlight', 'vaporwave', 'cyrex'] },
  { id: 'snowflake', name: 'Snowflake', price: 1799, tint: '#38bdf8', themes: ['ice', 'snow', 'blue', 'frost', 'winter', 'arctic', 'crystal', 'glacier', 'cobalt', 'sapphire', 'poseidon', 'phosphor', 'medusa', 'steel', 'gamma', 'water', 'aquamarine', 'azure', 'prism'] },
  { id: 'gift', name: 'Gift', price: 2499, tint: '#eab308', themes: ['gold', 'golden', 'crown', 'treasure', 'gift', 'royal', 'imperial', 'arabesque', 'ornament', 'ribbon'] },
  { id: 'caviar', name: 'Caviar', price: 29999, tint: '#b8a25a', themes: ['black', 'dark', 'noir', 'gold', 'obsidian', 'midnight', 'charcoal', 'dragon', 'howl', 'onyx'] },
  { id: 'champagne', name: 'Champagne', price: 54999, tint: '#fbbf24', themes: ['gold', 'golden', 'champagne', 'pearl', 'white', 'ivory', 'luxe', 'royal', 'dragon', 'howl'] }
];
const ULTRAVIOLET_CASE_DEF = {
  id: 'ultraviolet',
  name: 'Ultraviolet',
  price: 79,
  tint: '#a855f7',
  buttonText: '#ffffff',
  specialChance: 0.026
};
const KNIFE_CASE_DEF = {
  id: 'knife',
  name: 'Ножевой',
  price: 39,
  tint: '#d39b55',
  buttonText: '#17120c'
};

const themeScore = (name, themes) => {
  const tokens = name.toLocaleLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  return themes.reduce((score, theme) => score + (
    tokens.some(token => token === theme || token.startsWith(theme)) ? 1 : 0
  ), 0);
};
const isSpecialItem = item => item.shape === 'knife' || item.shape === 'gloves';
const isStandardItem = item => !isSpecialItem(item) && item.shape !== 'sticker';

function winterCaseItems(def) {
  const minPrice = Math.max(1, def.price * 0.05);
  const maxPrice = def.price * 10;
  const stickerMin = Math.max(5, def.price * 0.1);
  const stickerMax = def.price * 2;
  const stickers = CATALOG.filter(item =>
    item.shape === 'sticker' && item.price >= stickerMin && item.price <= stickerMax
  );
  const specialCandidates = CATALOG.filter(item =>
    isSpecialItem(item) && item.price >= minPrice && item.price <= maxPrice
  );
  const specialFamilies = [...new Set(specialCandidates.map(item => item.baseName))]
    .map(baseName => ({
      baseName,
      score: themeScore(baseName, def.themes),
      price: BASE_CATALOG.find(item => item.name === baseName).price
    }))
    .sort((a, b) => b.score - a.score || Math.abs(Math.log(a.price / def.price)) - Math.abs(Math.log(b.price / def.price)))
    .slice(0, 8);
  const specialNames = new Set(specialFamilies.map(item => item.baseName));
  const specials = specialCandidates.filter(item => specialNames.has(item.baseName));

  const standardCandidates = CATALOG.filter(isStandardItem);
  const themedFamilies = BASE_CATALOG
    .filter(item => isStandardItem(item))
    .map(item => ({
      name: item.name,
      price: item.price,
      score: themeScore(item.name, def.themes)
    }))
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score || Math.abs(Math.log(a.price / def.price)) - Math.abs(Math.log(b.price / def.price)))
    .slice(0, 24);
  const themedNames = new Set(themedFamilies.map(item => item.name));
  const themedStandards = standardCandidates.filter(item =>
    themedNames.has(item.baseName) && item.price >= minPrice && item.price <= maxPrice
  );

  const specialRaw = specials.map(item => 1 / Math.sqrt(item.price));
  const specialTotal = specialRaw.reduce((sum, weight) => sum + weight, 0);
  const specialAverage = specials.reduce((sum, item, index) => sum + item.price * specialRaw[index], 0) / specialTotal;
  const stickerRaw = stickers.map(item => 1 / Math.sqrt(item.price));
  const stickerTotal = stickerRaw.reduce((sum, weight) => sum + weight, 0);
  const stickerAverage = stickers.reduce((sum, item, index) => sum + item.price * stickerRaw[index], 0) / stickerTotal;
  const standardChance = 1 - CASE_SPECIAL_CHANCE - CASE_STICKER_CHANCE;
  const standardTarget = (
    def.price * CASE_RETURN_RATE
    - CASE_SPECIAL_CHANCE * specialAverage
    - CASE_STICKER_CHANCE * stickerAverage
  ) / standardChance;

  const lowerAnchorFrom = items => items.reduce((best, item) =>
    item.price <= standardTarget * 0.8 && (!best || item.price > best.price) ? item : best, null
  ) || items.reduce((best, item) =>
    item.price < standardTarget && (!best || item.price > best.price) ? item : best, null
  );
  const upperAnchorFrom = items => items.reduce((best, item) =>
    item.price >= standardTarget * 1.2 && (!best || item.price < best.price) ? item : best, null
  ) || items.reduce((best, item) =>
    item.price > standardTarget && (!best || item.price < best.price) ? item : best, null
  );
  const lowerAnchor = lowerAnchorFrom(themedStandards) || lowerAnchorFrom(standardCandidates);
  const upperAnchor = upperAnchorFrom(themedStandards) || upperAnchorFrom(standardCandidates);
  if (!specials.length || !stickers.length || !lowerAnchor || !upperAnchor) {
    throw new RangeError(`Не удалось сбалансировать новогодний кейс "${def.name}"`);
  }

  return [...new Map([
    ...themedStandards,
    lowerAnchor,
    upperAnchor,
    ...specials,
    ...stickers
  ].map(item => [item.name, item])).values()];
}

function ultravioletCaseItems() {
  const items = CATALOG.filter(item => ULTRAVIOLET_BASE_NAMES.has(skinKey(item.baseName)));
  const familyCount = new Set(items.map(item => skinKey(item.baseName))).size;
  if (familyCount !== 20) {
    throw new RangeError(`Коллекция Ultraviolet должна содержать 20 семейств, найдено ${familyCount}`);
  }
  return items;
}

const KNIFE_CASE_RARE_DROPS = [
  { baseName: '★ Gut Knife | Fade', stattrak: false, wear: 'Factory New', w: 0.000001 },
  { baseName: '★ Survival Knife | Slaughter', stattrak: false, wear: 'Field-Tested', w: 0.000002 },
  { baseName: '★ Shadow Daggers | Doppler Phase 3', stattrak: false, wear: 'Factory New', w: 0.000001 },
  { baseName: '★ Ursus Knife | Tiger Tooth', stattrak: false, wear: 'Factory New', w: 0.000001 },
  { baseName: '★ Paracord Knife | Marble Fade', stattrak: false, wear: 'Factory New', w: 0.000001 },
  { baseName: '★ Shadow Daggers | Gamma Doppler Phase 3', stattrak: true, wear: 'Factory New', w: 0.000001 },
  { baseName: '★ Survival Knife | Case Hardened', stattrak: true, wear: 'Factory New', w: 0.000001 },
  { baseName: '★ Paracord Knife | Tiger Tooth', stattrak: true, wear: 'Factory New', w: 0.000001 },
  { baseName: '★ Navaja Knife | Case Hardened', stattrak: true, wear: 'Factory New', w: 0.000001 }
];

function knifeCaseItems() {
  const rareDrops = KNIFE_CASE_RARE_DROPS.map(drop => {
    const item = CATALOG.find(candidate =>
      candidate.shape === 'knife' &&
      candidate.baseName === drop.baseName &&
      candidate.stattrak === drop.stattrak &&
      candidate.wear === drop.wear
    );
    if (!item) {
      throw new RangeError(`Не найден предмет для кейса "${KNIFE_CASE_DEF.name}": ${drop.baseName}`);
    }
    return { ...item, w: drop.w };
  });
  const sticker = {
    name: 'Sticker | stavn',
    baseName: 'Sticker | stavn',
    image: 'assets/cases/knife-stavn.svg',
    price: 36.74,
    shape: 'sticker',
    stattrak: false,
    wear: null,
    r: 'epic',
    w: 0.99999
  };
  const items = [...rareDrops, sticker];
  const totalChance = items.reduce((sum, item) => sum + item.w, 0);
  if (Math.abs(totalChance - 1) > 1e-12) {
    throw new RangeError(`Некорректная сумма шансов кейса "${KNIFE_CASE_DEF.name}"`);
  }
  return items;
}

const BASE_CASES = [
  ...NEW_YEAR_CASE_DEFS.map(def => ({
    ...def,
    season: 'winter',
    exclusive: true,
    items: caseDrops(def.price, winterCaseItems(def))
  })),
  {
    ...ULTRAVIOLET_CASE_DEF,
    season: 'ultraviolet',
    exclusive: false,
    themes: ['ultraviolet', 'violet', 'purple'],
    items: caseDrops(
      ULTRAVIOLET_CASE_DEF.price,
      ultravioletCaseItems(),
      { specialChance: ULTRAVIOLET_CASE_DEF.specialChance, stickerChance: 0 }
    )
  },
  {
    ...KNIFE_CASE_DEF,
    season: 'knife',
    exclusive: false,
    items: knifeCaseItems()
  }
];
