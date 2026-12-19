const $ = (s, e = document) => e.querySelector(s);
const $$ = (s, e = document) => [...e.querySelectorAll(s)];
const fmtNum = n => (Math.round(n * 100) / 100).toLocaleString('ru-RU');
const fmt = n => fmtNum(n);
const fmtPct = p => p < 0.01 ? p.toFixed(4) + '%' : p < 1 ? p.toFixed(3) + '%' : p > 99.99 && p < 100 ? p.toFixed(3) + '%' : p.toFixed(2) + '%';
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

function confirmDialog(title, message, confirmText, onConfirm, confirmClass = 'btn bad') {
  const m = modal(`
    <div class="confirm-dialog">
      <span class="confirm-mark" aria-hidden="true">!</span>
      <h3>${esc(title)}</h3>
      <p>${esc(message)}</p>
      <div class="confirm-actions">
        <button type="button" class="btn alt" id="confirmCancel">Отмена</button>
        <button type="button" class="${confirmClass}" id="confirmAccept">${esc(confirmText)}</button>
      </div>
    </div>`,
  { lockBg: true });

  $('#confirmCancel', m).onclick = () => m.remove();
  $('#confirmAccept', m).onclick = () => {
    m.remove();
    onConfirm();
  };
}

const EXPENSIVE_ITEM_CONFIRMATION_THRESHOLD = 1000;
function confirmExpensiveAction(items, action, confirmText, onConfirm) {
  const expensiveItems = items.filter(item => item.price >= EXPENSIVE_ITEM_CONFIRMATION_THRESHOLD);
  if (!expensiveItems.length) {
    onConfirm();
    return;
  }
  const count = expensiveItems.length;
  confirmDialog(
    `Подтвердите: ${action}`,
    `Дорогих предметов: ${count}. Вы уверены, что хотите продолжить?`,
    confirmText,
    onConfirm
  );
}

function wpick(a) {
  let r = Math.random() * a.reduce((s, x) => s + x.w, 0);
  for (const x of a) { if ((r -= x.w) < 0) return x; }
  return a[a.length - 1];
}

const WEAR_SHORT = {
  'Factory New': 'FN',
  'Minimal Wear': 'MW',
  'Field-Tested': 'FT',
  'Well-Worn': 'WW',
  'Battle-Scarred': 'BS'
};
const card = (i, x = '', cls = '') => {
  const wearLabel = WEAR_SHORT[i.wear];
  const stattrakPrefix = /^(\s*★\s*)?StatTrak™\s*/;
  const hasStatTrak = Boolean(i.stattrak || stattrakPrefix.test(i.name));
  const itemName = hasStatTrak ? i.name.replace(stattrakPrefix, '$1') : i.name;
  const wearSuffix = i.wear ? ` (${i.wear})` : '';
  const name = wearLabel && itemName.endsWith(wearSuffix)
    ? itemName.slice(0, -wearSuffix.length)
    : itemName;
  const badges = `${wearLabel ? `<em class="wear-tag">${wearLabel}</em>` : ''}${x}`;
  const stattrakBadge = hasStatTrak ? '<em class="it-st-tag">ST</em>' : '';
  return `<div class="it ${cls}" style="--c:${RAR[i.r].c}" title="${RAR[i.r].n}">${itemVisual(i, RAR[i.r].c)}${stattrakBadge}${badges ? `<div class="it-badges">${badges}</div>` : ''}<b>${esc(name)}</b>${coinPrice(i.price)}</div>`;
};

function sell(uids) {
  let t = 0;
  S.inv = S.inv.filter(i => uids.includes(i.uid) ? (t += i.price, false) : true);
  S.bal += t;
  save();
  syncBalanceDisplay();
  return t;
}

function removeFromInventory(uids) {
  const removed = new Set(uids);
  S.inv = S.inv.filter(item => !removed.has(item.uid));
  save();
}

