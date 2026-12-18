const $ = (s, e = document) => e.querySelector(s);
const $$ = (s, e = document) => [...e.querySelectorAll(s)];
const fmtNum = n => (Math.round(n * 100) / 100).toLocaleString('ru-RU');
const fmt = n => fmtNum(n);
const fmtPct = p => p < 0.01 ? p.toFixed(4) + '%' : p < 1 ? p.toFixed(3) + '%' : p.toFixed(2) + '%';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const view = () => $('#view');
let busy = false;
let skipAnim = false;

function tigerCoinSvg(cls = 'tc-coin') {
  return `
    <svg class="${cls}" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="tcGold" x1="4" y1="3" x2="24" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#fde68a"/>
          <stop offset="48%" stop-color="#fbbf24"/>
          <stop offset="100%" stop-color="#d97706"/>
        </linearGradient>
        <linearGradient id="tcClaw" x1="8" y1="6" x2="21" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#fffbeb"/>
          <stop offset="100%" stop-color="#f97316"/>
        </linearGradient>
      </defs>
      <circle cx="14" cy="14" r="12" fill="url(#tcGold)" stroke="#92400e" stroke-width="1.6"/>
      <circle cx="14" cy="14" r="9.4" fill="#1c160c" stroke="#fef08a" stroke-opacity=".55" stroke-width="1"/>
      <path d="M9.2 8.2c2.8 1.5 4.4 4.4 4.1 8.4-.2 1.8-.9 3.2-1.8 4.2-.2-.5-.3-1.2-.2-2 .3-2.9-.5-6.4-2.1-10.6Z" fill="url(#tcClaw)"/>
      <path d="M13.6 7.3c2.5 1.8 3.8 4.8 3.4 9-.2 2-.9 3.6-1.9 4.7-.1-.6-.2-1.3-.1-2.2.4-3.2-.4-6.9-1.4-11.5Z" fill="url(#tcClaw)"/>
      <path d="M17.8 8.8c1.9 1.7 2.8 4.4 2.3 8-.2 1.7-.8 3.1-1.7 4-.1-.5-.1-1.2 0-2 .4-2.8-.2-6-.6-10Z" fill="url(#tcClaw)"/>
    </svg>`;
}

const coinPrice = (n, cls = 'tc-mini') =>
  `<span class="price-tag">${tigerCoinSvg(cls)}<i>${fmtNum(n)}</i></span>`;

function syncBalanceDisplay() {
  const balEl = $('#bal');
  if (!balEl) return;
  const currentBal = (typeof S !== 'undefined' && typeof S.bal === 'number') ? S.bal : 0;
  balEl.innerHTML = coinPrice(currentBal, 'tc-coin');
}

function toast(t) {
  const e = $('#toast');
  e.textContent = t;
  e.classList.add('on');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => e.classList.remove('on'), 2200);
}

// lockBg: true — закрытие только по крестику ×
function modal(html, opts = {}) {
  const { lockBg = false } = opts;
  const m = document.createElement('div');
  m.className = 'mw';
  m.innerHTML = `<div class="md"><button class="x" aria-label="Закрыть">×</button>${html}</div>`;
  m.onclick = e => {
    if (e.target.classList.contains('x')) m.remove();
    else if (!lockBg && e.target === m) m.remove();
  };
  $('#modals').append(m);
  return m;
}

function wpick(a) {
  let r = Math.random() * a.reduce((s, x) => s + x.w, 0);
  for (const x of a) { if ((r -= x.w) < 0) return x; }
  return a[a.length - 1];
}

const card = (i, x = '', cls = '') =>
  `<div class="it ${cls}" style="--c:${RAR[i.r].c}" title="${RAR[i.r].n}">${itemVisual(i, RAR[i.r].c)}<b>${esc(i.name)}</b>${coinPrice(i.price)}${x}</div>`;

function sell(uids) {
  let t = 0;
  S.inv = S.inv.filter(i => uids.includes(i.uid) ? (t += i.price, false) : true);
  S.bal += t;
  save();
  syncBalanceDisplay();
  return t;
}

function findUpgradeTarget(fromPrice, targetPrice) {
  const candidates = allItems().filter(i => i.price > fromPrice);
  if (!candidates.length) return null;
  return candidates.reduce((a, b) => Math.abs(b.price - targetPrice) < Math.abs(a.price - targetPrice) ? b : a);
}

/* ---------- Кейсы (создание временно отключено) ---------- */
const V = { case: null, qty: 1, noAnim: false };

