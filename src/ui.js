/* =========================================================
   Интерфейс: персонажи, лист-досье, защита от спойлеров,
   навигация, появление блоков
   ========================================================= */
const byId = Object.fromEntries(CH.map(c => [c.id, c]));
/* фото персонажей: файлы из img/characters подключаются при сборке (build.py) */
const picURL = {};
const pic = (set, id, k) => set[id] ? (picURL[k + id] || (picURL[k + id] = b64url(set[id], 'image/jpeg'))) : '';
const photo = id => pic(PHOTOS, id, 'p');
const face = id => pic(FACES, id, 'f') || photo(id);
const cover = id => pic(HEROES, id, 'h') || photo(id);
const faceIcon = c => face(c.id) ? `<i class="ph" aria-hidden="true" style="background-image:url('${face(c.id)}')">${c.ini}</i>` : `<i aria-hidden="true">${c.ini}</i>`;
let progress = 3;
try { const v = localStorage.getItem('vs_progress'); if (v !== null && /^[0-3]$/.test(v)) progress = +v; } catch (_) {}

/* --- появление при прокрутке --- */
const revealIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); }
}), {rootMargin: '0px 0px -8% 0px'}) : null;
const observeReveal = (root = document) => $$('.reveal:not(.in)', root).forEach(el => revealIO ? revealIO.observe(el) : el.classList.add('in'));

/* --- карточки персонажей --- */
const grid = $('#grid');
grid.innerHTML = CH.map((c, i) => `
  <button class="card reveal" type="button" data-id="${c.id}" data-ch="${c.ch}" ${c.main ? 'data-main="1"' : ''} style="--a:${c.c[0]};--b:${c.c[1]};--i:${i % 4}" aria-label="${c.name} — открыть досье">
    <div class="card-art${photo(c.id) ? ' has-photo' : ''}">${photo(c.id) ? `<img class="card-photo" src="${photo(c.id)}" alt="" loading="lazy" decoding="async">` : ''}${c.main ? '<span class="card-star">Главный</span>' : ''}<span class="card-tag">Гл. ${roman[c.ch]}</span><span class="card-ini" aria-hidden="true">${c.ini}</span></div>
    <div class="card-body"><h3>${c.name}</h3><p>${c.role}</p></div>
    <div class="card-lock"><b>Глава ${roman[c.ch]}</b><span>Нажмите, чтобы раскрыть</span></div>
  </button>`).join('');
$$('.face').forEach(f => {
  const c = byId[f.dataset.open]; if (!c) return;
  f.type = 'button'; f.style.setProperty('--a', c.c[0]); f.style.setProperty('--b', c.c[1]);
  f.innerHTML = `${faceIcon(c)}${c.name}`;
});
const filters = $$('#filters button');
filters.forEach(b => b.addEventListener('click', () => {
  filters.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  const f = b.dataset.f;
  $$('.card', grid).forEach(card => {
    card.hidden = !(f === 'all' || (f === 'main' ? card.dataset.main : card.dataset.ch === f));
    card.classList.add('in');
  });
}));
Loader.step('people');