function withdrawIcon() {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3m0 0L7 8m5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>`;
}

function inventoryActions(item) {
  return `<div class="item-actions">
    <button type="button" class="item-action" data-item-sell="${item.uid}" aria-label="Продать ${esc(item.name)}" title="Продать за монеты">${tigerCoinSvg('tc-mini')}</button>
    <button type="button" class="item-action" data-item-withdraw="${item.uid}" aria-label="Вывести ${esc(item.name)} в Steam без выплаты" title="Steam — удалить без выплаты">${withdrawIcon()}</button>
  </div>
  <div class="item-action-confirm" data-action-confirm="sell" hidden>
    <span>Точно продать?</span>
    <div class="item-confirm-options">
      <button type="button" class="btn sell" data-inventory-answer="yes" data-inventory-action="sell" data-inventory-uid="${item.uid}">Да</button>
      <button type="button" class="btn alt" data-inventory-answer="no">Нет</button>
    </div>
  </div>
  <div class="item-action-confirm" data-action-confirm="withdraw" hidden>
    <span>Точно вывести?</span>
    <div class="item-confirm-options">
      <button type="button" class="btn sell" data-inventory-answer="yes" data-inventory-action="withdraw" data-inventory-uid="${item.uid}">Да</button>
      <button type="button" class="btn alt" data-inventory-answer="no">Нет</button>
    </div>
  </div>`;
}

function findUpgradeTarget(fromPrice, targetPrice) {
  const candidates = allItems().filter(i => i.price > fromPrice);
  if (!candidates.length) return null;
  return candidates.reduce((a, b) => Math.abs(b.price - targetPrice) < Math.abs(a.price - targetPrice) ? b : a);
}

/* ---------- Кейсы (создание временно отключено) ---------- */
const V = { case: null, caseOpened: false, qty: 1, noAnim: false };
const CASE_IMAGES = Object.freeze({
  xmas: 'assets/cases/xmas.png',
  frozen: 'assets/cases/frozen.png',
  gingy: 'assets/cases/gingy.png',
  grinch: 'assets/cases/grinch.png',
  santa: 'assets/cases/santa.png',
  lights: 'assets/cases/lights.png',
  snowflake: 'assets/cases/snowflake.png',
  gift: 'assets/cases/gift.png',
  caviar: 'assets/cases/caviar.png',
  champagne: 'assets/cases/champagne.png',
  ultraviolet: 'assets/cases/ultraviolet.png',
  knife: 'assets/cases/knife.png'
});
const caseArtwork = c => {
  const image = CASE_IMAGES[c.id];
  return image
    ? `<img src="${image}" alt="" aria-hidden="true" loading="lazy" decoding="async">`
    : caseArt(c.tint || '#f59e0b');
};

function viewCases() {
  if (V.case) return casePage(V.case);
  const winterCases = BASE_CASES.filter(c => c.exclusive && c.season === 'winter');
  const mainCases = BASE_CASES.filter(c => !c.exclusive);
  const caseCards = (cases, exclusive = false) => cases.map(c => `
    <div class="it case ${exclusive ? 'exclusive-case' : 'main-case'} pick" data-id="${c.id}" style="--c:${c.tint}">
      ${exclusive ? '<span class="exclusive-badge">LIMITED</span>' : ''}
      <div class="exclusive-art">${caseArtwork(c)}</div>
      <div class="exclusive-info">
        <b>${esc(c.name)}</b>
        ${coinPrice(c.price)}
      </div>
    </div>
  `).join('');
  view().innerHTML = `
    ${winterCases.length ? `<section class="exclusive-section">
      <div class="exclusive-heading">
        <div class="exclusive-kicker">❄ NEW YEAR SPECIAL ❄</div>
        <h2>НОВОГОДНИЙ ЭКСКЛЮЗИВ</h2>
        <p>Десять праздничных кейсов — от уютного Xmas до роскошного Champagne.</p>
      </div>
      <div class="grid big exclusive-grid">
        ${caseCards(winterCases, true)}
      </div>
    </section>` : ''}
    ${mainCases.length ? `<section class="main-case-section">
      <h2 class="main-case-heading">ОСНОВНЫЕ КЕЙСЫ</h2>
      <div class="grid big exclusive-grid">${caseCards(mainCases)}</div>
    </section>` : ''}`;
  $$('.case').forEach(el => el.onclick = () => {
    V.case = BASE_CASES.find(c => c.id === el.dataset.id);
    V.caseOpened = false;
    render();
  });
}

function buildStrip(el, c, win) {
  const items = Array.from({ length: 50 }, () => wpick(c.items));
  if (c.id === 'knife') {
    const previewKnives = c.items.filter(item =>
      item.shape === 'knife' && item.name !== win?.name
    );
    [4, 8, 12, 16, 20, 24, 28, 32, 36].forEach((slot, index) => {
      if (previewKnives[index]) items[slot] = previewKnives[index];
    });
  }
  if (win) items[42] = win;
  const h = items.map(item => card(item.r ? item : { ...item, r: rarOf(item.price, item.shape) })).join('');
  el.style.transition = 'none';
  el.style.transform = 'translateX(0)';
  el.innerHTML = h;
  el.offsetWidth;
}

function rouletteOffset(strip, jitter = 0, targetIndex = 42) {
  const firstCard = strip.firstElementChild;
  const cardWidth = firstCard.getBoundingClientRect().width;
  const marginRight = parseFloat(getComputedStyle(firstCard).marginRight) || 0;
  const viewportWidth = strip.parentElement.clientWidth;
  return -(targetIndex * (cardWidth + marginRight) + cardWidth / 2 - viewportWidth / 2 + jitter);
}

function casePage(c) {
  const tot = c.items.reduce((s, i) => s + i.w, 0);
  const totalCost = c.price * V.qty;
  const winterCase = c.season === 'winter';
  const ultravioletCase = c.season === 'ultraviolet';
  const knifeCase = c.season === 'knife';
  const pageClass = winterCase
    ? 'winter-case-page'
    : ultravioletCase
      ? 'ultraviolet-case-page'
      : knifeCase
        ? 'knife-case-page'
        : 'case-page';
  const groupedItems = new Map();
  for (const item of c.items) {
    const key = item.baseName || item.name;
    const group = groupedItems.get(key) || { item, chance: 0, weightedPrice: 0 };
    group.chance += item.w;
    group.weightedPrice += item.price * item.w;
    groupedItems.set(key, group);
  }
  const contents = [...groupedItems.values()]
    .sort((a, b) => a.chance - b.chance)
    .map(({ item, chance, weightedPrice }) => ({
      ...item,
      name: item.baseName || item.name,
      wear: null,
      price: weightedPrice / chance,
      chance
    }));
  const topThreeNames = new Set(
    c.items.slice().sort((a, b) => b.price - a.price).slice(0, 3).map(item => item.name)
  );
  view().innerHTML = `
    <section class="${pageClass}" style="--case-accent:${c.tint || '#f59e0b'};--case-button-text:${c.buttonText || '#15110c'}">
    ${winterCase ? '<div class="winter-case-banner"><span>❄</span><b>НОВОГОДНИЙ ЭКСКЛЮЗИВ</b><span>✦</span></div>' : ''}
    ${ultravioletCase ? '<div class="ultraviolet-case-banner"><span>✦</span><b>ULTRAVIOLET COLLECTION · 20 SKINS</b><span>✦</span></div>' : ''}
    <button class="ghost" id="back">← К кейсам</button>
    <h2>${esc(c.name)}</h2>
    ${V.caseOpened ? '' : `<div class="case-preview" id="casePreview"><div class="case-preview-art">${caseArtwork(c)}</div><span>Готов к открытию</span></div>`}
    <div class="rouls ${V.qty > 2 ? 'multi-roulette' : ''}" id="rouls" ${V.caseOpened ? '' : 'hidden'}>
      ${Array.from({ length: V.qty }, (_, i) => `<div class="roul"><div class="ptr"></div><div class="strip" id="strip${i}"></div></div>`).join('')}
    </div>
    <div class="row c">
      <div class="qty" id="qty">
        ${[1, 2, 3, 4, 5].map(q => `<button data-q="${q}" class="${V.qty === q ? 'on' : ''}">${q}</button>`).join('')}
      </div>
      <button class="btn big" id="open">Открыть ×${V.qty} за ${coinPrice(totalCost)}</button>
      <label class="chk"><input type="checkbox" id="noanim" ${V.noAnim ? 'checked' : ''}> Без анимации</label>
    </div>
    <h3>Содержимое и шансы</h3>
    <div class="grid case-items">
      ${contents.map(i => card(i, `<em class="chance-tag">${fmtPct(i.chance / tot * 100)}</em>`)).join('')}
    </div>
    </section>`;

  for (let i = 0; i < V.qty; i++) buildStrip($(`#strip${i}`), c);

  $('#back').onclick = () => {
    if (busy) return;
    V.case = null;
    V.caseOpened = false;
    render();
  };
  $('#noanim').onchange = e => { V.noAnim = e.target.checked; };
  $$('#qty button').forEach(b => b.onclick = () => {
    if (busy) return;
    V.qty = +b.dataset.q;
    casePage(c);
  });

  const openButton = $('#open');
  const originalOpenMarkup = openButton.innerHTML;
  const openCase = async () => {
    if (busy) return;
    const cost = c.price * V.qty;
    if (S.bal < cost) return toast('Недостаточно средств');
    const fast = $('#noanim').checked;
    const firstOpening = !V.caseOpened;
    busy = true;
    skipAnim = false;
    if (!fast) {
      openButton.textContent = 'Пропустить анимацию';
      openButton.classList.add('alt');
      openButton.onclick = () => { skipAnim = true; };
    }
    S.bal -= cost;
    save();
    syncBalanceDisplay();

    const wins = Array.from({ length: V.qty }, () => wpick(c.items));
    const jackpotWins = wins.map(item => topThreeNames.has(item.name));
    if (firstOpening) {
      V.caseOpened = true;
      const preview = $('#casePreview');
      if (preview && !fast) {
        preview.classList.add('case-fly-back');
        const flyEnd = Date.now() + 460;
        while (Date.now() < flyEnd && !skipAnim) await sleep(25);
      }
      if (preview) preview.remove();
      const roulettes = $('#rouls');
      roulettes.hidden = false;
      if (!fast && !skipAnim) {
        roulettes.classList.add('roulette-enter');
        const enterEnd = Date.now() + 220;
        while (Date.now() < enterEnd && !skipAnim) await sleep(25);
        roulettes.classList.remove('roulette-enter');
      }
    }

    if (!fast) {
      const dur = 4.8;
      wins.forEach((w, idx) => {
        const s = $(`#strip${idx}`);
        buildStrip(s, c, w);
        s.style.transition = `transform ${dur}s cubic-bezier(.12,.6,.1,1)`;
        const targetIndex = jackpotWins[idx] ? 43 : 42;
        const jitter = jackpotWins[idx] ? 0 : Math.random() * 60 - 30;
        s.style.transform = `translateX(${rouletteOffset(s, jitter, targetIndex)}px)`;
      });

      const end = Date.now() + dur * 1000 + 150;
      while (Date.now() < end && !skipAnim) {
        await sleep(50);
      }
      if (skipAnim) {
        wins.forEach((w, idx) => {
          const s = $(`#strip${idx}`);
          s.style.transition = 'none';
          s.style.transform = `translateX(${rouletteOffset(s)}px)`;
        });
      } else if (jackpotWins.some(Boolean)) {
        jackpotWins.forEach((isJackpot, idx) => {
          if (!isJackpot) return;
          const strip = $(`#strip${idx}`);
          strip.parentElement.classList.add('jackpot-charge');
        });
        const glowEnd = Date.now() + 2000;
        while (Date.now() < glowEnd && !skipAnim) {
          await sleep(50);
        }
        jackpotWins.forEach((isJackpot, idx) => {
          if (!isJackpot) return;
          const strip = $(`#strip${idx}`);
          strip.style.transition = skipAnim
            ? 'none'
            : 'transform 500ms cubic-bezier(.2,.8,.2,1)';
          strip.style.transform = `translateX(${rouletteOffset(strip)}px)`;
        });
        const settleEnd = Date.now() + 500;
        while (Date.now() < settleEnd && !skipAnim) {
          await sleep(25);
        }
        jackpotWins.forEach((isJackpot, idx) => {
          if (!isJackpot) return;
          const strip = $(`#strip${idx}`);
          strip.style.transition = 'none';
          strip.parentElement.classList.remove('jackpot-charge');
        });
        if (!skipAnim) await sleep(350);
      }
      openButton.innerHTML = originalOpenMarkup;
      openButton.classList.remove('alt');
      openButton.onclick = openCase;
    }

    const items = wins.map(w => mk(w));
    items.forEach(it => S.inv.push(it));
    markNewItems(items);
    save();
    busy = false;
    V.caseOpened = false;
    if (location.hash && location.hash !== '#cases') {
      V.case = null;
      render();
    } else {
      casePage(c);
    }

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
    $('#sl', m).onclick = () => confirmExpensiveAction(
      items,
      'продажа выпавших предметов',
      'Продать',
      () => {
        sell(items.map(x => x.uid));
        m.remove();
        toast('Продано на ' + fmt(sum));
      }
    );
  };
  openButton.onclick = openCase;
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
  document.body.classList.add('upgrade-spin-active');
  const tgt = U.tgt;
  const usedBal = U.addBal;
  S.bal -= usedBal;
  S.inv = S.inv.filter(i => !U.uids.includes(i.uid));
  save();
  syncBalanceDisplay();

  let orb = $('#orb');
  const gCh0 = greenChanceForStep(0);
  const ang0 = sectorAngles(ch, gCh0);
  const res0 = pickAngleForOutcome(ch, gCh0, ang0);

  await animateOrbit(orb, 1800 + res0.deg, 3600);

  if (res0.outcome === 'miss') {
    busy = false;
    document.body.classList.remove('upgrade-spin-active');
    U.uids = []; U.addBal = 0; U.tgt = null; U.search = '';
    modal(`<h3 class="lose" style="margin-top:0">Неудача</h3><p class="inline-price">Ставка сгорела: ${coinPrice(s)}</p>`);
    render();
    return;
  }

  let currentPrize = mk(tgt);
  let currentPrizeStored = false;
  const streakSteps = [];

  if (res0.outcome === 'green') {
    let step = 0;
    while (true) {
      const nextTgt = findUpgradeTarget(currentPrize.price, currentPrize.price * 2);
      if (!nextTgt) break;

      S.inv.push(currentPrize);
      currentPrizeStored = true;
      U.uids = [currentPrize.uid];
      U.addBal = 0;
      U.tgt = nextTgt;
      viewUp();
      orb = $('#orb');

      const stepGreenChance = greenChanceForStep(0);
      const x2Chance = Math.max(0.5, Math.min(UPGRADE_MAX_CHANCE - stepGreenChance, (currentPrize.price / nextTgt.price) * 95));
      const gPct = Math.min(stepGreenChance, Math.max(0.1, 95 - x2Chance));
      const sAng = sectorAngles(x2Chance, gPct);
      const sRes = pickAngleForOutcome(x2Chance, gPct, sAng);

      await animateOrbit(orb, 1440 + sRes.deg, 2200);

      if (sRes.outcome === 'yellow') {
        S.inv = S.inv.filter(item => item.uid !== currentPrize.uid);
        currentPrize = mk(nextTgt);
        S.inv.push(currentPrize);
        currentPrizeStored = true;
        streakSteps.push(`Шаг ${step + 1}: авто-x2 залетел → ${currentPrize.name} (${fmt(currentPrize.price)})`);
        break;
      } else if (sRes.outcome === 'green') {
        S.inv = S.inv.filter(item => item.uid !== currentPrize.uid);
        currentPrize = mk(nextTgt);
        currentPrizeStored = false;
        streakSteps.push(`Шаг ${step + 1} (зелёное ${fmtPct(gPct)}): авто-x2 → ${currentPrize.name} (${fmt(currentPrize.price)}), стрик продолжается!`);
        step++;
        continue;
      } else {
        streakSteps.push(`Шаг ${step + 1}: авто-x2 не зашёл — сохранён предыдущий дроп (${currentPrize.name}, ${fmt(currentPrize.price)})`);
        break;
      }
    }
  }

  if (!currentPrizeStored) S.inv.push(currentPrize);
  markNewItems([currentPrize]);
  save();
  busy = false;
  document.body.classList.remove('upgrade-spin-active');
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
      <div class="bulk-action-confirm" id="saConfirm" hidden>
        <span>Точно продать всё?</span>
        <button type="button" class="btn sell" id="saYes">Да</button>
        <button type="button" class="btn alt" id="saNo">Нет</button>
      </div>
      <button class="btn" id="up" ${sel.size >= 1 ? '' : 'disabled'}>В апгрейдер (${sel.size})</button>
    </div><br>
    <div class="grid">
      ${S.inv.length
        ? S.inv.slice().reverse().map(i => `
            <div class="inventory-entry">
              ${card(i, '', `pick ${sel.has(i.uid) ? 'sel' : ''}" data-u="${i.uid}`)}
              ${inventoryActions(i)}
            </div>
          `).join('')
        : '<div class="empty">Пока пусто. Откройте кейс.</div>'}
    </div>`;

  $$('[data-u]').forEach(e => e.onclick = () => {
    sel.has(e.dataset.u) ? sel.delete(e.dataset.u) : sel.add(e.dataset.u);
    viewInv();
  });
  $$('[data-item-sell]').forEach(button => button.onclick = event => {
    event.stopPropagation();
    const item = S.inv.find(i => i.uid === button.dataset.itemSell);
    if (!item) return;
    if (item.price >= EXPENSIVE_ITEM_CONFIRMATION_THRESHOLD) {
      const entry = button.closest('.inventory-entry');
      entry.querySelector('.item-actions').hidden = true;
      entry.querySelector('[data-action-confirm="sell"]').hidden = false;
      return;
    }
    toast('Продано на ' + fmt(sell([item.uid])));
    sel.delete(item.uid);
    viewInv();
  });
  $$('[data-inventory-answer="yes"]').forEach(button => button.onclick = event => {
    event.stopPropagation();
    const item = S.inv.find(i => i.uid === button.dataset.inventoryUid);
    if (!item) return;
    if (button.dataset.inventoryAction === 'sell') {
      toast('Продано на ' + fmt(sell([item.uid])));
    } else {
      removeFromInventory([item.uid]);
      toast('Предмет удалён без начисления монет');
    }
    sel.delete(item.uid);
    viewInv();
  });
  $$('[data-inventory-answer="no"]').forEach(button => button.onclick = event => {
    event.stopPropagation();
    const entry = button.closest('.inventory-entry');
    entry.querySelectorAll('.item-action-confirm').forEach(confirm => { confirm.hidden = true; });
    entry.querySelector('.item-actions').hidden = false;
  });
  $$('[data-item-withdraw]').forEach(button => button.onclick = event => {
    event.stopPropagation();
    const item = S.inv.find(i => i.uid === button.dataset.itemWithdraw);
    if (!item) return;
    if (item.price >= EXPENSIVE_ITEM_CONFIRMATION_THRESHOLD) {
      const entry = button.closest('.inventory-entry');
      entry.querySelector('.item-actions').hidden = true;
      entry.querySelector('[data-action-confirm="withdraw"]').hidden = false;
      return;
    }
    removeFromInventory([item.uid]);
    sel.delete(item.uid);
    viewInv();
    toast('Предмет удалён без начисления монет');
  });
  $('#ss').onclick = () => {
    const items = S.inv.filter(i => sel.has(i.uid));
    confirmExpensiveAction(items, 'продажа выбранных скинов', 'Продать', () => {
      toast('Продано на ' + fmt(sell(items.map(i => i.uid))));
      sel.clear();
      viewInv();
    });
  };
  let pendingSellAll = [];
  const confirmSellAll = () => {
    toast('Продано на ' + fmt(sell(pendingSellAll)));
    pendingSellAll = [];
    sel.clear();
    viewInv();
  };
  $('#sa').onclick = () => {
    const items = S.inv.slice();
    if (items.some(item => item.price >= EXPENSIVE_ITEM_CONFIRMATION_THRESHOLD)) {
      pendingSellAll = items.map(item => item.uid);
      $('#sa').hidden = true;
      $('#saConfirm').hidden = false;
      return;
    }
    pendingSellAll = items.map(item => item.uid);
    confirmSellAll();
  };
  $('#saYes').onclick = confirmSellAll;
  $('#saNo').onclick = () => {
    pendingSellAll = [];
    $('#saConfirm').hidden = true;
    $('#sa').hidden = false;
  };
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
  document.body.classList.toggle('ultraviolet-theme', V.case?.season === 'ultraviolet');
  document.body.classList.toggle('knife-theme', V.case?.season === 'knife');
  $$('#nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + k));
  save();
  syncBalanceDisplay();
  R[k]();
}
addEventListener('hashchange', () => {
  if (busy) return;
  V.case = null;
  V.caseOpened = false;
  render();
});

let savedAddSlider = 0;

function openBalanceEditorModal() {
  const selectedSkins = new Map();
  const skins = CATALOG.filter(item => item.shape !== 'sticker');
  const m = modal(`
    <h3 class="editor-title">Редактор демо-баланса</h3>
    <div class="editor-tabs" role="tablist" aria-label="Действия с балансом">
      <button type="button" class="on" role="tab" aria-selected="true" data-editor-tab="balance">Добавить баланс</button>
      <button type="button" role="tab" aria-selected="false" data-editor-tab="skin">Добавить скин</button>
    </div>
    <section class="editor-panel" data-editor-panel="balance">
      <p class="balance-summary">Текущий баланс: <b id="curBalLbl">${coinPrice(S.bal)}</b></p>
      <div class="presets amount-presets" aria-label="Быстро добавить баланс">
        <button type="button" data-add="1000">+ ${fmtNum(1000)}</button>
        <button type="button" data-add="10000">+ ${fmtNum(10000)}</button>
        <button type="button" data-add="50000">+ ${fmtNum(50000)}</button>
        <button type="button" data-add="100000">+ ${fmtNum(100000)}</button>
        <button type="button" data-add="1000000">+1м</button>
      </div>
      <div class="up-slider balance-slider">
        <div class="up-slider-top">
          <span>Ползунок добавления</span>
          <b id="nbSliderVal"><span class="inline-price">+ ${coinPrice(savedAddSlider)}</span></b>
        </div>
        <input id="nbRange" type="range" min="0" max="1000000" step="100" value="${savedAddSlider}">
      </div>
      <div class="row c"><button type="button" class="btn" id="applyBalance">Добавить</button></div>
    </section>
    <section class="editor-panel" data-editor-panel="skin" hidden>
      <label class="field-label" for="skinSearch">Найти скин по названию</label>
      <input id="skinSearch" type="search" autocomplete="off" placeholder="Например, AK-47 | Redline">
      <label class="field-label" for="skinSort">Сортировка</label>
      <select id="skinSort" aria-label="Сортировка скинов">
        <option value="name">По названию</option>
        <option value="price-asc">Сначала дешевле</option>
        <option value="price-desc">Сначала дороже</option>
      </select>
      <div class="skin-options" id="skinOptions" role="listbox" aria-label="Скины из каталога"></div>
      <div class="selected-skins" id="selectedSkins" aria-live="polite"></div>
      <div class="row c"><button type="button" class="btn" id="addSelectedSkins" disabled>Добавить выбранные</button></div>
    </section>`,
  { lockBg: true });

  const currentBalance = $('#curBalLbl', m);
  const range = $('#nbRange', m);
  const rangeLabel = $('#nbSliderVal', m);
  const applyAdd = amount => {
    const updatedBalance = S.bal + amount;
    if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(S.bal) ||
        !Number.isFinite(updatedBalance) || updatedBalance > Number.MAX_SAFE_INTEGER) {
      toast('Введите корректную сумму');
      return;
    }
    S.bal = updatedBalance;
    save();
    syncBalanceDisplay();
    currentBalance.innerHTML = coinPrice(S.bal);
    toast(`Добавлено +${fmt(amount)}`);
    if ((location.hash.slice(1) || 'cases') === 'upgrade') render();
  };

  $$('[data-add]', m).forEach(button => button.onclick = () => {
    applyAdd(+button.dataset.add);
  });

  range.oninput = () => {
    savedAddSlider = +range.value;
    rangeLabel.innerHTML = `<span class="inline-price">+ ${coinPrice(savedAddSlider)}</span>`;
  };
  $('#applyBalance', m).onclick = () => {
    if (+range.value <= 0) return toast('Выберите сумму ползунком');
    applyAdd(+range.value);
  };

  const options = $('#skinOptions', m);
  const selected = $('#selectedSkins', m);
  const search = $('#skinSearch', m);
  const sort = $('#skinSort', m);
  const addSelected = $('#addSelectedSkins', m);

  const renderSkinOptions = () => {
    const query = search.value.trim().toLocaleLowerCase();
    const matches = skins.filter(item => item.name.toLocaleLowerCase().includes(query));
    if (sort.value === 'price-asc') {
      matches.sort((a, b) => a.price - b.price || a.name.localeCompare(b.name));
    } else if (sort.value === 'price-desc') {
      matches.sort((a, b) => b.price - a.price || a.name.localeCompare(b.name));
    } else {
      matches.sort((a, b) => a.name.localeCompare(b.name));
    }
    const shown = matches.slice(0, 60);
    options.innerHTML = shown.length
      ? `${shown.map(item => `
          <button type="button" role="option" aria-selected="${selectedSkins.has(item.name)}"
            class="skin-option ${selectedSkins.has(item.name) ? 'selected' : ''}"
            data-skin-name="${esc(item.name)}"><span class="skin-option-name">${esc(item.name)}</span>${coinPrice(item.price)}</button>
        `).join('')}${matches.length > shown.length ? '<p class="search-hint">Показаны первые 60 результатов — уточните поиск.</p>' : ''}`
      : '<p class="search-hint">Подходящих скинов не найдено.</p>';
  };

  const renderSelectedSkins = () => {
    selected.innerHTML = selectedSkins.size
      ? `<p class="selected-skins-title">Выбрано: ${selectedSkins.size}</p>
        ${[...selectedSkins.values()].map(item => `
          <div class="selected-skin">
            <span class="selected-skin-name">${esc(item.name)}</span>
            ${coinPrice(item.price)}
            <button type="button" data-remove-skin="${esc(item.name)}" aria-label="Убрать ${esc(item.name)}">×</button>
          </div>
        `).join('')}`
      : '<p class="search-hint">Выберите один или несколько скинов.</p>';
    addSelected.disabled = selectedSkins.size === 0;
  };

  options.onclick = event => {
    const button = event.target.closest('[data-skin-name]');
    if (!button) return;
    const item = skins.find(skin => skin.name === button.dataset.skinName);
    if (!item) return;
    selectedSkins.has(item.name)
      ? selectedSkins.delete(item.name)
      : selectedSkins.set(item.name, item);
    renderSkinOptions();
    renderSelectedSkins();
  };
  selected.onclick = event => {
    const button = event.target.closest('[data-remove-skin]');
    if (!button) return;
    selectedSkins.delete(button.dataset.removeSkin);
    renderSkinOptions();
    renderSelectedSkins();
  };
  search.oninput = renderSkinOptions;
  sort.onchange = renderSkinOptions;
  renderSkinOptions();
  renderSelectedSkins();

  $$('[data-editor-tab]', m).forEach(tab => tab.onclick = () => {
    const activeTab = tab.dataset.editorTab;
    $$('[data-editor-tab]', m).forEach(candidate => {
      const active = candidate === tab;
      candidate.classList.toggle('on', active);
      candidate.setAttribute('aria-selected', String(active));
    });
    $$('[data-editor-panel]', m).forEach(panel => {
      panel.hidden = panel.dataset.editorPanel !== activeTab;
    });
  });

  addSelected.onclick = () => {
    if (!selectedSkins.size) return;
    const items = [...selectedSkins.values()].map(mk);
    S.inv.push(...items);
    markNewItems(items);
    save();
    m.remove();
    toast(`Добавлено скинов: ${items.length}`);
    render();
  };
}

function openPromoCodeModal() {
  const m = modal(`
    <h3 class="editor-title">Промокод</h3>
    <p class="modal-copy">Введи промокод, чтобы получить демо-монеты.</p>
    <label class="field-label" for="promoCode">Код</label>
    <input id="promoCode" type="text" autocomplete="off" placeholder="Введите промокод">
    <div class="row c"><button type="button" class="btn" id="applyPromo">Активировать</button></div>`);
  const input = $('#promoCode', m);
  const activate = () => {
    if (input.value.trim().toLocaleUpperCase() !== 'TIGERDROP') {
      toast('Промокод не найден');
      return;
    }
    if (!Number.isFinite(S.bal + 100) || S.bal + 100 > Number.MAX_SAFE_INTEGER) {
      toast('Баланс достиг максимального значения');
      return;
    }
    S.bal += 100;
    save();
    syncBalanceDisplay();
    input.value = '';
    toast('Промокод активирован: +100 монет');
    if ((location.hash.slice(1) || 'cases') === 'upgrade') render();
  };
  $('#applyPromo', m).onclick = activate;
  input.onkeydown = event => {
    if (event.key === 'Enter') activate();
  };
}

let balanceClickCount = 0;
let balanceClickStartedAt = 0;
const BALANCE_SECRET_CLICK_WINDOW = 2000;
if ($('#bal')) {
  $('#bal').onclick = () => {
    const now = Date.now();
    if (!balanceClickStartedAt || now - balanceClickStartedAt > BALANCE_SECRET_CLICK_WINDOW) {
      balanceClickCount = 0;
      balanceClickStartedAt = now;
    }
    balanceClickCount++;
    if (balanceClickCount >= 10) {
      balanceClickCount = 0;
      balanceClickStartedAt = 0;
      openBalanceEditorModal();
    }
  };
}

if ($('#plus')) {
  $('#plus').onclick = event => {
    event.stopPropagation();
    openPromoCodeModal();
  };
}

if ($('#reset')) {
  $('#reset').onclick = () => confirmDialog(
    'Сбросить демо-данные?',
    'Баланс, инвентарь и пользовательские кейсы будут удалены.',
    'Сбросить',
    () => {
      S = fresh();
      savedAddSlider = 0;
      sel.clear();
      U.uids = []; U.addBal = 0; U.tgt = null;
      V.case = null;
      V.caseOpened = false;
      save();
      render();
      toast('Демо-данные сброшены');
    }
  );
}
render();
if (typeof loadSkinImages === 'function') {
  loadSkinImages(() => {
    if (!busy) render();
  });
}