function viewCases() {
  if (V.case) return casePage(V.case);
  const cs = BASE_CASES;
  view().innerHTML = `
    <section class="exclusive-section">
      <div class="exclusive-heading">
        <div class="exclusive-kicker">❄ NEW YEAR SPECIAL ❄</div>
        <h2>НОВОГОДНИЙ ЭКСКЛЮЗИВ</h2>
        <p>Десять праздничных кейсов — от уютного Xmas до роскошного Champagne.</p>
      </div>
      <div class="grid big exclusive-grid">
      ${cs.map(c => `
        <div class="it case exclusive-case pick" data-id="${c.id}" style="--c:${c.tint}">
          <span class="exclusive-badge">LIMITED</span>
          <div class="exclusive-art">${caseArt(c.tint)}</div>
          <div class="exclusive-info">
            <b>${esc(c.name)}</b>
            ${coinPrice(c.price)}
          </div>
        </div>
      `).join('')}
      </div>
    </section>`;
  $$('.case').forEach(el => el.onclick = () => {
    V.case = cs.find(c => c.id === el.dataset.id);
    render();
  });
}

function buildStrip(el, c, win) {
  let h = '';
  for (let k = 0; k < 50; k++) {
    const i = k === 42 && win ? win : wpick(c.items);
    h += card(i.r ? i : { ...i, r: rarOf(i.price, i.shape) });
  }
  el.style.transition = 'none';
  el.style.transform = 'translateX(0)';
  el.innerHTML = h;
  el.offsetWidth;
}

function casePage(c) {
  const tot = c.items.reduce((s, i) => s + i.w, 0);
  const totalCost = c.price * V.qty;
  const winterCase = c.season === 'winter';
  const groupedItems = new Map();
  for (const item of c.items) {
    const key = item.baseName || item.name;
    const group = groupedItems.get(key) || { item, chance: 0, weightedPrice: 0 };
    group.chance += item.w;
    group.weightedPrice += item.price * item.w;
    groupedItems.set(key, group);
  }
  const contents = [...groupedItems.values()]
    .sort((a, b) => b.weightedPrice / b.chance - a.weightedPrice / a.chance)
    .map(({ item, chance, weightedPrice }) => ({
      ...item,
      name: item.baseName || item.name,
      price: weightedPrice / chance,
      chance
    }));
  view().innerHTML = `
    <section class="${winterCase ? 'winter-case-page' : 'case-page'}" style="--case-accent:${c.tint || '#f59e0b'};--case-button-text:${c.buttonText || '#15110c'}">
    ${winterCase ? '<div class="winter-case-banner"><span>❄</span><b>НОВОГОДНИЙ ЭКСКЛЮЗИВ</b><span>✦</span></div>' : ''}
    <button class="ghost" id="back">← К кейсам</button>
    <h2>${esc(c.name)}</h2>
    <div class="rouls" id="rouls">
      ${Array.from({ length: V.qty }, (_, i) => `<div class="roul"><div class="ptr"></div><div class="strip" id="strip${i}"></div></div>`).join('')}
    </div>
    <div class="row c">
      <div class="qty" id="qty">
        ${[1, 2, 3, 4, 5].map(q => `<button data-q="${q}" class="${V.qty === q ? 'on' : ''}">${q}</button>`).join('')}
      </div>
      <button class="btn big" id="open">Открыть ×${V.qty} за ${coinPrice(totalCost)}</button>
      <button class="btn alt" id="skip" style="display:none">Пропустить анимацию</button>
      <label class="chk"><input type="checkbox" id="noanim" ${V.noAnim ? 'checked' : ''} style="width:auto"> Без анимации</label>
    </div>
    <h3>Содержимое и шансы</h3>
    <div class="grid case-items">
      ${contents.map(i => card(i, `<em>${fmtPct(i.chance / tot * 100)}</em>`)).join('')}
    </div>
    </section>`;

  for (let i = 0; i < V.qty; i++) buildStrip($(`#strip${i}`), c);

  $('#back').onclick = () => { if (busy) return; V.case = null; render(); };
  $('#noanim').onchange = e => { V.noAnim = e.target.checked; };
  $$('#qty button').forEach(b => b.onclick = () => {
    if (busy) return;
    V.qty = +b.dataset.q;
    casePage(c);
  });

  $('#open').onclick = async () => {
    if (busy) return;
    const cost = c.price * V.qty;
    if (S.bal < cost) return toast('Недостаточно средств');
    busy = true;
    skipAnim = false;
    S.bal -= cost;
    save();
    syncBalanceDisplay();

    const wins = Array.from({ length: V.qty }, () => wpick(c.items));
    const fast = $('#noanim').checked;

    if (!fast) {
      $('#open').disabled = true;
      $('#skip').style.display = 'inline-block';
      $('#skip').onclick = () => { skipAnim = true; };

      const dur = 4.8;
      wins.forEach((w, idx) => {
        const s = $(`#strip${idx}`);
        buildStrip(s, c, w);
        const vw = s.parentElement.clientWidth;
        s.style.transition = `transform ${dur}s cubic-bezier(.12,.6,.1,1)`;
        s.style.transform = `translateX(${-(42 * 132 + 60 - vw / 2 + (Math.random() * 60 - 30))}px)`;
      });

      const end = Date.now() + dur * 1000 + 150;
      while (Date.now() < end && !skipAnim) {
        await sleep(50);
      }
      if (skipAnim) {
        wins.forEach((w, idx) => {
          const s = $(`#strip${idx}`);
          const vw = s.parentElement.clientWidth;
          s.style.transition = 'none';
          s.style.transform = `translateX(${-(42 * 132 + 60 - vw / 2)}px)`;
        });
      }
      $('#skip').style.display = 'none';
      $('#open').disabled = false;
    }

    const items = wins.map(w => mk(w));
    items.forEach(it => S.inv.push(it));
    markNewItems(items);
    save();
    busy = false;

    const sum = items.reduce((s, x) => s + x.price, 0);
    const m = modal(`
      <h3 style="margin-top:0">Выпало (${items.length})</h3>
      <div class="drop-grid">${items.map(it => card(it)).join('')}</div>
      <div class="row c">
        <button class="btn alt" id="keep">Оставить</button>
        <button class="btn" id="toUp">В апгрейдер</button>
        <button class="btn sell" id="sl">Продать за ${coinPrice(sum)}</button>
      </div>`);
    $('#keep', m).onclick = () => m.remove();
    $('#toUp', m).onclick = () => {
      U.uids = items.map(x => x.uid);
      U.tgt = null;
      m.remove();
      location.hash = '#upgrade';
    };
    $('#sl', m).onclick = () => {
      sell(items.map(x => x.uid));
      m.remove();
      toast('Продано на ' + fmt(sum));
    };
  };
}