/* --- лист (sheet): перетаскивание вниз, проекция скорости, резиновая граница --- */
const Sheet = (() => {
  const root = $('#sheetRoot'), scrim = $('#scrim'), sheet = $('#sheet'), xBtn = $('#sheetX'), scrollEl = $('#sheetScroll'), content = $('#sheetContent'),
        app = $('#app'), nav = $('#nav'), dotsEl = $('#wDots');
  let closedY = 800, isOpen = false, opener = null;
  const y = new Spring(800, {damping: 1, response: .45, eps: .3, onUpdate: paint});
  function paint(v){
    sheet.style.transform = `translate3d(0,${v.toFixed(2)}px,0)`;
    const k = clamp(1 - v / closedY, 0, 1);
    scrim.style.opacity = (.42 * k).toFixed(3);
    app.style.transform = k > .001 ? `scale(${(1 - .045 * k).toFixed(4)})` : '';
    if (!isOpen && root.classList.contains('on') && v >= closedY - 2) finish();
  }
  function finish(){
    y.stop();
    root.classList.remove('on'); root.setAttribute('aria-hidden', 'true');
    app.inert = nav.inert = dotsEl.inert = false; app.style.transform = '';
    document.documentElement.classList.remove('sheet-open'); scroller.lock(false);
    if (opener && opener.focus && opener.isConnected) opener.focus({preventScroll: true});
  }
  function open(html, from){
    content.innerHTML = html;
    opener = from || document.activeElement;
    app.style.transformOrigin = `50% ${scrollY + innerHeight / 2}px`;
    root.classList.add('on'); root.setAttribute('aria-hidden', 'false');
    app.inert = nav.inert = dotsEl.inert = true;
    document.documentElement.classList.add('sheet-open'); scroller.lock(true);
    scrollEl.scrollTop = 0;
    closedY = sheet.offsetHeight + 40;
    const was = isOpen; isOpen = true;
    if (!was) y.jump(closedY);
    y.to(0, {damping: .88, response: .5});
    sheet.focus({preventScroll: true});
  }
  function close(velocity = 0){
    if (!isOpen) return; isOpen = false;
    y.to(closedY, {damping: 1, response: .36, velocity: Math.max(velocity, 0)});
  }
  /* жест: за ручку или шапку */
  const vt = velocityTracker();
  let pid = null, y0 = 0, s0 = 0, moved = false;
  sheet.addEventListener('pointerdown', e => {
    if (e.button || !e.target.closest('.sheet-grab, .sh-hero') || e.target.closest('button, a')) return;
    pid = e.pointerId; sheet.setPointerCapture(pid); y0 = e.clientY; s0 = Math.max(0, y.x); moved = false; y.stop(); vt.reset(); vt.add(y.x);
  });
  sheet.addEventListener('pointermove', e => {
    if (e.pointerId !== pid) return;
    const raw = s0 + e.clientY - y0;
    if (!moved && Math.abs(e.clientY - y0) > 4) moved = true;
    if (!moved) return;
    y.jump(raw < 0 ? rubber(raw, closedY) : raw); vt.add(y.x);
  });
  const end = e => {
    if (e.pointerId !== pid) return; pid = null;
    if (!moved) return;
    const v = vt.get(), projected = y.x + project(v);
    if (projected > closedY * .4) close(v); else y.to(0, {damping: .82, response: .45, velocity: v});
  };
  sheet.addEventListener('pointerup', end); sheet.addEventListener('pointercancel', end);
  scrim.addEventListener('click', () => close());
  xBtn.addEventListener('click', () => close());
  addEventListener('keydown', e => {
    if (!isOpen) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key === 'Tab') {
      const f = $$('button, a[href], [tabindex]:not([tabindex="-1"])', sheet).filter(el => el.offsetParent !== null || el === sheet);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === sheet)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  addEventListener('resize', () => { if (isOpen) closedY = sheet.offsetHeight + 40; });
  return {open, close};
})();

const plural = (n, one, few, many) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many; };
function dossier(c){
  const chs = [1, 2, 3].filter(n => c.story[n]);
  const vis = chs.filter(n => n <= progress), hidden = chs.length - vis.length;
  const tl = vis.map(n => `<li><b>Гл. ${roman[n]}</b><span>${c.story[n]}</span></li>`).join('') +
    (hidden ? `<li class="hid">Ещё ${hidden} ${plural(hidden, 'глава скрыта', 'главы скрыты', 'глав скрыто')} защитой от спойлеров</li>` : '');
  return `<div class="sh-hero${cover(c.id) ? ' has-photo' : ''}" style="--a:${c.c[0]};--b:${c.c[1]}${cover(c.id) ? `;--ph:url('${cover(c.id)}')` : ''}"><span class="ini" aria-hidden="true">${c.ini}</span>
      <div class="sh-role">${c.role} · с главы ${roman[c.ch]}</div><h2 class="sh-name" id="shName">${c.name}</h2><div class="sh-en">${c.en}</div></div>
    <div class="sh-body" style="--a:${c.c[0]};--b:${c.c[1]}">
      ${c.dossier ? `<div class="sh-quote"><small>Из досье</small>${c.dossier}</div>` : ''}
      <div class="sh-sec">Биография</div>${c.bio.map(p => `<p>${p}</p>`).join('')}
      ${Shots.strip(c.id)}
      <div class="sh-sec">Роль в сюжете</div><ul class="sh-tl">${tl || '<li class="hid">Скрыто защитой от спойлеров</li>'}</ul>
      <div class="sh-sec">Факты</div><div class="sh-facts">${c.facts.map(([k, v]) => `<div><small>${k}</small><span>${v}</span></div>`).join('')}</div>
    </div>`;
}
const UI = {
  progress: () => progress,
  openChar(id, from){ const c = byId[id]; if (c) { Sheet.open(dossier(c), from); Shots.hydrate($('#sheet')); } },
  openRegion(id, from){
    const g = REGIONS.find(r => r.id === id); if (!g) return;
    const who = CH.filter(c => c.ch <= progress && ({vc: [3], keys: [1], grass: [1], port: [2]}[id] || []).includes(c.ch)).slice(0, 8);
    const shot0 = (SHOT_PICK[id] || [])[0], ph = shot0 ? Shots.url(shot0) : '';
    Sheet.open(`<div class="sh-hero${ph ? ' has-photo' : ''}" style="--a:${g.c[0]};--b:${g.c[1]}${ph ? `;--ph:url('${ph}')` : ''}"><span class="ini" aria-hidden="true">${g.name[0]}</span>
        <div class="sh-role">Регион · ${g.ch}</div><h2 class="sh-name" id="shName">${g.name}</h2><div class="sh-en">${g.en}</div></div>
      <div class="sh-body" style="--a:${g.c[0]};--b:${g.c[1]}">
        <div class="sh-quote">${g.text}</div>
        ${g.spots.length ? `<div class="sh-sec">Важные места</div><ul class="sh-tl">${g.spots.map((s, i) => `<li><b>${i + 1}</b><span>${s}</span></li>`).join('')}</ul>` : ''}
        ${Shots.strip(id)}
        ${who.length ? `<div class="sh-sec">Кого здесь встретить</div><div class="faces">${who.map(c => `<button class="face" type="button" data-open="${c.id}" style="--a:${c.c[0]};--b:${c.c[1]}">${faceIcon(c)}${c.name}</button>`).join('')}</div>` : ''}
      </div>`, from);
    Shots.hydrate($('#sheet'));
  }
};

