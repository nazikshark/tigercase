const KEY = 'tigercase.v1';
const uid = () => Math.random().toString(36).slice(2, 10);
const fresh = () => ({ bal: 1000, inv: [], custom: [], newInv: [] });
let S = (() => {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && typeof d.bal === 'number') return { ...fresh(), ...d };
  } catch (e) {}
  return fresh();
})();
function save() {
  S.newInv = (Array.isArray(S.newInv) ? S.newInv : [])
    .filter(uid => S.inv.some(item => item.uid === uid));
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
  if (n) n.classList.toggle('has-new', S.newInv.length > 0);
}
function markNewItems(items) {
  if (!Array.isArray(S.newInv)) S.newInv = [];
  S.newInv.push(...items.map(item => item.uid));
}
const mk = i => {
  const { w, ...item } = i;
  return { ...item, uid: uid(), r: i.r || rarOf(i.price, i.shape) };
};
const allCases = () => BASE_CASES.concat(S.custom);
const allItems = () => {
  const m = new Map();
  CATALOG.forEach(i => m.set(i.name, i));
  S.custom.forEach(c => c.items.forEach(i => m.has(i.name) || m.set(i.name, i)));
  return [...m.values()];
};
