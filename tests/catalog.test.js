const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const context = vm.createContext({});
vm.runInContext(fs.readFileSync(require.resolve('../js/catalog-data.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(require.resolve('../js/data.js'), 'utf8'), context);
const catalog = JSON.parse(vm.runInContext('JSON.stringify(CATALOG)', context));
const cases = JSON.parse(vm.runInContext('JSON.stringify(BASE_CASES)', context));
const catalogStats = JSON.parse(vm.runInContext(`JSON.stringify({
  baseCount: BASE_SKIN_COUNT,
  uniqueBaseNames: new Set(BASE_CATALOG.map(item => item.name)).size,
  stickers: CATALOG.filter(item => item.shape === 'sticker'),
  allBaseSkinsHaveMetadata: BASE_CATALOG.every(item => API_SKIN_META_BY_KEY.has(skinKey(item.name))),
  variantsAreApiValid: CATALOG.filter(item => item.shape !== 'sticker').every(item => {
    const meta = API_SKIN_META_BY_KEY.get(skinKey(item.baseName));
    return (!item.wear || meta && meta.wears.includes(item.wear)) &&
      (!item.stattrak || meta && meta.stattrak);
  }),
  variantsAreComplete: BASE_CATALOG.every(base => {
    const meta = API_SKIN_META_BY_KEY.get(skinKey(base.name));
    if (!meta) return false;
    const expected = (meta.wears.length || 1) * (meta.stattrak ? 2 : 1);
    return CATALOG.filter(item => item.shape !== 'sticker' && item.baseName === base.name).length === expected;
  })
})`, context));

test('curated catalog has 500 unique base skins and real API variants', () => {
  assert.equal(catalogStats.baseCount, 500);
  assert.equal(catalogStats.uniqueBaseNames, 500);
  assert.equal(new Set(catalog.map(item => item.name)).size, catalog.length);
  assert.ok(catalog.length > 2000);
  assert.ok(catalogStats.allBaseSkinsHaveMetadata);
  assert.ok(catalogStats.variantsAreApiValid);
  assert.ok(catalogStats.variantsAreComplete);
  assert.ok(catalog.some(item => item.stattrak && item.wear));
  assert.ok(catalog.some(item => item.wear && !item.stattrak));
  const statTrakKnives = catalog.filter(item => item.shape === 'knife' && item.stattrak);
  assert.ok(statTrakKnives.length > 0);
  assert.ok(statTrakKnives.every(item => item.name.startsWith('★ StatTrak™ ')));
  assert.equal(catalogStats.stickers.length, 30);
  assert.ok(catalogStats.stickers.every(item => item.image.startsWith('https://')));
});

test('new demo profiles start with 30 coins and saved profiles keep their balance', () => {
  const loadStore = stored => {
    const storeContext = vm.createContext({
      localStorage: { getItem: () => stored, setItem: () => {} },
      document: { getElementById: () => null }
    });
    vm.runInContext(fs.readFileSync(require.resolve('../js/store.js'), 'utf8'), storeContext);
    return JSON.parse(vm.runInContext('JSON.stringify(S)', storeContext));
  };

  assert.equal(loadStore(null).bal, 30);
  assert.equal(loadStore(JSON.stringify({ bal: 825, inv: [], custom: [], newInv: [] })).bal, 825);
});

test('ten themed New Year cases replace the old lineup and stay balanced', () => {
  assert.deepEqual(cases.map(c => c.name), [
    'Xmas', 'Frozen', 'Gingy', 'Grinch', 'Santa',
    'Christmas lights', 'Snowflake', 'Gift', 'Caviar', 'Champagne'
  ]);
  assert.ok(cases.every(c => c.season === 'winter' && c.exclusive));
  assert.deepEqual(cases.map(c => c.price), [...cases].map(c => c.price).sort((a, b) => a - b));

  for (const c of cases) {
    assert.equal(new Set(c.items.map(item => item.name)).size, c.items.length);
    assert.ok(c.items.some(item =>
      c.themes.some(theme => (item.baseName || item.name).toLocaleLowerCase()
        .split(/[^a-z0-9]+/)
        .some(token => token === theme || token.startsWith(theme)))
    ));
    assert.ok(c.items.some(item => item.shape === 'knife' || item.shape === 'gloves'));
    assert.ok(c.items.some(item => item.shape === 'sticker'));
    assert.ok(c.items.every(item => item.price >= c.price * 0.05 && item.price <= c.price * 10));

    const totalChance = c.items.reduce((sum, item) => sum + item.w, 0);
    const expectedValue = c.items.reduce((sum, item) => sum + item.price * item.w, 0);
    const standardItems = c.items.filter(item =>
      item.shape !== 'knife' && item.shape !== 'gloves' && item.shape !== 'sticker'
    );
    const standardChance = standardItems.reduce((sum, item) => sum + item.w, 0);
    const specialChance = c.items.filter(item => item.shape === 'knife' || item.shape === 'gloves')
      .reduce((sum, item) => sum + item.w, 0);
    const stickerChance = c.items.filter(item => item.shape === 'sticker')
      .reduce((sum, item) => sum + item.w, 0);

    assert.ok(c.items.every(item => Number.isFinite(item.w) && item.w > 0));
    assert.ok(Math.abs(totalChance - 1) < 1e-10);
    assert.ok(Math.abs(expectedValue / c.price - 0.8) < 1e-8);
    assert.ok(standardItems.every(item => item.w / standardChance <= 0.100001));
    assert.ok(Math.abs(specialChance - 0.0026) < 1e-10);
    assert.ok(Math.abs(stickerChance - 0.05) < 1e-10);
  }
});

test('skin image fallback markup keeps SVG quotes out of HTML attributes', () => {
  const artContext = vm.createContext({});
  vm.runInContext(fs.readFileSync(require.resolve('../js/art.js'), 'utf8'), artContext);
  vm.runInContext(
    `SKIN_IMG_MAP.set('test | skin', 'https://example.test/skin.png')`,
    artContext
  );
  const markup = vm.runInContext(
    `itemVisual({ name: 'Test | Skin', shape: 'rifle' }, '#fff')`,
    artContext
  );

  assert.match(markup, /data-fallback="data:image\/svg\+xml,/);
  assert.match(markup, /onerror="this\.onerror=null;this\.src=this\.dataset\.fallback"/);
  assert.doesNotMatch(markup, /innerHTML:/);

  const stickerMarkup = vm.runInContext(
    `itemVisual({ name: 'Sticker | Demo', shape: 'sticker', image: 'https://example.test/sticker.png' }, '#fff')`,
    artContext
  );
  assert.match(stickerMarkup, /src="https:\/\/example\.test\/sticker\.png"/);
});
