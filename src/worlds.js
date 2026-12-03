/* =========================================================
   Миры: слои-иллюстрации, звёздные переходы, открытки
   Каждый следующий мир виден сквозь звезду-отверстие.
   Прокрутка раскрывает звезду, и мы «пролетаем» сквозь неё.
   ========================================================= */
const Worlds = (() => {
  const sec = $('#worlds'), sticky = $('#wSticky'), edge = $('#starEdge'), edgePath = $('#starPath'),
        hint = $('#enterHint'), dotsBox = $('#wDots'), nav = $('#nav');
  const N = WORLDS.length, RATIO = .46, IN = starIn(RATIO);
  let W = 1, H = 1, P = null, narrow = null, R0 = 28, zTop = 10, lastCur = -1;
  const onSpring = () => Loop.mark(render);
  const mx = new Spring(0, {damping: 1, response: .9, eps: .0005, onUpdate: onSpring});
  const my = new Spring(0, {damping: 1, response: .9, eps: .0005, onUpdate: onSpring});

  /* --- построение --- */
  const worlds = WORLDS.map((d, i) => {
    const el = document.createElement('div');
    el.className = 'world'; el.id = d.id; el.hidden = i > 1;
    el.setAttribute('role', 'group'); el.setAttribute('aria-label', d.label);
    const veil = document.createElement('div'); veil.className = 'w-veil'; el.appendChild(veil);
    const copy = document.createElement('div'); copy.className = 'w-copy'; copy.innerHTML = d.copy;
    el.appendChild(copy);
    const cards = d.cards.map((c, j) => {
      const card = document.createElement('div');
      card.className = 'pcard'; card.tabIndex = 0; card.setAttribute('role', 'button');
      card.setAttribute('aria-label', `Открытка «${c.name}». Нажмите, чтобы перевернуть; можно перетащить`);
      card.innerHTML = `<div class="pc-in">
        <div class="pc-face pc-front">${postcardSVG(c, d.id + 'c' + j)}<b><small>Привет из</small>${c.name}</b></div>
        <div class="pc-face pc-back"><p>${c.back}</p><i aria-hidden="true">★</i></div></div>`;
      el.appendChild(card);
      const o = {el: card, inner: card.firstElementChild, d: c, cx: 0, cy: 0,
        dx: new Spring(0, {onUpdate: onSpring}), dy: new Spring(0, {onUpdate: onSpring}),
        rot: new Spring(0, {eps: .01, onUpdate: onSpring}), press: new Spring(1, {eps: .0005, onUpdate: onSpring}),
        flip: new Spring(0, {eps: .05, onUpdate: onSpring})};
      bindCard(o);
      return o;
    });
    sticky.insertBefore(el, edge);
    return {el, copy, cards, layers: [], dark: false, d};
  });

  function buildArt(){
    const VW = P ? 700 : 1600;
    worlds.forEach((w, i) => {
      const art = worldArt(i, VW);
      w.layers.forEach(l => l.el.remove());
      const sky = document.createElement('div'); sky.className = 'ly ly-sky'; sky.style.background = art.sky;
      w.el.style.background = art.sky;
      const layers = [{el: sky, depth: .04}];
      art.layers.forEach(([depth, inner]) => {
        const ly = document.createElement('div'); ly.className = 'ly';
        ly.innerHTML = `<svg viewBox="0 0 ${VW} 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${inner}</svg>`;
        layers.push({el: ly, depth});
      });
      layers.slice().reverse().forEach(l => w.el.insertBefore(l.el, w.el.firstChild));
      w.layers = layers; w.dark = !!art.dark;
      w.el.classList.toggle('dark', w.dark);
    });
  }

  /* --- точки навигации по мирам --- */
  dotsBox.innerHTML = WORLDS.map((w, i) => `<button type="button" aria-label="${w.label}"><span>${w.label}</span><i></i></button>`).join('');
  const dots = $$('button', dotsBox);
  const worldY = k => { const r = sec.getBoundingClientRect(); return r.top + scrollY + Math.min(1, (k + .05) / (N - 1)) * (r.height - H); };
  dots.forEach((b, k) => b.addEventListener('click', () => scroller.to(worldY(k))));

  /* --- раскладка --- */
  function starAt(k){ const s = narrow ? WORLDS[k].starP : WORLDS[k].star; return [s[0] * W, s[1] * H]; }
  function layout(){
    W = sticky.clientWidth || innerWidth; H = sticky.clientHeight || innerHeight;
    const nP = W / H < 1.1, nN = W <= 820;
    if (nP !== P) { P = nP; buildArt(); }
    if (nN !== narrow) {
      narrow = nN;
      worlds.forEach(w => w.cards.forEach(c => { c.el.style.setProperty('--x', (narrow ? c.d.xm : c.d.x) + '%'); c.el.style.setProperty('--y', (narrow ? c.d.ym : c.d.y) + '%'); }));
    }
    R0 = clamp(Math.min(W, H) * .045, 24, 42);
    worlds.forEach(w => w.cards.forEach(c => { c.cx = c.el.offsetLeft + c.el.offsetWidth / 2; c.cy = c.el.offsetTop + c.el.offsetHeight / 2; }));
    edge.setAttribute('viewBox', `0 0 ${W} ${H}`); edge.style.width = W + 'px'; edge.style.height = H + 'px';
    hint.style.left = '0'; hint.style.top = '0';
    Loop.mark(render);
  }

  /* --- открытки: перетаскивание со скоростью и пружиной, переворот по нажатию --- */
  function bindCard(c){
    const vx = velocityTracker(), vy = velocityTracker();
    let id = null, x0 = 0, y0 = 0, sx = 0, sy = 0, drag = false;
    const flip = () => c.flip.to(c.flip.target > 90 ? 0 : 180, {damping: .7, response: .6});
    c.el.addEventListener('pointerdown', e => {
      if (e.button) return;
      id = e.pointerId; c.el.setPointerCapture(id);
      x0 = e.clientX; y0 = e.clientY; sx = c.dx.x; sy = c.dy.x; drag = false;
      c.dx.stop(); c.dy.stop(); vx.reset(); vy.reset(); vx.add(sx); vy.add(sy);
      c.press.to(1.05, {damping: .7, response: .28});
      c.el.style.zIndex = ++zTop;
    });
    c.el.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      const ddx = e.clientX - x0, ddy = e.clientY - y0;
      if (!drag && Math.hypot(ddx, ddy) > 6) drag = true;
      if (!drag) return;
      c.dx.jump(sx + ddx); c.dy.jump(sy + ddy); vx.add(c.dx.x); vy.add(c.dy.x);
      c.rot.to(clamp(vx.get() / 90, -14, 14), {damping: .8, response: .25});
    });
    const end = (e, tap) => {
      if (e.pointerId !== id) return; id = null;
      c.press.to(1, {damping: .6, response: .4});
      if (drag) {
        c.dx.to(0, {damping: .6, response: .55, velocity: vx.get()});
        c.dy.to(0, {damping: .6, response: .55, velocity: vy.get()});
        c.rot.to(0, {damping: .5, response: .5});
      } else if (tap) flip();
    };
    c.el.addEventListener('pointerup', e => end(e, true));
    c.el.addEventListener('pointercancel', e => end(e, false));
    c.el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
  }

  /* --- параллакс от указателя --- */
  if (finePointer && !reduced) {
    sticky.addEventListener('pointermove', e => { mx.to((e.clientX / W - .5) * 2, {damping: 1, response: .9}); my.to((e.clientY / H - .5) * 2, {damping: 1, response: .9}); });
    sticky.addEventListener('pointerleave', () => { mx.to(0); my.to(0); });
  }

  /* --- кадр --- */
  const tf = (tx, ty, s) => `translate3d(${tx.toFixed(2)}px,${ty.toFixed(2)}px,0) scale(${s.toFixed(4)})`;
  function paintWorld(w, s, ox, oy, copyA, copyY){
    const px = mx.x, py = my.x, org = `${(ox / W * 100).toFixed(2)}% ${(oy / H * 100).toFixed(2)}%`;
    for (const l of w.layers) {
      const ls = 1 + (s - 1) * (l.depth / .9);
      l.el.style.transformOrigin = org;
      l.el.style.transform = tf(-px * l.depth * 26, -py * l.depth * 12, ls);
    }
    w.copy.style.opacity = copyA.toFixed(3);
    w.copy.style.transform = `translate3d(${(px * -6).toFixed(2)}px,${(copyY - py * 3).toFixed(2)}px,0)`;
    w.copy.style.visibility = copyA < .02 ? 'hidden' : '';
    for (const c of w.cards) {
      const cs = 1 + (s - 1) * 1.1;
      const tx = (cs - 1) * (c.cx - ox) + c.dx.x - px * 30, ty = (cs - 1) * (c.cy - oy) + c.dy.x - py * 14;
      c.el.style.transform = `translate3d(${tx.toFixed(2)}px,${ty.toFixed(2)}px,0) rotate(${(c.d.r + c.rot.x).toFixed(2)}deg) scale(${(cs * c.press.x).toFixed(4)})`;
      c.inner.style.transform = `rotateY(${c.flip.x.toFixed(2)}deg)`;
    }
  }
  function starPoly(cx, cy, R, rot){ return starPts(cx, cy, R, rot, RATIO); }

  function render(){
    const r = sec.getBoundingClientRect();
    const span = Math.max(1, r.height - H);
    const t = clamp(-r.top / span, 0, 1);
    const ps = [1];
    for (let k = 1; k < N; k++) ps.push(sstep(.25, .85, t * (N - 1) - (k - 1)));
    let ks = N; for (let k = 1; k < N; k++) if (ps[k] < 1) { ks = k; break; }
    const p = ks < N ? ps[ks] : 1;
    const cur = ks < N ? (p > .5 ? ks : ks - 1) : N - 1;

    /* навигация: тёмная на тёмных мирах, точки — только в пределах миров */
    const over = r.top <= 1 && r.bottom > navH();
    nav.dataset.theme = over && worlds[cur].dark ? 'dark' : 'light';
    const dotsOn = r.bottom > H * .5 && !reduced;
    dotsBox.style.opacity = dotsOn ? '1' : '0'; dotsBox.style.pointerEvents = dotsOn ? '' : 'none';
    if (cur !== lastCur) { lastCur = cur; dots.forEach((b, k) => { b.classList.toggle('on', k === cur); b.setAttribute('aria-current', k === cur ? 'true' : 'false'); }); }

    if (reduced || r.bottom <= 0 || r.top >= H) return;

    const base = worlds[ks - 1], top = ks < N ? worlds[ks] : null;
    worlds.forEach((w, i) => { const show = i === ks - 1 || i === ks; if (w.el.hidden === show) w.el.hidden = !show; });
    const [sx, sy] = top ? starAt(ks) : [W / 2, H / 2];

    /* базовый мир: приближается, пока мы пролетаем сквозь звезду */
    base.el.style.clipPath = 'none';
    const pb = top ? p : 0;
    paintWorld(base, 1 + .22 * pb, sx, sy, 1 - sstep(0, .35, pb), -24 * sstep(0, .35, pb));

    if (!top) { edge.style.opacity = '0'; hint.style.opacity = '0'; return; }

    /* звезда: дышит в покое, раскрывается по прокрутке */
    const breathe = p === 0 ? Math.sin(performance.now() / 1000 * 2.2) * .06 : 0;
    const far = Math.max(Math.hypot(sx, sy), Math.hypot(W - sx, sy), Math.hypot(sx, H - sy), Math.hypot(W - sx, H - sy));
    const Rmax = far / IN * 1.03;
    const R = R0 * (1 + breathe) + (Rmax - R0) * Math.pow(p, 2.2);
    const rot = -Math.PI / 2 + (-18 + 30 * p) * Math.PI / 180;
    const pts = starPoly(sx, sy, R, rot);
    top.el.style.clipPath = `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`;
    const e = sstep(.55, 1, p);
    paintWorld(top, 1 + .3 * (1 - p), sx, sy, e, 24 * (1 - e));

    edgePath.setAttribute('d', 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z');
    edge.style.opacity = (1 - sstep(.04, .45, p)).toFixed(3);
    hint.style.opacity = (1 - sstep(0, .06, p)).toFixed(3);
    hint.style.color = base.dark ? 'rgba(255,255,255,.85)' : '';
    hint.style.transform = `translate(${sx.toFixed(1)}px,${(sy + R + 14).toFixed(1)}px) translate(-50%,0)`;
    if (p === 0) Loop.mark(render);
  }

  layout();
  let rT = 0;
  addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(layout, 120); Loop.mark(render); });
  Frame.add(render);
  return {layout, render};
})();
Loader.step('worlds');
