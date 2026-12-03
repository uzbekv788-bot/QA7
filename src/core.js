/* =========================================================
   Ядро: утилиты, пружины, загрузчик, прокрутка
   ========================================================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(pointer: fine)').matches;
if (reduced) document.documentElement.classList.add('reduced');
const roman = ['0', 'I', 'II', 'III'];
/* встроенные в файл картинки (base64) превращаются в лёгкие blob:-ссылки */
function b64url(b64, type){
  const bin = atob(b64), n = bin.length, u8 = new Uint8Array(n);
  for (let i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([u8], {type}));
}

/* Пружина: два параметра — демпфирование (1 — без перелёта) и отклик (сек.) */
const Loop = {
  set: new Set(), dirty: new Set(), raf: 0, last: 0,
  kick(){ if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(Loop.tick); } },
  add(s){ this.set.add(s); this.kick(); },
  /* отрисовать один раз в ближайшем кадре — после шага всех пружин */
  mark(fn){ this.dirty.add(fn); this.kick(); },
  tick(now){
    const dt = Math.min((now - Loop.last) / 1000, 1 / 30); Loop.last = now;
    for (const s of [...Loop.set]) if (!s.step(dt)) { Loop.set.delete(s); const cb = s.onRest; s.onRest = null; cb && cb(); }
    const d = [...Loop.dirty]; Loop.dirty.clear(); d.forEach(f => f());
    Loop.raf = (Loop.set.size || Loop.dirty.size) ? requestAnimationFrame(Loop.tick) : 0;
  }
};
class Spring {
  constructor(x = 0, {damping = 1, response = .4, eps = .01, onUpdate = null} = {}){
    this.x = x; this.v = 0; this.target = x; this.eps = eps; this.onUpdate = onUpdate; this.onRest = null; this.cfg(damping, response);
  }
  cfg(d, r){ this.k = Math.pow(2 * Math.PI / r, 2); this.c = 4 * Math.PI * d / r; return this; }
  to(t, o = {}){
    if (o.damping != null) this.cfg(o.damping, o.response ?? .4);
    if (o.velocity != null) this.v = o.velocity;
    this.target = t; this.onRest = o.onRest || null;
    if (reduced && !o.force) { this.jump(t); const cb = this.onRest; this.onRest = null; cb && cb(); return this; }
    Loop.add(this); return this;
  }
  jump(x){ this.x = this.target = x; this.v = 0; Loop.set.delete(this); this.onUpdate && this.onUpdate(x); return this; }
  stop(){ Loop.set.delete(this); this.v = 0; return this; }
  step(dt){
    for (let t = dt; t > 0; t -= 1 / 240) { const h = Math.min(t, 1 / 240); this.v += (-this.k * (this.x - this.target) - this.c * this.v) * h; this.x += this.v * h; }
    const rest = Math.abs(this.v) < this.eps * 10 && Math.abs(this.x - this.target) < this.eps;
    if (rest) { this.x = this.target; this.v = 0; }
    this.onUpdate && this.onUpdate(this.x);
    return !rest;
  }
}
/* Отслеживание скорости жеста по последним 100 мс */
function velocityTracker(){
  let pts = [];
  return {
    reset(){ pts = []; },
    add(v){ const t = performance.now(); pts.push([t, v]); while (pts.length > 2 && t - pts[0][0] > 100) pts.shift(); },
    get(){ if (pts.length < 2) return 0; const [t0, v0] = pts[0], [t1, v1] = pts[pts.length - 1]; return t1 > t0 ? (v1 - v0) / ((t1 - t0) / 1000) : 0; }
  };
}
/* Проекция инерции, как в iOS: d = 0.998 */
const project = (v, d = .998) => (v / 1000) * d / (1 - d);
/* «Резиновая» граница */
const rubber = (over, dim, c = .55) => (over * dim * c) / (dim + c * Math.abs(over));

/* Звезда */
function starPts(cx, cy, R, rot = -Math.PI / 2, ratio = .48){
  const p = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? R * ratio : R, a = rot + i * Math.PI / 5; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return p;
}
/* радиус вписанной окружности звезды (в долях R): чтобы звезда точно закрыла экран */
const starIn = (ratio = .48) => { const a = Math.PI / 5, dx = ratio * Math.cos(a) - 1, dy = ratio * Math.sin(a); return Math.abs(dy) / Math.hypot(dx, dy); };
function starPath(ctx, cx, cy, R, rot){ const p = starPts(cx, cy, R, rot); ctx.moveTo(p[0][0], p[0][1]); for (let i = 1; i < 10; i++) ctx.lineTo(p[i][0], p[i][1]); ctx.closePath(); }

/* =========================================================
   Загрузчик: шесть звёзд — настоящий индикатор загрузки.
   Каждая загорается, когда готова очередная шестая часть сайта.
   Последняя звезда становится отверстием, сквозь которое виден сайт.
   ========================================================= */
