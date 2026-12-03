/* =========================================================
   Официальная карта Леониды (Rockstar Games), встроенная в файл:
   малая текстура для складной карты и 4K для полноэкранного просмотра.
   ========================================================= */
const MAP_W = 3840, MAP_H = 5356, MAP_AR = MAP_W / MAP_H;
const MapImg = (() => {
  const cache = {};
  try { localStorage.removeItem('vs_map_v5'); } catch (_) {}
  const domReady = () => new Promise(r => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', r, {once: true}) : r());
  /* size: 's' — текстура для складной карты, 'xl' — 4K; промис отдаёт уже декодированную картинку */
  function get(theme, size = 's'){
    const key = theme + size;
    return cache[key] || (cache[key] = domReady().then(async () => {
      const el = document.getElementById((theme === 'vice' ? 'mapVice' : 'mapLight') + (size === 's' ? 'S' : ''));
      if (!el) throw new Error('нет данных карты');
      const url = b64url(el.textContent.trim(), 'image/webp');
      const img = new Image(); img.src = url;
      try { await img.decode(); } catch (_) {}
      return url;
    }));
  }
  return {get};
})();
