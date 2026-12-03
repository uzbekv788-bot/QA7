/* =========================================================
   Карта Леониды: два 4K-изображения (светлое и ночное «Вайс-Сити»),
   встроенные в конец страницы. Перерисованы скриптом tools/trace_map.py.
   Декодируются в фоне и не задерживают загрузку.
   ========================================================= */
const MapImg = (() => {
  const cache = {};
  try { localStorage.removeItem('vs_map_v5'); } catch (_) {}
  const domReady = () => new Promise(r => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', r, {once: true}) : r());
  function get(theme){
    return cache[theme] || (cache[theme] = domReady().then(async () => {
      const el = document.getElementById(theme === 'vice' ? 'mapVice' : 'mapLight');
      if (!el) throw new Error('нет данных карты');
      const bin = atob(el.textContent.trim()), n = bin.length, u8 = new Uint8Array(n);
      for (let i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([u8], {type: 'image/webp'}));
      const img = new Image(); img.src = url;
      try { await img.decode(); } catch (_) {}
      return url;
    }));
  }
  return {get};
})();