/* --- защита от спойлеров: сегмент с пружинным бегунком --- */
const segBtns = $$('#seg button'), thumb = $('.seg-thumb');
const thX = new Spring(0, {eps: .05, onUpdate: () => Loop.mark(paintThumb)}), thW = new Spring(0, {eps: .05, onUpdate: () => Loop.mark(paintThumb)});
function paintThumb(){ thumb.style.transform = `translateX(${thX.x.toFixed(2)}px)`; thumb.style.width = thW.x.toFixed(2) + 'px'; }
function placeThumb(animate){
  const b = segBtns.find(x => +x.dataset.p === progress); if (!b) return;
  if (animate) { thX.to(b.offsetLeft, {damping: .78, response: .38}); thW.to(b.offsetWidth, {damping: .78, response: .38}); }
  else { thX.jump(b.offsetLeft); thW.jump(b.offsetWidth); }
}
function applyShield(){
  segBtns.forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.p === progress)));
  $$('.chapter').forEach(c => { const n = +c.dataset.ch; c.classList.toggle('locked', n > 0 && n > progress && !c.dataset.peek); });
  $$('.card', grid).forEach(c => c.classList.toggle('locked', +c.dataset.ch > progress && !c.dataset.peek));
}
segBtns.forEach(b => b.addEventListener('click', () => {
  progress = +b.dataset.p;
  try { localStorage.setItem('vs_progress', String(progress)); } catch (_) {}
  $$('.chapter, .card').forEach(x => delete x.dataset.peek);
  applyShield(); placeThumb(true);
  if (Shots.Rail.isHeroes()) Shots.Rail.render();
}));
$$('[data-peek]').forEach(btn => btn.addEventListener('click', () => { btn.closest('.chapter').dataset.peek = '1'; applyShield(); }));
applyShield();
Loader.step('story');
addEventListener('resize', () => placeThumb(false));

