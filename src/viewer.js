/* =========================================================
   Полноэкранная карта в 4K: перетаскивание с инерцией,
   масштаб колесом, щипком и двойным касанием, метки регионов.
   ========================================================= */
const Viewer = (() => {
  const mv = $('#mv'), port = $('#mvPort'), img = $('#mvImg'), map = img, pinsBox = $('#mvPins'), tip = $('#mvTip');
  let VW = 1, VH = 1, bw = 1, bh = 1, maxS = 4, isOpen = false, lastFocus = null, shown = '';
  const minS = 1, st = {x: 0, y: 0, s: 1};

  const pins = REGIONS.map(g => {
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'mv-pin'; el.dataset.region = g.id;
    el.style.setProperty('--pc', `linear-gradient(135deg,${g.c[0]},${g.c[1]})`);
    el.setAttribute('aria-label', `${g.name} — подробнее о регионе`);
    el.innerHTML = `<span class="mv-pin-in"><span class="pin-label"><i></i>${g.name}</span><span class="pin-stem"></span><span class="pin-dot"></span></span>`;
    el.addEventListener('click', () => UI.openRegion(g.id, el));
    pinsBox.appendChild(el);
    return {el, fx: g.at[0], fy: g.at[1]};
  });

  function paint(){
    map.style.transform = `translate3d(${st.x.toFixed(2)}px,${st.y.toFixed(2)}px,0) scale(${st.s.toFixed(4)})`;
    const w = bw * st.s, h = bh * st.s;
    pins.forEach(p => p.el.style.transform = `translate3d(${(st.x + p.fx * w).toFixed(1)}px,${(st.y + p.fy * h).toFixed(1)}px,0)`);
  }
  const sync = () => { st.x = sx.x; st.y = sy.x; st.s = ss.x; paint(); };
  const onU = () => Loop.mark(sync);
  const sx = new Spring(0, {eps: .05, onUpdate: onU}), sy = new Spring(0, {eps: .05, onUpdate: onU}), ss = new Spring(1, {eps: .0005, onUpdate: onU});
  const stopAll = () => { sx.stop(); sy.stop(); ss.stop(); };

  function bounds(s){
    const w = bw * s, h = bh * s;
    return [w <= VW ? (VW - w) / 2 : VW - w, w <= VW ? (VW - w) / 2 : 0, h <= VH ? (VH - h) / 2 : VH - h, h <= VH ? (VH - h) / 2 : 0];
  }
  const clampS = s => clamp(s, minS, maxS);
  function anim(x, y, s, {vx = 0, vy = 0, response = .5} = {}){
    sx.x = st.x; sy.x = st.y; ss.x = st.s; ss.v = 0;
    sx.to(x, {damping: 1, response, velocity: vx}); sy.to(y, {damping: 1, response, velocity: vy}); ss.to(s, {damping: 1, response});
  }
  function zoomAt(cx, cy, ns, o){
    ns = clampS(ns);
    const [x0, x1, y0, y1] = bounds(ns);
    anim(clamp(cx - (cx - st.x) * ns / st.s, x0, x1), clamp(cy - (cy - st.y) * ns / st.s, y0, y1), ns, o);
  }
  function settle(vx = 0, vy = 0){
    const s = clampS(st.s);
    let x = st.x, y = st.y;
    if (s !== st.s) { const cx = VW / 2, cy = VH / 2; x = cx - (cx - x) * s / st.s; y = cy - (cy - y) * s / st.s; }
    const [x0, x1, y0, y1] = bounds(s);
    anim(clamp(x + project(vx, .995), x0, x1), clamp(y + project(vy, .995), y0, y1), s, {vx, vy, response: .55});
  }

  function layout(reset){
    VW = port.clientWidth || innerWidth; VH = port.clientHeight || innerHeight;
    bw = Math.min(VW, VH * MAP_AR); bh = bw / MAP_AR;
    map.style.width = bw + 'px'; map.style.height = bh + 'px';
    /* предел — чуть больше родного разрешения 4K-карты */
    maxS = Math.max(4, MAP_W / bw * 1.25 / Math.min(devicePixelRatio || 1, 2));
    if (reset) {
      const s = 1;
      const [x0, x1, y0, y1] = bounds(s);
      stopAll(); st.s = s; st.x = clamp(VW / 2 - bw * s * .5, x0, x1); st.y = clamp(VH / 2 - bh * s * .5, y0, y1);
    }
    paint();
  }

  /* жесты: один палец двигает, два — масштабируют вокруг точки между ними */
  const ptrs = new Map(), vtx = velocityTracker(), vty = velocityTracker();
  let g = null, moved = false, tapT = 0, tapX = 0, tapY = 0;
  const mid = () => { const p = [...ptrs.values()]; return p.reduce((a, q) => ({x: a.x + q.x / p.length, y: a.y + q.y / p.length}), {x: 0, y: 0}); };
  const spread = () => { const p = [...ptrs.values()]; return p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0; };
  function begin(){ const c = mid(); g = {cx: c.x, cy: c.y, d: spread(), x: st.x, y: st.y, s: st.s}; vtx.reset(); vty.reset(); }
  port.addEventListener('pointerdown', e => {
    if (e.button > 0 || e.target.closest('.mv-pin')) return;
    port.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, {x: e.clientX, y: e.clientY});
    stopAll(); if (ptrs.size === 1) moved = false; begin();
    tip.classList.add('gone');
  });
  port.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, {x: e.clientX, y: e.clientY});
    const c = mid();
    let s = g.s;
    if (ptrs.size > 1 && g.d > 0) {
      s = g.s * spread() / g.d;
      if (s > maxS) s = maxS * Math.pow(s / maxS, .3); else if (s < minS) s = minS * Math.pow(s / minS, .3);
    }
    let x = c.x - (g.cx - g.x) * s / g.s, y = c.y - (g.cy - g.y) * s / g.s;
    const [x0, x1, y0, y1] = bounds(s);
    x = x < x0 ? x0 + rubber(x - x0, VW) : x > x1 ? x1 + rubber(x - x1, VW) : x;
    y = y < y0 ? y0 + rubber(y - y0, VH) : y > y1 ? y1 + rubber(y - y1, VH) : y;
    if (Math.hypot(c.x - g.cx, c.y - g.cy) > 5 || ptrs.size > 1) moved = true;
    st.x = x; st.y = y; st.s = s; vtx.add(c.x); vty.add(c.y);
    Loop.mark(paint);
  });
  const end = e => {
    if (!ptrs.delete(e.pointerId)) return;
    if (ptrs.size) { begin(); return; }
    if (!moved) {
      const now = performance.now();
      if (now - tapT < 320 && Math.hypot(e.clientX - tapX, e.clientY - tapY) < 30) { tapT = 0; zoomAt(e.clientX, e.clientY, st.s >= maxS * .95 ? minS : st.s * 2.2); return; }
      tapT = now; tapX = e.clientX; tapY = e.clientY;
    }
    settle(moved ? vtx.get() : 0, moved ? vty.get() : 0);
  };
  port.addEventListener('pointerup', end);
  port.addEventListener('pointercancel', end);

  /* колесо и щипок трекпада */
  let wS = 1, wT = 0;
  port.addEventListener('wheel', e => {
    e.preventDefault(); e.stopPropagation();
    const d = e.deltaY * (e.deltaMode === 1 ? 36 : e.deltaMode === 2 ? VH : 1);
    const now = performance.now();
    wS = clampS((now - wT < 220 ? wS : st.s) * Math.exp(-d * (e.ctrlKey ? .011 : .0022))); wT = now;
    zoomAt(e.clientX, e.clientY, wS, {response: .3});
    tip.classList.add('gone');
  }, {passive: false});

  const zoomBy = k => zoomAt(VW / 2, VH / 2, st.s * k);
  $('#mvIn').addEventListener('click', () => zoomBy(1.8));
  $('#mvOut').addEventListener('click', () => zoomBy(1 / 1.8));
  $('#mvX').addEventListener('click', () => close());
  /* клавиши работают, даже если фокус ушёл с кнопок (после касания карты) */
  document.addEventListener('keydown', e => {
    if (!isOpen || $('#sheetRoot').classList.contains('on')) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key === '+' || e.key === '=') zoomBy(1.6);
    else if (e.key === '-' || e.key === '_') zoomBy(1 / 1.6);
    else if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      const dx = e.key === 'ArrowLeft' ? 160 : e.key === 'ArrowRight' ? -160 : 0, dy = e.key === 'ArrowUp' ? 160 : e.key === 'ArrowDown' ? -160 : 0;
      const [x0, x1, y0, y1] = bounds(st.s); anim(clamp(st.x + dx, x0, x1), clamp(st.y + dy, y0, y1), st.s, {response: .4});
    } else if (e.key === 'Tab') {
      const f = $$('button', mv).filter(b => b.offsetParent !== null), i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (i < 0 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
    }
  });

  /* сначала мгновенно — уже готовая малая текстура, затем подменяется декодированной 4K */
  let xlShown = '';
  function showImg(){
    const t = Theme.current;
    const put = (url, xl) => {
      if (Theme.current !== t || shown === url || (!xl && xlShown === t)) return;
      shown = url; xlShown = xl ? t : ''; img.src = url;
    };
    MapImg.get(t, 's').then(url => put(url, false), e => console.error(e));
    MapImg.get(t, 'xl').then(url => put(url, true), e => console.error(e));
  }
  Theme.on(() => { if (isOpen) showImg(); });
  addEventListener('resize', () => { if (isOpen) { layout(false); settle(); } });

  function open(){
    if (isOpen) return; isOpen = true; lastFocus = document.activeElement;
    mv.hidden = false; tip.classList.remove('gone');
    document.documentElement.classList.add('mv-lock'); scroller.lock(true);
    showImg(); layout(true);
    requestAnimationFrame(() => requestAnimationFrame(() => mv.classList.add('on')));
    $('#mvX').focus({preventScroll: true});
  }
  function close(){
    if (!isOpen) return; isOpen = false;
    mv.classList.remove('on'); ptrs.clear();
    document.documentElement.classList.remove('mv-lock'); scroller.lock(false);
    setTimeout(() => { if (!isOpen) mv.hidden = true; }, reduced ? 0 : 450);
    if (lastFocus && lastFocus.focus) lastFocus.focus({preventScroll: true});
  }
  return {open, close};
})();