const Loader = (() => {
  const cv = $('#loader'), label = $('#loader-label'), ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, done = 0, exiting = false, finished = false, resolveDone, need = Infinity;
  const fills = Array.from({length: 6}, () => new Spring(0, {damping: .72, response: .38, eps: .002, onUpdate: draw}));
  const fade = new Spring(1, {damping: 1, response: .35, eps: .002, onUpdate: draw});
  const hole = new Spring(0, {damping: 1, response: .9, eps: .05, onUpdate: draw});
  const doneP = new Promise(r => resolveDone = r);
  const R = 15, GAP = 14;
  const pos = i => [W / 2 - (6 * 2 * R + 5 * GAP) / 2 + R + i * (2 * R + GAP), H / 2];
  function size(){ dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; draw(); }
  function draw(){
    if (finished) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, W, H);
    const vice = document.documentElement.classList.contains('vice');
    ctx.fillStyle = vice ? '#120726' : '#fbfbfd'; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 6; i++) {
      const [x, y] = pos(i), a = i === 5 ? 1 : fade.x;
      if (a <= .01) continue;
      ctx.globalAlpha = a;
      ctx.beginPath(); starPath(ctx, x, y, R, -Math.PI / 2); ctx.lineWidth = 2; ctx.strokeStyle = vice ? 'rgba(255,120,220,.35)' : '#d2d2d7'; ctx.lineJoin = 'round'; ctx.stroke();
      const f = fills[i].x;
      if (f > .001) { ctx.beginPath(); starPath(ctx, x, y, R * clamp(f, 0, 1.2), -Math.PI / 2); ctx.fillStyle = vice ? ['#ff3cac', '#ff5f8f', '#ff7d63', '#ff9e3d', '#ffc23d', '#2de2e6'][i] : '#1d1d1f'; ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    if (hole.x > 0) {
      const [x, y] = pos(5);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); starPath(ctx, x, y, hole.x, -Math.PI / 2 + (hole.x / hole.target) * .35); ctx.fill();
      if (hole.x >= need) { hole.stop(); finish(); }
    }
  }
  function exit(){
    if (exiting) return; exiting = true;
    label.style.opacity = '0';
    if (reduced) { cv.style.transition = 'opacity .4s'; cv.style.opacity = '0'; setTimeout(finish, 420); return; }
    const [x, y] = pos(5);
    const far = Math.max(Math.hypot(x, y), Math.hypot(W - x, y), Math.hypot(x, H - y), Math.hypot(W - x, H - y));
    fade.to(0);
    need = far / starIn() * 1.02;
    hole.x = R; hole.to(need * 1.3, {damping: 1, response: .7});
  }
  function finish(){ if (finished) return; finished = true; cv.remove(); label.remove(); resolveDone(); }
  const steps = new Set(); let queue = 0, lastFill = 0, timer = 0;
  function pump(){
    if (timer || !queue) return;
    const wait = Math.max(0, lastFill + 85 - performance.now());
    timer = setTimeout(() => {
      timer = 0; queue--; lastFill = performance.now();
      done = Math.min(6, done + 1);
      label.textContent = `Загружаем Леониду · ${done} из 6`;
      fills[done - 1].to(1, {force: true});
      if (done === 6) setTimeout(exit, reduced ? 80 : 240); else pump();
    }, wait);
  }
  addEventListener('resize', () => { if (!finished) size(); });
  size();
  return {
    /* каждая звезда — реальная шестая часть загрузки; показ идёт с минимальным интервалом, чтобы шаги читались */
    step(name){
      if (steps.has(name)) return; steps.add(name);
      queue++; pump();
    },
    done: doneP
  };
})();
Loader.step('dom');

/* =========================================================
   Плавная прокрутка колесом мыши (инерция)
   ========================================================= */
const scroller = (() => {
  const on = finePointer && !reduced;
  let target = scrollY, current = scrollY, running = false, locked = false;
  const max = () => document.documentElement.scrollHeight - innerHeight;
  let lastT = 0;
  const step = now => {
    const dt = lastT ? Math.min(50, now - lastT) : 16.7; lastT = now;
    current += (target - current) * (1 - Math.pow(.89, dt / 16.67));
    if (Math.abs(target - current) < .4) { current = target; running = false; }
    window.scrollTo({top: current, behavior: 'instant'});
    if (running) requestAnimationFrame(step); else lastT = 0;
  };
  const start = () => { if (!running) { running = true; current = scrollY; requestAnimationFrame(step); } };
  const stop = () => { running = false; target = current = scrollY; };
  if (on) {
    addEventListener('wheel', e => {
      if (locked || e.ctrlKey || e.defaultPrevented) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (e.target.closest && e.target.closest('[data-native-scroll]')) return;
      e.preventDefault();
      let d = e.deltaY; if (e.deltaMode === 1) d *= 36; else if (e.deltaMode === 2) d *= innerHeight;
      if (!running) target = scrollY;
      target = clamp(target + d, 0, max()); start();
    }, {passive: false});
    addEventListener('scroll', () => { if (!running) target = current = scrollY; }, {passive: true});
    ['mousedown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, () => { if (running) stop(); }, {passive: true}));
  }
  return {
    to(y){ y = clamp(y, 0, max()); if (!on) { window.scrollTo({top: y, behavior: reduced ? 'auto' : 'smooth'}); return; } if (!running) target = scrollY; target = y; start(); },
    lock(v){ locked = v; if (v) stop(); }
  };
})();
const navH = () => $('#nav').offsetHeight;
function goTo(hash){
  if (hash === '#top') return scroller.to(0);
  const el = $(hash); if (!el) return;
  scroller.to(el.getBoundingClientRect().top + scrollY - (el.id === 'map' || el.id === 'worlds' ? 0 : navH() + 8));
}

/* Единый кадр для всего, что зависит от прокрутки */
const Frame = {
  fns: [],
  add(fn){ this.fns.push(fn); },
  req(){ this.fns.forEach(f => Loop.mark(f)); }
};
addEventListener('scroll', () => Frame.req(), {passive: true});
addEventListener('resize', () => Frame.req());
