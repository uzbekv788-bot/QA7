/* =========================================================
   Карта: 12 панелей бумаги (4 × 3) раскладываются при прокрутке.
   A — разворот колонок, B — разворот рядов, C — наклон в «макет»
   с тилт-шифт размытием и метками регионов.
   ========================================================= */
const MapView = (() => {
  const sec = $('#map'), sticky = $('#mapSticky'), copy = $('#mapCopy'), stage = $('#mapStage'), tilt = $('#mapTilt'), shift = $('#mapShift'),
        cover = $('#mapCover'), pinsBox = $('#mapPins'), blurT = $('#blurTop'), blurB = $('#blurBot'), hintEl = $('#mapHint');
  const COLS = 4, ROWS = 3;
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
    mw = Math.floor(Math.min(W * (narrow ? .92 : .84), avail * 4 / 3, 1180) / 4) * 4;
    mh = mw * 3 / 4; pw = mw / 4; ph = mh / 3;
    stage.style.setProperty('--mw', mw + 'px'); stage.style.setProperty('--mh', mh + 'px');
    stage.style.setProperty('--pw', pw + 'px'); stage.style.setProperty('--ph', ph + 'px');
    Loop.mark(render);
  }

  const deg = Math.PI / 180;
  function render(){
    const r = sec.getBoundingClientRect();
    if (r.bottom <= 0 || r.top >= H) return;
    const t = reduced ? 1 : clamp(-r.top / Math.max(1, r.height - H), 0, 1);
    const A = sstep(.03, .26, t), B = sstep(.28, .48, t), C = sstep(.52, .68, t);
    const tc = 178 * (1 - A), tr = 178 * (1 - B), cc = Math.cos(tc * deg), cr = Math.cos(tr * deg);
    for (let c = 1; c < COLS; c++) cols[c].style.transform = `rotateY(${(c % 2 ? -tc : tc).toFixed(2)}deg)`;
    for (let c = 0; c < COLS; c++) for (let k = 1; k < ROWS; k++) rows[c][k].style.transform = `rotateX(${(k % 2 ? tr : -tr).toFixed(2)}deg)`;
    /* бумага на сгибах темнеет */
    const sc = Math.sin(tc * deg) * .22, sr = Math.sin(tr * deg) * .2;
    for (let c = 0; c < COLS; c++) for (let k = 0; k < ROWS; k++) faces[c][k].style.setProperty('--sh', ((c % 2 ? sc : 0) + (k % 2 ? sr : 0)).toFixed(3));
    /* центрирование: ширина и высота видимой части сложенной карты */
    const wNow = cc < 0 ? pw * (2 + cc) : pw * (2 + 2 * cc), hNow = ph * (2 + cr);
    shift.style.transform = `translate3d(${((mw - wNow) / 2).toFixed(2)}px,${((mh - hNow) / 2).toFixed(2)}px,0)`;
    cover.style.opacity = (1 - sstep(0, .14, A)).toFixed(3);
    cover.style.transform = `translateZ(${(16 + 40 * A).toFixed(1)}px)`;
    cover.style.visibility = A > .15 ? 'hidden' : '';
    /* наклон в макет */
    const pack = 1 - A, s = (1 + .45 * pack) * (1 + (narrow ? .06 : .3) * C);
    const rx = 14 * pack + 50 * C - oy.x * 4 * C, rz = -7 * pack + ox.x * 3 * C;
    tilt.style.transform = `translateY(${(-copyH * (narrow ? .5 : .6) * C).toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) scale(${s.toFixed(4)})`;
    tilt.style.setProperty('--tilt', (50 * C - oy.x * 4 * C).toFixed(2) + 'deg');
    blurT.style.opacity = blurB.style.opacity = C.toFixed(3);
    copy.style.opacity = (1 - sstep(.1, .7, C)).toFixed(3);
    copy.style.transform = `translateY(${(-24 * sstep(.1, .7, C)).toFixed(1)}px)`;
    hintEl.style.opacity = C > .95 ? '1' : '0';
    showPins(C > .6);
  }

  /* рельеф: генерируем кусками между кадрами, затем отдаём панелям */
  function generate(){
    const Wm = 800, Hm = 600, cv = document.createElement('canvas'); cv.width = Wm; cv.height = Hm;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(Wm, Hm), gen = mapGen(Wm, Hm, img.data);
    return new Promise(res => {
      const work = () => {
        const t0 = performance.now();
        while (performance.now() - t0 < 9) { if (gen.next().done) { finish(); return; } }
        requestAnimationFrame(work);
      };
      const finish = () => {
        ctx.putImageData(img, 0, 0); mapExtras(ctx, Wm, Hm);
        const apply = url => { stage.style.setProperty('--map-img', `url("${url}")`); res(); };
        if (cv.toBlob) cv.toBlob(b => apply(b ? URL.createObjectURL(b) : cv.toDataURL('image/jpeg', .9)), 'image/jpeg', .9);
        else apply(cv.toDataURL('image/jpeg', .9));
      };
      requestAnimationFrame(work);
    });
  }

  layout();
  let rT = 0;
  addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(layout, 120); });
  Frame.add(render);
  generate().then(() => Loader.step('map'), e => { console.error(e); Loader.step('map'); });
  return {layout, render};
})();
