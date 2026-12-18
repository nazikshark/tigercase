const P = {
  pistol: '<path d="M14 20h60v11H54l-4 18H35l3-18H14z"/><rect x="20" y="23" width="40" height="3" fill="#fff" opacity=".35"/>',
  rifle:  '<path d="M4 27h22l6-6h42v8h18v6H60l-4 7h-9l2-7H27l-7 9H9z"/><rect x="34" y="23" width="36" height="3" fill="#fff" opacity=".35"/>',
  knife:  '<path d="M12 48L64 8c9 6 15 15 20 26L30 54z"/><path d="M16 47L64 11" stroke="#fff" opacity=".45" stroke-width="2" fill="none"/><rect x="6" y="44" width="24" height="9" rx="3" transform="rotate(-32 18 48)" fill="#000" opacity=".5"/>',
  gloves: '<path d="M30 54V32l-7-11 5-3 7 9V10h5v17l3-17h5l-1 18 5-13 5 2-6 21 5 4-3 12z"/>',
  sticker: '<path d="M50 3 61 23 83 24 68 40 73 59 50 48 27 59 32 40 17 24 39 23z"/>'
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const art = (shape, c) => `<svg viewBox="0 0 100 62" fill="${c}" aria-hidden="true">${P[shape] || P.rifle}</svg>`;
const caseArt = c => `<svg viewBox="0 0 100 80" aria-hidden="true"><path d="M10 28l40-18 40 18v34L50 76 10 62z" fill="#171410" stroke="${c}" stroke-width="3"/><path d="M10 28l40 18 40-18M50 46v30" stroke="${c}" stroke-width="3" fill="none"/><circle cx="50" cy="46" r="6" fill="${c}"/></svg>`;

const SKIN_IMG_MAP = new Map();
let skinImgLoaded = false;
let skinImgPromise = null;

function normSkinKey(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/#[0-9a-zA-Z]+/g, '')
    .replace(/[^a-z0-9|]+/g, ' ')
    .replace(/\s*\|\s*/g, ' | ')
    .trim();
}

function findSkinImageUrl(name) {
  if (!name || !SKIN_IMG_MAP.size) return '';
  const exact = SKIN_IMG_MAP.get(String(name).toLowerCase().trim());
  if (exact) return exact;

  const norm = normSkinKey(name);
  if (SKIN_IMG_MAP.has(norm)) return SKIN_IMG_MAP.get(norm);

  const parts = norm.split(' | ');
  const weapon = parts[0] || '';
  const finish = parts[1] || '';
  if (weapon && finish) {
    for (const [k, url] of SKIN_IMG_MAP.entries()) {
      if (k.startsWith(weapon + ' | ') && k.includes(finish)) return url;
    }
  }
  return '';
}

function loadSkinImages(onReady) {
  if (skinImgLoaded) {
    if (typeof onReady === 'function') onReady();
    return Promise.resolve();
  }
  if (skinImgPromise) {
    return skinImgPromise.then(() => {
      if (typeof onReady === 'function') onReady();
    });
  }

  const url = 'https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en/skins.json';
  skinImgPromise = fetch(url)
    .then(r => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })
    .then(list => {
      if (Array.isArray(list)) {
        for (const row of list) {
          const img = row && row.image;
          if (!img) continue;
          if (row.name) SKIN_IMG_MAP.set(String(row.name).toLowerCase().trim(), img);
          const nk = normSkinKey(row.name);
          if (nk && !SKIN_IMG_MAP.has(nk)) SKIN_IMG_MAP.set(nk, img);
        }
      }
      skinImgLoaded = true;
      if (typeof onReady === 'function') onReady();
    })
    .catch(error => {
      skinImgLoaded = true;
      console.warn('Не удалось загрузить каталог изображений скинов:', error);
    });

  return skinImgPromise;
}

function itemVisual(item, color) {
  const fallbackSvg = art(item.shape, color);
  const imgUrl = item.image || findSkinImageUrl(item.imageName || item.baseName || item.name);
  if (!imgUrl) return fallbackSvg;
  const fallbackUrl = `data:image/svg+xml,${encodeURIComponent(fallbackSvg)}`;

  return `
    <img
      class="skin-pic"
      src="${esc(imgUrl)}"
      alt="${esc(item.name)}"
      data-fallback="${fallbackUrl}"
      loading="lazy"
      decoding="async"
      onerror="this.onerror=null;this.src=this.dataset.fallback"
    >`;
}
