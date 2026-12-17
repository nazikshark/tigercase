const KEY = 'tigercase.v1';
const uid = () => Math.random().toString(36).slice(2, 10);
const fresh = () => ({ bal: 1000, inv: [], custom: [] });
let S = (() => {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && typeof d.bal === 'number') return { ...fresh(), ...d };
  } catch (e) {}
  return fresh();
})();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  const b = document.getElementById('bal');
  if (b) {
    if (typeof syncBalanceDisplay === 'function') {
      syncBalanceDisplay();
    } else if (typeof coinPrice === 'function') {
      b.innerHTML = coinPrice(S.bal, 'tc-coin');
    } else {
      b.textContent = fmt(S.bal);
    }
  }
  const n = document.getElementById('invn');
  if (n) n.textContent = S.inv.length || '';
}
const mk = i => ({ uid: uid(), name: i.name, price: i.price, shape: i.shape, r: i.r || rarOf(i.price, i.shape) });
const allCases = () => BASE_CASES.concat(S.custom);
const allItems = () => {
  const m = new Map();
  CATALOG.forEach(i => m.set(i.name, i));
  S.custom.forEach(c => c.items.forEach(i => m.has(i.name) || m.set(i.name, i)));
  return [...m.values()];
};
