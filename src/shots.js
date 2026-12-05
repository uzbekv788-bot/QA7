/* =========================================================
   Кадры из игры: официальные скриншоты Rockstar Games.
   Данные встроены в конец файла (#shotData) и превращаются
   в картинки только когда кадр вот-вот появится на экране.
   ========================================================= */
const Shots = (() => {
  let data = null;
  const urls = {};
  const ready = new Promise(r => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', r, {once: true}) : r());
  function url(n){
    if (!(n in urls)) {
      if (!data) { const el = document.getElementById('shotData'); try { data = el ? JSON.parse(el.textContent) : {}; } catch (_) { data = {}; } }
      urls[n] = data[n] ? b64url(data[n], 'image/webp') : '';
    }
    return urls[n];
  }
  /* подпись кадра: имя героя или название региона */
  const label = key => (byKey[key] || {}).name || '';
  const byKey = {};
  CH.forEach(c => byKey[c.id] = c); REGIONS.forEach(g => byKey[g.id] = g); byKey._heroes = {name: 'Герои'};
  const list = key => SHOT_PICK[key] || [];

  /* ленивая подгрузка: картинка получает src, когда до неё остаётся экран */
  const load = img => ready.then(() => { const u = url(img.dataset.src); if (u) img.src = u; img.removeAttribute('data-src'); });
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); load(e.target); } }), {rootMargin: '400px 400px'}) : null;
  function hydrate(root){ $$('img[data-src]', root).forEach(img => io ? io.observe(img) : load(img)); }

  const tile = (n, set, i, cap) => `<button type="button" class="shot" data-set="${set}" data-i="${i}" aria-label="${cap}: кадр ${i + 1} — открыть целиком"><img alt="" data-src="${n}" decoding="async"></button>`;
  /* лента кадров для досье и листа региона */
  function strip(key){
    const ns = list(key); if (!ns.length) return '';
    return `<div class="sh-sec">Кадры из игры</div><div class="shot-strip">${ns.map((n, i) => tile(n, key, i, label(key))).join('')}</div>`;
  }

  /* ---------- полноэкранный просмотр кадра ---------- */
  const lb = $('#lb'), lbImg = $('#lbImg'), lbCap = $('#lbCap'), lbX = $('#lbX'), lbPrev = $('#lbPrev'), lbNext = $('#lbNext');
  let cur = [], idx = 0, capText = '', isOpen = false, lastFocus = null;
  function show(){
    const n = cur[idx]; lbImg.classList.add('swap');
    ready.then(() => { const u = url(n); const im = new Image(); im.src = u;
      (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { if (cur[idx] !== n) return; lbImg.src = u; lbImg.classList.remove('swap'); }); });
    lbCap.textContent = `${capText} · ${idx + 1} из ${cur.length} · © Rockstar Games`;
    lbPrev.hidden = lbNext.hidden = cur.length < 2;
  }
  function open(set, i, from, ns){
    cur = ns || list(set); if (!cur.length) return;
    idx = clamp(i, 0, cur.length - 1); capText = label(set) || 'Леонида'; isOpen = true; lastFocus = from || document.activeElement;
    lb.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => lb.classList.add('on')));
    document.documentElement.classList.add('lb-lock'); scroller.lock(true);
    show(); lbX.focus({preventScroll: true});
  }
  function close(){
    if (!isOpen) return; isOpen = false; lb.classList.remove('on');
    document.documentElement.classList.remove('lb-lock');
    if (!$('#sheetRoot').classList.contains('on') && !document.documentElement.classList.contains('mv-lock')) scroller.lock(false);
    setTimeout(() => { if (!isOpen) { lb.hidden = true; lbImg.removeAttribute('src'); } }, reduced ? 0 : 320);
    if (lastFocus && lastFocus.focus) lastFocus.focus({preventScroll: true});
  }
  const step = d => { if (cur.length > 1) { idx = (idx + d + cur.length) % cur.length; show(); } };
  lbX.addEventListener('click', close);
  lbPrev.addEventListener('click', e => { e.stopPropagation(); step(-1); });
  lbNext.addEventListener('click', e => { e.stopPropagation(); step(1); });
  lb.addEventListener('click', e => { if (e.target === lb || e.target.classList.contains('lb-stage')) close(); });
  /* свайп влево-вправо листает кадры */
  let sx = 0, sy = 0, sid = null;
  lb.addEventListener('pointerdown', e => { sid = e.pointerId; sx = e.clientX; sy = e.clientY; });
  lb.addEventListener('pointerup', e => {
    if (e.pointerId !== sid) return; sid = null;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1);
  });
  /* перехват клавиш раньше листа и карты, чтобы Esc закрывал только кадр */
  addEventListener('keydown', e => {
    if (!isOpen) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); step(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); step(-1); }
    else if (e.key === 'Tab') {
      e.stopPropagation();
      const f = [lbPrev, lbNext, lbX].filter(b => !b.hidden), i = f.indexOf(document.activeElement);
      e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  }, true);
  /* нажатие на любой кадр открывает просмотр */
  document.addEventListener('click', e => {
    const b = e.target.closest('.shot[data-set]'); if (!b) return;
    const set = b.dataset.set, rail = set === '_rail';
    open(rail ? Rail.key() : set, +b.dataset.i, b, rail ? Rail.names() : null);
  });

  /* ---------- раздел «Леонида в кадре» ---------- */
  const Rail = (() => {
    const tabs = $('#shotTabs'), rail = $('#shotRail');
    let key = REGIONS[0].id, names = [];
    const sets = [...REGIONS.map(g => ({id: g.id, name: g.name})), {id: '_heroes', name: 'Герои'}];
    tabs.innerHTML = sets.map(s => `<button type="button" data-k="${s.id}" aria-pressed="${s.id === key}">${s.name}</button>`).join('');
    function render(){
      if (key === '_heroes') {
        const lim = UI.progress(), seen = new Set();
        names = []; CH.filter(c => c.ch <= lim).forEach(c => list(c.id).forEach(n => { if (!seen.has(n)) { seen.add(n); names.push(n); } }));
      } else names = list(key);
      const cap = key === '_heroes' ? 'Герои' : label(key);
      rail.innerHTML = names.map((n, i) => tile(n, '_rail', i, cap)).join('') || '<p class="shot-empty">Кадры героев откроются вместе с главами.</p>';
      rail.scrollLeft = 0; hydrate(rail);
    }
    tabs.addEventListener('click', e => {
      const b = e.target.closest('button[data-k]'); if (!b) return;
      key = b.dataset.k; $$('button', tabs).forEach(x => x.setAttribute('aria-pressed', String(x === b))); render();
    });
    const by = d => { const t = rail.querySelector('.shot'); rail.scrollBy({left: d * (t ? t.offsetWidth + 14 : 400), behavior: reduced ? 'auto' : 'smooth'}); };
    $('#shotPrev').addEventListener('click', () => by(-1));
    $('#shotNext').addEventListener('click', () => by(1));
    rail.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); by(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); by(-1); } });
    render();
    return {render, key: () => key, names: () => names, isHeroes: () => key === '_heroes'};
  })();

  return {url, strip, hydrate, open, Rail};
})();