/* ---------- Апгрейдер ---------- */
const UPGRADE_MAX_CHANCE = 75;
const MAX_YELLOW_CHANCE = UPGRADE_MAX_CHANCE - greenChanceForStep(0);
const UPGRADE_TARGET_PAGE_SIZE = 160;
const U = {
  uids: [], addBal: 0, tgt: null, sortDir: 'asc', invSortDir: 'desc',
  search: '', targetLimit: UPGRADE_TARGET_PAGE_SIZE
};

function cleanUids() {
  U.uids = U.uids.filter(id => S.inv.some(i => i.uid === id));
}
const srcItems = () => S.inv.filter(i => U.uids.includes(i.uid));
const srcVal = () => {
  const invSum = srcItems().reduce((s, i) => s + i.price, 0);
  const b = Math.max(0, Math.min(S.bal, +U.addBal || 0));
  return invSum + b;
};
const chance = () => {
  const s = srcVal(), t = U.tgt ? U.tgt.price : 0;
  if (s <= 0 || t <= s) return 0;
  return Math.max(0.001, Math.min(MAX_YELLOW_CHANCE, s / t * 95));
};

function syncTargetAfterRateChange() {
  const s = srcVal();
  if (U.tgt && U.tgt.price <= s) {
    U.tgt = null;
  }
}

function pickByChance(targetCh) {
  const s = srcVal();
  if (s <= 0) return toast('Выберите предмет или добавьте баланс ползунком');
  const pct = Math.max(0.001, Math.min(UPGRADE_MAX_CHANCE, targetCh));
  const yellowPct = Math.max(0.001, pct - greenChanceForStep(0));
  const want = s * 95 / yellowPct;
  const tgt = findUpgradeTarget(s, want);
  if (!tgt) return toast('Нет предметов дороже ставки');
  U.tgt = tgt;
  render();
}
function pickByMult(mult) {
  const s = srcVal();
  if (s <= 0) return toast('Выберите предмет или добавьте баланс ползунком');
  const tgt = findUpgradeTarget(s, s * mult);
  if (!tgt) return toast('Нет предметов дороже ставки');
  U.tgt = tgt;
  render();
}

