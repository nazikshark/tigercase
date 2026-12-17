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

// Минимальная наценка цены кейса над самым дешёвым предметом (в %)
const MIN_CASE_MARKUP_PCT = 30;

// Автоматический расчёт весов:
// если цена кейса низкая — дешёвые предметы имеют высокий вес, дорогие — низкий;
// если цена кейса высокая — вес дорогих предметов заметно выше, а дешёвых ниже.
function autoWeights(casePrice, items) {
  const cp = Math.max(0.1, +casePrice || 1);
  return items.map(i => {
    const price = Math.max(0.01, +i.price || 1);
    const ratio = price / cp;

    if (price >= 1000000 && ratio > 5000) {
      return { ...i, w: 0.001 };
    }

    if (ratio > 1) {
      const w = 36 / Math.pow(ratio, 1.5);
      return { ...i, w: Math.max(0.001, w) };
    } else {
      const w = (120 / Math.pow(cp, 0.55)) * Math.pow(1 / Math.max(0.05, ratio), 0.35);
      return { ...i, w: Math.max(0.05, w) };
    }
  });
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

const byName = n => CATALOG.find(i => i.name === n);
const mkCase = (id, name, price, list, tint) => ({
  id, name, price, tint,
  items: list.map(([n, w]) => ({ ...byName(n), w }))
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
