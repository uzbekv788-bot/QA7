/* =========================================================
   Карта: официальная карта Леониды на 12 панелях бумаги (3 × 4)
   раскладывается при прокрутке.
   A — разворот колонок, B — разворот рядов, C — наклон в «макет»
   с тилт-шифт размытием и метками регионов. Нажатие открывает
   полноэкранную карту в 4K (viewer.js).
   ========================================================= */
const MapView = (() => {
  const sec = $('#map'), sticky = $('#mapSticky'), copy = $('#mapCopy'), stage = $('#mapStage'), tilt = $('#mapTilt'), shift = $('#mapShift'),
        cover = $('#mapCover'), pinsBox = $('#mapPins'), blurT = $('#blurTop'), blurB = $('#blurBot'), hintEl = $('#mapHint');
  const COLS = 3, ROWS = 4;
  let W = 1, H = 1, mw = 0, mh = 0, pw = 0, ph = 0, narrow = false, pinsShown = false, copyH = 0;

  /* панели: колонка содержит цепочку рядов и следующую колонку (шарниры вложены) */
  const cols = [], rows = [];
  let parent = shift;
  for (let c = 0; c < COLS; c++) {
    const col = document.createElement('div'); col.className = 'col';
    parent === shift ? shift.insertBefore(col, cover) : parent.appendChild(col);
    cols.push(col); rows[c] = [];
    let rp = col;
    for (let r = 0; r < ROWS; r++) {
      const row = document.createElement('div'); row.className = 'row';
      row.innerHTML = `<div class="face-f" style="background-position:${c / (COLS - 1) * 100}% ${r / (ROWS - 1) * 100}%"></div><div class="face-b"></div>`;
      rp.appendChild(row); rows[c].push(row); rp = row;
    }
    parent = col;
  }
  const faces = rows.map(rs => rs.map(r => r.firstElementChild));
  const flat = document.createElement('div'); flat.className = 'map-flat'; shift.insertBefore(flat, cover);
  let isFlat = null, warmed = '';

  /* метки регионов */
  const pins = REGIONS.map((g, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'pin'; b.dataset.region = g.id;
    b.style.setProperty('--px', g.at[0] * 100 + '%'); b.style.setProperty('--py', g.at[1] * 100 + '%');
    b.style.setProperty('--pc', `linear-gradient(135deg,${g.c[0]},${g.c[1]})`);
    b.setAttribute('aria-label', `${g.name} — подробнее о регионе`);
    b.innerHTML = `<span class="pin-in"><span class="pin-label"><i></i>${g.name}</span><span class="pin-stem"></span><span class="pin-dot"></span></span>`;
    b.addEventListener('click', () => UI.openRegion(g.id, b));
    pinsBox.appendChild(b);
    const s = new Spring(0, {eps: .002, onUpdate: v => { b.style.setProperty('--ps', Math.max(0, v).toFixed(4)); b.style.visibility = v < .01 ? 'hidden' : ''; }});
    b.style.visibility = 'hidden';
    return {b, s, i};
  });
  function showPins(on){
    if (on === pinsShown) return; pinsShown = on;
    pins.forEach(p => setTimeout(() => p.s.to(on ? 1 : 0, on ? {damping: .55, response: .5} : {damping: 1, response: .25}), on ? p.i * 70 : 0));
  }

  /* указатель слегка поворачивает макет */
  const ox = new Spring(0, {eps: .0005, onUpdate: () => Loop.mark(render)}), oy = new Spring(0, {eps: .0005, onUpdate: () => Loop.mark(render)});
  if (finePointer && !reduced) {
    sticky.addEventListener('pointermove', e => { ox.to((e.clientX / W - .5) * 2, {damping: 1, response: 1}); oy.to((e.clientY / H - .5) * 2, {damping: 1, response: 1}); });
    sticky.addEventListener('pointerleave', () => { ox.to(0); oy.to(0); });
  }

  function layout(){
    W = sticky.clientWidth || innerWidth; H = sticky.clientHeight || innerHeight; narrow = W <= 820;
    copyH = copy.offsetHeight;
    sticky.style.setProperty('--copy-h', copyH + 'px');
    const avail = H - navH() - H * .04 - copyH - 70;
    mw = Math.floor(Math.min(W * (narrow ? .92 : .84), avail * MAP_AR, 900) / COLS) * COLS;
    mh = Math.round(mw / MAP_AR); pw = mw / COLS; ph = mh / ROWS;
    stage.style.setProperty('--mw', mw + 'px'); stage.style.setProperty('--mh', mh + 'px');
    stage.style.setProperty('--pw', pw + 'px'); stage.style.setProperty('--ph', ph + 'px');
    Loop.mark(render);
  }

  const deg = Math.PI / 180;
  /* видимая длина «гармошки» из n панелей, где каждая вторая повёрнута (cos угла = c) */
  function span(n, p, c){ let x = 0, hi = 0; for (let i = 0; i < n; i++) { x += i % 2 ? p * c : p; hi = Math.max(hi, x); } return hi; }
  function render(){
    const r = sec.getBoundingClientRect();
    if (r.bottom <= 0 || r.top >= H) return;
    const t = reduced ? 1 : clamp(-r.top / Math.max(1, r.height - H), 0, 1);
    const A = sstep(.03, .26, t), B = sstep(.28, .48, t), C = sstep(.52, .68, t);
    const tc = 178 * (1 - A), tr = 178 * (1 - B), cc = Math.cos(tc * deg), cr = Math.cos(tr * deg);
    const nowFlat = A >= 1 && B >= 1;
    if (nowFlat !== isFlat) { isFlat = nowFlat; flat.style.display = nowFlat ? 'block' : 'none'; cols[0].style.visibility = nowFlat ? 'hidden' : ''; }
    if (!nowFlat) {
      for (let c = 1; c < COLS; c++) cols[c].style.transform = `rotateY(${(c % 2 ? -tc : tc).toFixed(2)}deg)`;
      for (let c = 0; c < COLS; c++) for (let k = 1; k < ROWS; k++) rows[c][k].style.transform = `rotateX(${(k % 2 ? tr : -tr).toFixed(2)}deg)`;
      /* бумага на сгибах темнеет */
      const sc = Math.sin(tc * deg) * .22, sr = Math.sin(tr * deg) * .2;
      for (let c = 0; c < COLS; c++) for (let k = 0; k < ROWS; k++) faces[c][k].style.setProperty('--sh', ((c % 2 ? sc : 0) + (k % 2 ? sr : 0)).toFixed(3));
    }
    /* центрирование: ширина и высота видимой части сложенной карты */
    const wNow = span(COLS, pw, cc), hNow = span(ROWS, ph, cr);
    shift.style.transform = `translate3d(${((mw - wNow) / 2).toFixed(2)}px,${((mh - hNow) / 2).toFixed(2)}px,0)`;
    cover.style.opacity = (1 - sstep(0, .14, A)).toFixed(3);
    cover.style.transform = `translateZ(${(16 + 40 * A).toFixed(1)}px)`;
    cover.style.visibility = A > .15 ? 'hidden' : '';
    /* наклон в макет */
    const pack = 1 - A, s = (1 + .45 * pack) * (1 + (narrow ? .3 : .4) * C);
    const T = narrow ? 34 : 44, rx = 14 * pack + T * C - oy.x * 4 * C, rz = -7 * pack + ox.x * 3 * C;
    tilt.style.transform = `translateY(${(-(narrow ? copyH * .5 + H * .07 : copyH * .6) * C).toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) scale(${s.toFixed(4)})`;
    tilt.style.setProperty('--tilt', (T * C - oy.x * 4 * C).toFixed(2) + 'deg');
    blurT.style.opacity = blurB.style.opacity = C.toFixed(3);
    copy.style.opacity = (1 - sstep(.1, .7, C)).toFixed(3);
    copy.style.transform = `translateY(${(-24 * sstep(.1, .7, C)).toFixed(1)}px)`;
    hintEl.style.opacity = C > .95 ? '1' : '0';
    hintEl.style.pointerEvents = C > .95 ? 'auto' : 'none';
    stage.classList.toggle('tilted', C > .6);
    if (C > .2 && warmed !== Theme.current) { warmed = Theme.current; MapImg.get(warmed, 'xl').catch(() => {}); }
    showPins(C > .6);
  }

  layout();
  let rT = 0;
  addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(layout, 120); });
  Frame.add(render);
  /* текстура рельефа готовится в фоне и не задерживает загрузку */
  const setTexture = t => MapImg.get(t, 's').then(url => { if (t !== Theme.current) return; stage.style.setProperty('--map-img', `url("${url}")`); stage.classList.add('ready'); }, e => console.error(e));
  const startTexture = () => setTexture(Theme.current);
  Theme.on(setTexture);
  /* карта целиком: кнопка в подсказке или нажатие на разложенную карту */
  $('#mvOpen').addEventListener('click', () => Viewer.open());
  stage.addEventListener('click', e => { if (stage.classList.contains('tilted') && !e.target.closest('.pin')) Viewer.open(); });
  if ('requestIdleCallback' in window) requestIdleCallback(startTexture, {timeout: 1200}); else setTimeout(startTexture, 300);
  return {layout, render};
})();