function sortArrowSvg(dir) {
  return dir === 'asc'
    ? '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M8 13V3M4 7l4-4 4 4"/></svg>'
    : '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M8 3v10M4 9l4 4 4-4"/></svg>';
}

function sectorAngles(yellowPct, greenPct) {
  const yDeg = yellowPct > 0 ? Math.max(4, Math.min(350, yellowPct * 3.6)) : 0;
  const gDeg = greenPct > 0 ? Math.max(4, Math.min(yDeg * 0.65, greenPct * 3.6)) : 0;
  const yStart = 180 - yDeg / 2;
  const yEnd = 180 + yDeg / 2;
  const gStart = 180 - gDeg / 2;
  const gEnd = 180 + gDeg / 2;
  return { gStart, gEnd, gDeg, yStart, yEnd, yDeg };
}

function arcPath(cx, cy, r, startDeg, endDeg) {
  const sweep = Math.max(0.5, Math.min(359.5, endDeg - startDeg));
  const a1 = ((startDeg - 90) * Math.PI) / 180;
  const a2 = ((startDeg + sweep - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(a1);
  const y1 = cy + r * Math.sin(a1);
  const x2 = cx + r * Math.cos(a2);
  const y2 = cy + r * Math.sin(a2);
  const large = sweep > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

function renderWheelSvg(yellowPct, greenPct) {
  const cx = 118, cy = 118, r = 98;
  const { gStart, gEnd, gDeg, yStart, yEnd, yDeg } = sectorAngles(yellowPct, greenPct);

  return `
    <svg class="wheel-svg" id="wsvg" viewBox="0 0 236 236" aria-hidden="true">
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#262118" stroke-width="24"/>
      ${yDeg > 0 ? `<path id="arcYellow" d="${arcPath(cx, cy, r, yStart, yEnd)}" fill="none" stroke="#fbbf24" stroke-width="24" stroke-linecap="butt"/>` : ''}
      ${gDeg > 0 ? `<path id="arcGreen" d="${arcPath(cx, cy, r, gStart, gEnd)}" fill="none" stroke="#22c55e" stroke-width="24" stroke-linecap="butt"/>` : ''}
      <circle cx="${cx}" cy="${cy}" r="84" fill="#13110d" stroke="#332c20" stroke-width="2"/>
    </svg>`;
}

function viewUp() {
  cleanUids();
  if (U.addBal > S.bal) U.addBal = S.bal;
  syncTargetAfterRateChange();

  const chosen = srcItems();
  const s = srcVal();
  const ch = chance();
  const gCh = ch ? greenChanceForStep(0) : 0;
  const ownItems = S.inv.slice().sort((a, b) =>
    U.invSortDir === 'asc' ? a.price - b.price : b.price - a.price
  );

  const tg = allItems()
    .filter(i => i.price > s)
    .sort((a, b) => U.sortDir === 'asc' ? a.price - b.price : b.price - a.price);
  const query = U.search.trim().toLocaleLowerCase();
  const matchingTargets = tg.filter(i => i.name.toLocaleLowerCase().includes(query));
  const shownTargets = matchingTargets.slice(0, U.targetLimit);

  view().innerHTML = `
    <div class="up-top">
      <div class="up-box">
        <div class="up-box-h">
          <span>Выбранные предметы и баланс</span>
          <b>${coinPrice(s)}</b>
        </div>
        <div class="up-box-body">
          ${chosen.length
            ? chosen.map(i => card(i, '', 'pick sel" style="width:118px" data-rm="' + i.uid)).join('')
            : `<div class="empty">${U.addBal > 0 ? `<span class="inline-price">Баланс: ${coinPrice(U.addBal)}</span>` : 'Выберите предметы ниже'}</div>`}
          ${chosen.length && U.addBal > 0 ? `<div class="it" style="--c:#fbbf24;width:118px"><b>+ Баланс</b>${coinPrice(U.addBal)}</div>` : ''}
        </div>
      </div>

      <div class="up-center">
        <div class="wheel-wrap">
          <div class="orbit" id="orb"><div class="pointer-in"></div></div>
          ${renderWheelSvg(ch, gCh)}
          <div class="wheel-center">
            <div class="main-p">${ch ? fmtPct(Math.min(UPGRADE_MAX_CHANCE, ch + gCh)) : '0%'}</div>
          </div>
        </div>
        <div class="presets">
          ${[2, 5, 10].map(k => `<button data-x="${k}">x${k}</button>`).join('')}
          ${[30, 50, UPGRADE_MAX_CHANCE].map(k => `<button data-p="${k}">${k}%</button>`).join('')}
        </div>
        <div class="custom-ch">
          <input id="cch" type="number" step="0.001" min="0.001" max="${UPGRADE_MAX_CHANCE}" placeholder="Шанс (0.001–${UPGRADE_MAX_CHANCE}%)">
          <button class="btn alt" id="cchBtn" style="padding:5px 10px">OK</button>
        </div>
      </div>

      <div class="up-box">
        <div class="up-box-h">
          <span>Предмет для апгрейда</span>
          <b>${U.tgt ? coinPrice(U.tgt.price) : '—'}</b>
        </div>
        <div class="up-box-body">
          ${U.tgt ? card(U.tgt, '', 'sel" style="width:165px') : '<div class="empty">Выберите цель из списка ниже</div>'}
        </div>
      </div>
    </div>

    <div class="up-mid">
      <div class="up-slider">
        <div class="up-slider-top">
          <span>Добавить</span>
          <b id="balVal"><span class="inline-price">${coinPrice(U.addBal)} <i>/</i> ${coinPrice(S.bal)}</span></b>
        </div>
        <input id="balRange" type="range" min="0" max="${Math.max(0, Math.floor(S.bal))}" step="1" value="${U.addBal}">
      </div>
      <div class="up-mid-btn">
        <button class="btn big" id="go" ${ch ? '' : 'disabled'}>АПГРЕЙД</button>
      </div>
      <div></div>
    </div>

    <div class="up-bot">
      <div class="panel">
        <div class="up-list-h">
          <h3>Мои предметы (${S.inv.length})</h3>
          <button class="sort-btn" id="sortInvPrice" type="button" aria-label="Сортировать мои предметы по цене">
            <span>Цена</span>
            ${sortArrowSvg(U.invSortDir)}
          </button>
        </div>
        <div class="up-list-note">Можно выбрать 2+ предмета</div>
        <div class="scroll grid" style="grid-template-columns:repeat(auto-fill,minmax(122px,1fr))">
          ${ownItems.length
            ? ownItems.map(i => card(i, '', `pick ${U.uids.includes(i.uid) ? 'sel' : ''}" data-u="${i.uid}`)).join('')
            : '<div class="empty">Инвентарь пуст</div>'}
        </div>
      </div>

      <div class="panel">
        <div class="up-list-h">
          <h3>Выбрать предмет (<span id="targetCount">${matchingTargets.length}</span>)</h3>
          <button class="sort-btn" id="sortPrice" type="button">
            <span>Цена</span>
            ${sortArrowSvg(U.sortDir)}
          </button>
        </div>
        <input class="target-search" id="targetSearch" type="search" value="${esc(U.search)}" placeholder="Поиск по названию" aria-label="Поиск по названию">
        <div class="scroll grid" id="targetList" style="grid-template-columns:repeat(auto-fill,minmax(122px,1fr))">
          ${tg.length
            ? `${shownTargets.map(i => card(i, '', `pick ${U.tgt && U.tgt.name === i.name ? 'sel' : ''}" data-t="${esc(i.name)}`)).join('')}<div class="empty" id="targetEmpty" ${matchingTargets.length ? 'hidden' : ''}>Ничего не найдено</div>${shownTargets.length < matchingTargets.length ? `<button class="btn alt" id="moreTargets" type="button" style="grid-column:1/-1">Показать ещё ${matchingTargets.length - shownTargets.length}</button>` : ''}`
            : '<div class="empty" id="targetEmpty">Нет предметов дороже ставки</div>'}
        </div>
      </div>
    </div>`;

  $('#balRange').oninput = e => {
    U.addBal = +e.target.value;
    $('#balVal').innerHTML = `<span class="inline-price">${coinPrice(U.addBal)} <i>/</i> ${coinPrice(S.bal)}</span>`;
  };
  $('#balRange').onchange = () => {
    syncTargetAfterRateChange();
    render();
  };

  $('#sortPrice').onclick = () => {
    U.sortDir = U.sortDir === 'asc' ? 'desc' : 'asc';
    render();
  };
  $('#sortInvPrice').onclick = () => {
    U.invSortDir = U.invSortDir === 'asc' ? 'desc' : 'asc';
    render();
  };

  $('#targetSearch').oninput = e => {
    U.search = e.target.value;
    U.targetLimit = UPGRADE_TARGET_PAGE_SIZE;
    const cursor = e.target.selectionStart;
    render();
    const search = $('#targetSearch');
    search.focus();
    search.setSelectionRange(cursor, cursor);
  };
  const moreTargets = $('#moreTargets');
  if (moreTargets) moreTargets.onclick = () => {
    const scrollTop = $('#targetList').scrollTop;
    U.targetLimit += UPGRADE_TARGET_PAGE_SIZE;
    render();
    $('#targetList').scrollTop = scrollTop;
  };

  $$('[data-rm]').forEach(e => e.onclick = () => {
    U.uids = U.uids.filter(id => id !== e.dataset.rm);
    syncTargetAfterRateChange();
    render();
  });
  $$('[data-u]').forEach(e => e.onclick = () => {
    const id = e.dataset.u;
    U.uids = U.uids.includes(id) ? U.uids.filter(x => x !== id) : [...U.uids, id];
    syncTargetAfterRateChange();
    render();
  });
  $$('[data-t]', view()).forEach(e => e.onclick = () => {
    U.tgt = allItems().find(i => i.name === e.dataset.t);
    render();
  });
  $$('[data-x]').forEach(b => b.onclick = () => pickByMult(+b.dataset.x));
  $$('[data-p]').forEach(b => b.onclick = () => pickByChance(+b.dataset.p));
  $('#cchBtn').onclick = () => {
    const v = parseFloat($('#cch').value);
    if (isNaN(v) || v < 0.001 || v > UPGRADE_MAX_CHANCE) {
      return toast(`Введите шанс от 0.001 до ${UPGRADE_MAX_CHANCE}%`);
    }
    pickByChance(v);
  };
  $('#go').onclick = spin;
}

function animateOrbit(orb, targetDeg, durMs) {
  orb.style.transition = 'none';
  orb.style.transform = 'rotate(0deg)';
  orb.offsetWidth;
  orb.style.transition = `transform ${durMs}ms cubic-bezier(.15,.65,.12,1)`;
  orb.style.transform = `rotate(${targetDeg}deg)`;
  return sleep(durMs + 150);
}

function pickAngleForOutcome(yPct, gPct, angles) {
  const r = Math.random() * 100;
  if (r < gPct && angles.gDeg > 0) {
    const deg = angles.gStart + Math.random() * angles.gDeg;
    return { deg: ((deg % 360) + 360) % 360, outcome: 'green' };
  }
  if (r < gPct + yPct && angles.yDeg > 0) {
    const leftSpan = Math.max(0, angles.gStart - angles.yStart);
    const rightSpan = Math.max(0, angles.yEnd - angles.gEnd);
    const totalY = leftSpan + rightSpan;
    let deg = 180;
    if (totalY > 0) {
      const pick = Math.random() * totalY;
      deg = pick < leftSpan ? angles.yStart + pick : angles.gEnd + (pick - leftSpan);
    }
    return { deg: ((deg % 360) + 360) % 360, outcome: 'yellow' };
  }
  const freeStart = angles.yEnd;
  const freeSpan = Math.max(10, 360 - angles.yDeg);
  const deg = freeStart + Math.random() * freeSpan;
  return { deg: ((deg % 360) + 360) % 360, outcome: 'miss' };
}

async function spin() {
  if (busy) return;
  const s = srcVal(), ch = chance();
  if (!ch || !U.tgt) return toast('Выберите ставку и цель');
  if (U.addBal > S.bal) return toast('Недостаточно средств');

  busy = true;
  const tgt = U.tgt;
  const usedBal = U.addBal;
  S.bal -= usedBal;
  S.inv = S.inv.filter(i => !U.uids.includes(i.uid));
  save();
  syncBalanceDisplay();

  const orb = $('#orb');
  const gCh0 = greenChanceForStep(0);
  const ang0 = sectorAngles(ch, gCh0);
  const res0 = pickAngleForOutcome(ch, gCh0, ang0);

  await animateOrbit(orb, 1800 + res0.deg, 3600);

  if (res0.outcome === 'miss') {
    busy = false;
    U.uids = []; U.addBal = 0; U.tgt = null; U.search = '';
    modal(`<h3 class="lose" style="margin-top:0">Неудача</h3><p class="inline-price">Ставка сгорела: ${coinPrice(s)}</p>`);
    render();
    return;
  }

  let currentPrize = mk(tgt);
  const streakSteps = [];

  if (res0.outcome === 'green') {
    let step = 0;
    while (true) {
      const gChance = greenChanceForStep(step);
      const nextTgt = findUpgradeTarget(currentPrize.price, currentPrize.price * 2);
      if (!nextTgt) break;

      const stepGreenChance = greenChanceForStep(step);
      const x2Chance = Math.max(0.5, Math.min(UPGRADE_MAX_CHANCE - stepGreenChance, (currentPrize.price / nextTgt.price) * 95));
      const gPct = Math.min(gChance, Math.max(0.1, 95 - x2Chance));
      const sAng = sectorAngles(x2Chance, gPct);
      const sRes = pickAngleForOutcome(x2Chance, gPct, sAng);

      await animateOrbit(orb, 1440 + sRes.deg, 2200);

      if (sRes.outcome === 'yellow') {
        currentPrize = mk(nextTgt);
        streakSteps.push(`Шаг ${step + 1}: авто-x2 залетел → ${currentPrize.name} (${fmt(currentPrize.price)})`);
        break;
      } else if (sRes.outcome === 'green') {
        currentPrize = mk(nextTgt);
        streakSteps.push(`Шаг ${step + 1} (зелёное ${fmtPct(gPct)}): авто-x2 → ${currentPrize.name} (${fmt(currentPrize.price)}), стрик продолжается!`);
        step++;
        continue;
      } else {
        streakSteps.push(`Шаг ${step + 1}: авто-x2 не зашёл — сохранён предыдущий дроп (${currentPrize.name}, ${fmt(currentPrize.price)})`);
        break;
      }
    }
  }

  S.inv.push(currentPrize);
  markNewItems([currentPrize]);
  save();
  busy = false;
  // Оставляем улучшенный предмет выбранным для следующего шага апгрейда
  U.uids = [currentPrize.uid];
  U.addBal = 0;
  U.tgt = null;

  const logHtml = streakSteps.length
    ? `<div class="streak-log"><b>Зелёный стрик:</b>${streakSteps.map(x => `<div>• ${esc(x)}</div>`).join('')}</div>`
    : '';
  modal(`<h3 class="win" style="margin-top:0">${res0.outcome === 'green' ? 'Стрик завершён!' : 'Успех!'}</h3>${logHtml}${card(currentPrize)}`);
  render();
}

/* ---------- Инвентарь ---------- */
const sel = new Set();
function viewInv() {
  if (S.newInv.length) {
    S.newInv = [];
    save();
  }
  [...sel].forEach(u => S.inv.some(i => i.uid === u) || sel.delete(u));
  const tot = S.inv.reduce((s, i) => s + i.price, 0);
  const st = S.inv.filter(i => sel.has(i.uid)).reduce((s, i) => s + i.price, 0);

  view().innerHTML = `
    <h2>Инвентарь</h2>
    <div class="row">
      <span class="inline-price">Предметов: ${S.inv.length}, стоимость ${coinPrice(tot)}</span>
      <button class="btn sell" id="ss" ${sel.size ? '' : 'disabled'}>Продать выбранные${sel.size ? ' ' + coinPrice(st) : ''}</button>
      <button class="btn sell" id="sa" ${S.inv.length ? '' : 'disabled'}>Продать всё</button>
      <button class="btn" id="up" ${sel.size >= 1 ? '' : 'disabled'}>В апгрейдер (${sel.size})</button>
    </div><br>
    <div class="grid">
      ${S.inv.length
        ? S.inv.slice().reverse().map(i => card(i, '', `pick ${sel.has(i.uid) ? 'sel' : ''}" data-u="${i.uid}`)).join('')
        : '<div class="empty">Пока пусто. Откройте кейс.</div>'}
    </div>`;

  $$('[data-u]').forEach(e => e.onclick = () => {
    sel.has(e.dataset.u) ? sel.delete(e.dataset.u) : sel.add(e.dataset.u);
    viewInv();
  });
  $('#ss').onclick = () => { toast('Продано на ' + fmt(sell([...sel]))); sel.clear(); viewInv(); };
  $('#sa').onclick = () => { if (confirm('Продать все предметы?')) { toast('Продано на ' + fmt(sell(S.inv.map(i => i.uid)))); sel.clear(); viewInv(); } };
  $('#up').onclick = () => { U.uids = [...sel]; U.tgt = null; sel.clear(); location.hash = '#upgrade'; };
}

/* ---------- Навигация, роутер и шапка ---------- */
const NAV_ITEMS = [
  {
    key: 'cases',
    label: 'Кейсы',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/></svg>'
  },
  {
    key: 'upgrade',
    label: 'Апгрейдер',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 4v4M12 16v4M4 12h4M16 12h4"/></svg>'
  },
  {
    key: 'inv',
    label: 'Инвентарь',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M8 15h4"/></svg>'
  }
];

function syncNavIcons() {
  const nav = $('#nav');
  if (!nav) return;
  const links = $$('a', nav);
  links.forEach((a, idx) => {
    const cfg = NAV_ITEMS[idx] || NAV_ITEMS.find(x => a.getAttribute('href') === '#' + x.key);
    if (!cfg) return;
    if (!$('svg', a)) {
      a.insertAdjacentHTML('afterbegin', cfg.icon);
    }
  });
}

const R = { cases: viewCases, upgrade: viewUp, inv: viewInv };
function render() {
  syncNavIcons();
  syncBalanceDisplay();
  const k = (location.hash.slice(1) in R) ? location.hash.slice(1) : 'cases';
  document.body.classList.toggle('winter-theme', V.case?.season === 'winter');
  $$('#nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + k));
  save();
  syncBalanceDisplay();
  R[k]();
}
addEventListener('hashchange', () => { if (busy) return; V.case = null; render(); });

let savedAddSlider = 0;

function openAddBalanceModal() {
  const m = modal(
    `<h3 style="margin-top:0;display:flex;align-items:center;justify-content:center;gap:8px">${tigerCoinSvg('tc-coin')}<span>Добавить к балансу</span></h3>
     <p style="color:var(--mu);font-size:13px;margin-top:0;display:flex;align-items:center;justify-content:center;gap:6px"><span>Текущий баланс:</span><b id="curBalLbl" style="color:var(--coin)">${coinPrice(S.bal)}</b></p>
     <div class="presets" style="margin-bottom:10px">
       <button type="button" data-add="1000">+ ${fmtNum(1000)}</button>
       <button type="button" data-add="10000">+ ${fmtNum(10000)}</button>
       <button type="button" data-add="50000">+ ${fmtNum(50000)}</button>
       <button type="button" data-add="100000">+ ${fmtNum(100000)}</button>
     </div>
     <div class="up-slider" style="text-align:left;margin-bottom:10px">
       <div class="up-slider-top"><span>Ползунок добавления</span><b id="nbSliderVal"><span class="inline-price">+ ${coinPrice(savedAddSlider)}</span></b></div>
       <input id="nbRange" type="range" min="0" max="1000000" step="100" value="${savedAddSlider}">
     </div>
     <div class="row c"><button class="btn" id="ok">Добавить</button></div>`,
    { lockBg: true }
  );
  const rng = $('#nbRange', m);
  const sLbl = $('#nbSliderVal', m);
  const curLbl = $('#curBalLbl', m);

  const applyAdd = addVal => {
    S.bal += addVal;
    save();
    syncBalanceDisplay();
    curLbl.innerHTML = coinPrice(S.bal);
    toast(`Добавлено +${fmt(addVal)}`);
    if ((location.hash.slice(1) || 'cases') === 'upgrade') render();
  };

  $$('[data-add]', m).forEach(b => b.onclick = () => {
    applyAdd(+b.dataset.add);
  });

  rng.oninput = () => {
    savedAddSlider = +rng.value;
    sLbl.innerHTML = `<span class="inline-price">+ ${coinPrice(savedAddSlider)}</span>`;
  };

  $('#ok', m).onclick = () => {
    const addAmt = +rng.value;
    savedAddSlider = addAmt;
    if (addAmt <= 0) return toast('Выберите сумму ползунком');
    applyAdd(addAmt);
  };
}

if ($('#plus')) {
  $('#plus').onclick = e => {
    e.stopPropagation();
    openAddBalanceModal();
  };
}

if ($('#balbox')) {
  $('#balbox').onclick = e => {
    if (e.target.closest('#plus')) return;
    openAddBalanceModal();
  };
}

if ($('#reset')) {
  $('#reset').onclick = () => {
    if (confirm('Сбросить баланс, инвентарь и свои кейсы?')) {
      S = fresh();
      savedAddSlider = 0;
      sel.clear();
      U.uids = []; U.addBal = 0; U.tgt = null;
      V.case = null;
      save();
      render();
      toast('Демо-данные сброшены');
    }
  };
}
render();
if (typeof loadSkinImages === 'function') {
  loadSkinImages(() => {
    if (!busy) render();
  });
}
