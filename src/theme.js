/* =========================================================
   Тема: светлая и «Вайс-Сити». Переключатель в навигации,
   выбор сохраняется; смена — круговым раскрытием от кнопки.
   ========================================================= */
const Theme = (() => {
  const root = document.documentElement, btn = $('#themeBtn'), meta = $('meta[name="theme-color"]');
  let cur = root.classList.contains('vice') ? 'vice' : 'light';
  const subs = [];
  function paint(){
    btn.setAttribute('aria-checked', String(cur === 'vice'));
    btn.title = cur === 'vice' ? 'Атмосфера Вайс-Сити включена' : 'Включить атмосферу Вайс-Сити';
    if (meta) meta.content = cur === 'vice' ? '#120726' : '#fbfbfd';
  }
  function apply(t){
    cur = t; root.classList.toggle('vice', t === 'vice'); paint();
    try { localStorage.setItem('vs_theme', t); } catch (_) {}
    subs.forEach(f => f(t));
  }
  function set(t){
    if (t === cur) return;
    const r = btn.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    root.style.setProperty('--vt-x', x + 'px'); root.style.setProperty('--vt-y', y + 'px');
    root.style.setProperty('--vt-r', Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))) + 'px');
    if (document.startViewTransition && !reduced) document.startViewTransition(() => apply(t));
    else apply(t);
  }
  btn.addEventListener('click', () => set(cur === 'vice' ? 'light' : 'vice'));
  paint();
  return {get current(){ return cur; }, on(f){ subs.push(f); }, set};
})();