/* --- открытие досье: карточки, лица в главах, плитки героев --- */
document.addEventListener('click', e => {
  const card = e.target.closest('.card');
  if (card) { if (card.classList.contains('locked')) { card.dataset.peek = '1'; applyShield(); return; } UI.openChar(card.dataset.id, card); return; }
  const op = e.target.closest('[data-open]');
  if (op) { UI.openChar(op.dataset.open, op); return; }
  const a = e.target.closest('a[href^="#"]');
  if (a && a.getAttribute('href').length > 1) {
    e.preventDefault(); navEl.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false');
    if ($('#sheetRoot').classList.contains('on')) Sheet.close();
    goTo(a.getAttribute('href'));
  }
});

/* --- миссии: раскрывающийся список --- */
$$('.mis-toggle').forEach(btn => {
  const box = btn.nextElementSibling;
  $$('.m', box).forEach((m, i) => m.style.transitionDelay = `${Math.min(i * 30, 600)}ms`);
  btn.addEventListener('click', () => {
    const open = box.classList.toggle('open');
    btn.setAttribute('aria-expanded', String(open));
    if (!open) { const top = btn.getBoundingClientRect().top; if (top < navH()) scroller.to(top + scrollY - navH() - 20); }
  });
});

/* --- навигация: активный раздел, мобильное меню --- */
const navEl = $('#nav'), menuBtn = $('#menuBtn'), navLinks = $$('#navLinks a');
menuBtn.addEventListener('click', () => { const o = navEl.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', String(o)); });
const navSecs = navLinks.map(a => $(a.getAttribute('href')));
let activeIdx = -2;
Frame.add(() => {
  const line = navH() + innerHeight * .35;
  let idx = -1; navSecs.forEach((s, i) => { if (s && s.getBoundingClientRect().top <= line) idx = i; });
  if (idx === activeIdx) return; activeIdx = idx;
  navLinks.forEach((a, i) => { a.classList.toggle('active', i === idx); if (i === idx) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
});

/* --- счётчики --- */
const statsBox = $('.stats');
if (statsBox) {
  const run = () => $$('[data-count]', statsBox).forEach((b, i) => {
    const n = +b.dataset.count; b.textContent = '0';
    const s = new Spring(0, {damping: 1, response: 1.1, eps: .05, onUpdate: v => b.textContent = Math.round(v)});
    setTimeout(() => s.to(n), i * 90);
  });
  if (revealIO && !reduced) { const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); run(); } }, {threshold: .4}); io.observe(statsBox); }
}

/* --- запуск --- */
observeReveal();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => Loader.step('fonts'), () => Loader.step('fonts')); else Loader.step('fonts');
if (document.readyState === 'complete') Loader.step('load'); else addEventListener('load', () => Loader.step('load'));
setTimeout(() => ['dom', 'fonts', 'worlds', 'people', 'story', 'load'].forEach(s => Loader.step(s)), 9000);
Loader.done.then(() => {
  placeThumb(false); Worlds.layout(); MapView.layout(); Frame.req();
  if (location.hash && location.hash.length > 1 && $(location.hash)) setTimeout(() => goTo(location.hash), 60);
});
placeThumb(false);
