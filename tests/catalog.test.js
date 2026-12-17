const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const context = vm.createContext({});
vm.runInContext(fs.readFileSync(require.resolve('../js/data.js'), 'utf8'), context);
const catalog = JSON.parse(vm.runInContext('JSON.stringify(CATALOG)', context));
const cases = JSON.parse(vm.runInContext('JSON.stringify(BASE_CASES)', context));

test('curated catalog has at least 200 unique skins', () => {
  assert.ok(catalog.length >= 200);
  assert.equal(new Set(catalog.map(item => item.name)).size, catalog.length);
});

test('all curated skins appear in case drops with balanced probabilities', () => {
  const caseCatalog = [...new Set(cases.flatMap(c => c.items.map(item => item.name)))].sort();
  assert.deepEqual(caseCatalog, catalog.map(item => item.name).sort());

  for (const c of cases) {
    assert.equal(new Set(c.items.map(item => item.name)).size, c.items.length);

    const totalChance = c.items.reduce((sum, item) => sum + item.w, 0);
    const expectedValue = c.items.reduce((sum, item) => sum + item.price * item.w, 0);
    const specialChance = c.items
      .filter(item => item.shape === 'knife' || item.shape === 'gloves')
      .reduce((sum, item) => sum + item.w, 0);

    assert.ok(c.items.every(item => Number.isFinite(item.w) && item.w > 0));
    assert.ok(Math.abs(totalChance - 1) < 1e-10);
    assert.ok(Math.abs(expectedValue / c.price - 0.8) < 1e-8);
    assert.ok(Math.abs(specialChance - 0.0026) < 1e-10);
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
});
