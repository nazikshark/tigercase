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

function weightsForAverage(items, target) {
  const min = Math.min(...items.map(i => i.price));
  const max = Math.max(...items.map(i => i.price));
  if (!items.length || target <= min || target >= max) {
    throw new RangeError('Целевая выплата должна быть между ценами предметов');
  }

  const weightsAt = exponent => {
    const logs = items.map(i => -exponent * Math.log(i.price));
    const maxLog = Math.max(...logs);
    return logs.map(x => Math.exp(Math.max(-700, x - maxLog)));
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

function caseDrops(casePrice, items) {
  const special = items.filter(i => i.shape === 'knife' || i.shape === 'gloves');
  const standard = items.filter(i => i.shape !== 'knife' && i.shape !== 'gloves');
  const specialRaw = special.map(i => 1 / Math.sqrt(i.price));
  const specialTotal = specialRaw.reduce((sum, w) => sum + w, 0);
  const specialAverage = special.reduce((sum, i, idx) => sum + i.price * specialRaw[idx], 0) / specialTotal;
  const standardTarget = (casePrice * CASE_RETURN_RATE - CASE_SPECIAL_CHANCE * specialAverage) / (1 - CASE_SPECIAL_CHANCE);
  const standardWeights = weightsForAverage(standard, standardTarget);

  return [
    ...standard.map((item, i) => ({ ...item, w: standardWeights[i] * (1 - CASE_SPECIAL_CHANCE) })),
    ...special.map((item, i) => ({ ...item, w: specialRaw[i] / specialTotal * CASE_SPECIAL_CHANCE }))
  ];
}

// Базовый шанс зелёной зоны (1.5%) и спад на каждом шаге стрика
function greenChanceForStep(step) {
  const base = 1.5;
  return Math.max(0.15, base / Math.pow(1.65, Math.max(0, step)));
}

const CATALOG = [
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
  ['Navaja Knife | Ultraviolet', 380, 'knife'],
  ['AWP | Neo-Noir', 420, 'rifle'],
  ['AK-47 | Vulcan', 470, 'rifle'],
  ['Falchion Knife | Ultraviolet', 620, 'knife'],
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
CATALOG.push(...EXTRA_CATALOG);

const byName = n => CATALOG.find(i => i.name === n);
const mkCase = (id, name, price, list, tint) => ({
  id, name, price, tint,
  items: list.map(([n, w]) => {
    const item = byName(n);
    if (!item) throw new Error(`Unknown skin "${n}" in case "${name}"`);
    return { ...item, w };
  })
});

const BASE_CASES = [
  mkCase('kilowatt', 'Kilowatt Case', 25, [
    ['P250 | Sand Dune', 30], ['USP-S | Torque', 24], ['MP9 | Bioleak', 19],
    ['Five-SeveN | Scumbria', 12], ['Nova | Koi', 8], ['AK-47 | Redline', 4.5],
    ['M4A1-S | Nightmare', 2], ['AWP | Wildfire', 0.5]
  ], '#4aa3ff'),
  mkCase('recoil', 'Recoil Case', 60, [
    ['Tec-9 | Isaac', 30], ['MAC-10 | Neon Rider', 24], ['P90 | Asiimov', 18],
    ['MP7 | Bloodsport', 11], ['SG 553 | Integrale', 8], ['AK-47 | Frontside Misty', 5],
    ['AWP | Asiimov', 2.2], ['Bayonet | Autotronic', 0.8]
  ], '#d946ef'),
  mkCase('fracture', 'Fracture Case', 150, [
    ['MP9 | Goo', 26], ['Glock-18 | Vogue', 22], ['USP-S | Neo-Noir', 18],
    ['M4A4 | Desolate Space', 12], ['AK-47 | Neon Revolution', 8], ['AWP | Neo-Noir', 5],
    ['Navaja Knife | Ultraviolet', 3.2], ['Falchion Knife | Ultraviolet', 2],
    ['Gut Knife | Gamma Doppler', 1.2], ['Bowie Knife | Doppler', 0.45], ['Ursus Knife | Doppler', 0.2]
  ], '#7c3aed'),
  mkCase('dreams', 'Dreams & Nightmares Case', 400, [
    ['Desert Eagle | Kumicho Dragon', 34], ['SSG 08 | Dragonfire', 26], ['AK-47 | Bloodsport', 17],
    ['AWP | Containment Breach', 9], ['Sport Gloves | Vice', 6.5], ['Huntsman Knife | Crimson Web', 3.5],
    ['Kukri Knife | Fade', 2.5], ['Talon Knife | Tiger Tooth', 1.499],
    ['Karambit | Case Hardened', 0.001]
  ], '#fbbf24'),
  mkCase('revolution', 'Revolution Case', 95, [
    ['Galil AR | Stone Cold', 28], ['FAMAS | Mecha Industries', 23], ['UMP-45 | Primal Saber', 18],
    ['M4A1-S | Decimator', 13], ['AUG | Akihabara Accept', 8.5], ['AWP | Atheris', 4.5],
    ['M4A4 | Emperor', 2.5], ['USP-S | Kill Confirmed', 0.5]
  ], '#06b6d4'),
  mkCase('riptide', 'Operation Riptide Case', 240, [
    ['Desert Eagle | Printstream', 28], ['AK-47 | Neon Revolution', 23], ['M4A4 | Emperor', 18],
    ['AWP | Wildfire', 13], ['USP-S | Kill Confirmed', 8.5], ['AK-47 | Bloodsport', 5],
    ['M4A1-S | Printstream', 2.8], ['Shadow Daggers | Fade', 1.7]
  ], '#ec4899'),
  mkCase('clutch', 'Clutch Case', 1200, [
    ['M4A1-S | Printstream', 26], ['AWP | Neo-Noir', 22], ['AK-47 | Vulcan', 17],
    ['Sport Gloves | Vice', 12], ['Bayonet | Autotronic', 8.5], ['Gut Knife | Gamma Doppler', 5.5],
    ['Huntsman Knife | Crimson Web', 3.5], ['Kukri Knife | Fade', 2.2],
    ['Shadow Daggers | Fade', 1.8], ['Specialist Gloves | Crimson Kimono', 1.1],
    ['Talon Knife | Tiger Tooth', 0.4]
  ], '#f97316'),
  mkCase('bravo', 'Operation Bravo Case', 8500, [
    ['AK-47 | Vulcan', 26], ['Sport Gloves | Vice', 22], ['Bayonet | Autotronic', 17],
    ['Bowie Knife | Doppler', 12], ['Ursus Knife | Doppler', 8.5],
    ['Specialist Gloves | Crimson Kimono', 6], ['Talon Knife | Tiger Tooth', 4],
    ['Karambit | Doppler', 2.5], ['M4A4 | Howl', 1.2],
    ['AWP | Dragon Lore', 0.5], ['Butterfly Knife | Fade', 0.299],
    ['Karambit | Case Hardened', 0.001]
  ], '#ef4444')
];

const extraSpecials = EXTRA_CATALOG.filter(i => i.shape === 'knife' || i.shape === 'gloves');
BASE_CASES.forEach((c, caseIndex) => {
  const priceBand = EXTRA_CATALOG.filter(i =>
    i.shape !== 'knife' && i.shape !== 'gloves' &&
    i.price >= c.price * 0.5 && i.price <= c.price * 2
  );
  const specialDrops = extraSpecials.filter((_, i) => i % BASE_CASES.length === caseIndex);
  const items = new Map([...c.items, ...priceBand, ...specialDrops].map(i => [i.name, i]));
  c.items = caseDrops(c.price, [...items.values()]);
});
