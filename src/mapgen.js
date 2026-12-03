/* =========================================================
   Карта Леониды — рисуется процедурно, прямо в браузере.
   Расположение регионов — по общедоступным описаниям карты:
   Маунт-Калага на севере, Порт-Геллхорн на западе у Залива,
   Амброзия в центре у озера Леонида, Вайс-Сити на юго-востоке
   с пляжным островом, Грассриверс и острова Кис на юге.
   Высоты → отмывка → тени к солнцу → цвет; затем векторные
   кварталы со зданиями и тенями, дороги, аэропорт, подписи.
   Тяжёлая часть считается в фоновом потоке (Web Worker).
   ========================================================= */
function mapCore(isWorker){
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const COAST = [[-.05, -.05], [1.05, -.05], [1.05, .08], [.97, .13], [.93, .2], [.9, .28], [.875, .37], [.86, .46], [.85, .55], [.84, .63], [.83, .7], [.81, .77],
    [.77, .84], [.72, .89], [.66, .915], [.61, .905], [.57, .87], [.53, .81], [.5, .74], [.46, .67], [.42, .6], [.37, .54], [.31, .49], [.25, .455], [.18, .44],
    [.11, .43], [.04, .41], [-.05, .4]];
  const LAKE = {x: .6, y: .4, rx: .052, ry: .058};
  const BARRIER = [[.878, .5], [.875, .58], [.869, .66], [.861, .745]];
  const KEYS_CURVE = t => { const u = 1 - t; return [u * u * .63 + 2 * u * t * .5 + t * t * .33, u * u * .93 + 2 * u * t * .99 + t * t * .955]; };
  const MILE_ZERO = [.2, .94];
  /* кварталы: центр, радиусы, размер квартала, высота застройки, деловой центр */
  const DIST = [
    {id: 'vc', x: .795, y: .635, rx: .045, ry: .11, b: 11, h: 5, core: [.81, .61, .035], coreH: 30, pal: 'vc'},
    {id: 'port', x: .245, y: .43, rx: .035, ry: .022, b: 9, h: 3, pal: 'town'},
    {id: 'waning', x: .87, y: .3, rx: .014, ry: .03, b: 8, h: 4, pal: 'vc'},
    {id: 'york', x: .12, y: .12, rx: .025, ry: .02, b: 8, h: 3, pal: 'town'},
    {id: 'amb', x: .535, y: .505, rx: .02, ry: .016, b: 8, h: 3, pal: 'town'},
    {id: 'hamlet', x: .72, y: .845, rx: .022, ry: .016, b: 8, h: 3, pal: 'town'},
    {id: 'lento', x: .604, y: .941, rx: .03, ry: .012, b: 6, h: 2, pal: 'vc'}
  ];

  function* mapGen(Wm, Hm, out, kindOut){
    const S = Wm / 800, N = Wm * Hm;
    const hgt = new Float32Array(N), kind = kindOut || new Uint8Array(N), shade = new Float32Array(N), base = new Float32Array(N * 3);
    const hash = (x, y, s) => { let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 982451653)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16; return (n >>> 0) / 4294967296; };
    const vn = (x, y, s) => {
      const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
      return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
    };
    const fbm = (x, y, o, s) => { let v = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { v += a * vn(x, y, s + i); t += a; x *= 2.03; y *= 2.03; a *= .5; } return v / t; };
    const ridged = (x, y, s) => { let v = 0, a = .5, t = 0; for (let i = 0; i < 4; i++) { const r = 1 - Math.abs(2 * vn(x, y, s + i) - 1); v += a * r * r; t += a; x *= 2.1; y *= 2.1; a *= .5; } return v / t; };
    const vx = COAST.map(p => p[0] * Wm), vy = COAST.map(p => p[1] * Hm), nv = COAST.length;
    function sdPoly(px, py){
      let d = Infinity, s = 1;
      for (let i = 0, j = nv - 1; i < nv; j = i++) {
        const ex = vx[j] - vx[i], ey = vy[j] - vy[i], wx = px - vx[i], wy = py - vy[i];
        const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1), bx = wx - ex * t, by = wy - ey * t;
        d = Math.min(d, bx * bx + by * by);
        const c1 = py >= vy[i], c2 = py < vy[j], c3 = ex * wy > ey * wx;
        if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
      }
      return s * Math.sqrt(d);
    }
    /* расстояние до берега считаем на грубой сетке и интерполируем — в разы быстрее */
    const CG = 4, gw = Math.ceil(Wm / CG) + 2, gh = Math.ceil(Hm / CG) + 2, grid = new Float32Array(gw * gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) grid[j * gw + i] = -sdPoly(i * CG, j * CG);
    const coastD = (x, y) => {
      const gx = x / CG, gy = y / CG, i = Math.floor(gx), j = Math.floor(gy), fx = gx - i, fy = gy - j, o = j * gw + i;
      return (grid[o] * (1 - fx) + grid[o + 1] * fx) * (1 - fy) + (grid[o + gw] * (1 - fx) + grid[o + gw + 1] * fx) * fy;
    };
    yield .05;
    const keys = Array.from({length: 19}, (_, i) => { const [x, y] = KEYS_CURVE(i / 18); return [x * Wm, y * Hm, (6 + 7 * hash(i, 3, 9)) * S * (i < 3 ? 1.5 : 1)]; });
    keys.push([MILE_ZERO[0] * Wm, MILE_ZERO[1] * Hm, 17 * S]);
    const bar = BARRIER.map(([x, y]) => [x * Wm, y * Hm]);
    const segD = (px, py, ax, ay, bx, by) => { const ex = bx - ax, ey = by - ay, t = clamp(((px - ax) * ex + (py - ay) * ey) / (ex * ex + ey * ey), 0, 1); return Math.hypot(px - ax - ex * t, py - ay - ey * t); };
    const G = (x, y, cx, cy, sx, sy) => { const dx = (x - cx * Wm) / (sx * S), dy = (y - cy * Hm) / (sy * S); return Math.exp(-.5 * (dx * dx + dy * dy)); };
    const SEA = 0, LAKEW = 1, BEACH = 2, LAND = 3, FOREST = 4, SWAMP = 5, MARSH = 6, FARM = 7, URBAN = 8, ROCK = 9, MANGROVE = 10;
    const P3 = {
      deep: [30, 122, 172], mid: [54, 168, 204], shallow: [122, 216, 226], foam: [214, 245, 240], lake: [72, 160, 186], beach: [243, 228, 184],
      low: [150, 204, 118], low2: [124, 184, 100], pine: [92, 152, 92], forest: [60, 130, 80], forest2: [44, 106, 66], rock: [168, 156, 136], rock2: [210, 202, 186],
      saw: [168, 176, 108], saw2: [146, 164, 96], hammock: [70, 122, 70], marsh: [84, 158, 156], mangrove: [52, 110, 72], ground: [226, 224, 218], dirt: [200, 184, 146]
    };
    const crops = [[150, 196, 96], [178, 208, 110], [120, 176, 84], [204, 196, 120], [168, 142, 104], [140, 190, 100]];
    let cr = 0, cg = 0, cb = 0;
    const set = c => { cr = c[0]; cg = c[1]; cb = c[2]; };
    const blend = (c, t) => { if (t <= 0) return; cr += (c[0] - cr) * t; cg += (c[1] - cg) * t; cb += (c[2] - cb) * t; };
    const lerp3 = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
    const lr = Math.min(LAKE.rx * Wm, LAKE.ry * Hm);

    /* проход 1: суша и вода, высоты, базовый цвет */
    for (let y = 0; y < Hm; y++) {
      const fy = y / Hm;
      for (let x = 0; x < Wm; x++) {
        const i = y * Wm + x;
        const w1 = fbm(x / (70 * S), y / (70 * S), 3, 1) - .5, w2 = vn(x / (14 * S), y / (14 * S), 20) - .5;
        let d = coastD(x, y) + w1 * 40 * S + w2 * 7 * S;
        const le = (Math.hypot((x - LAKE.x * Wm) / (LAKE.rx * Wm), (y - LAKE.y * Hm) / (LAKE.ry * Hm)) - 1) * lr + w1 * 16 * S + w2 * 5 * S;
        let lake = false;
        if (le < d) { d = le; lake = true; }
        if (x > .75 * Wm && fy > .35 && fy < .9) for (let k = 0; k < bar.length - 1; k++) { const db = 4.5 * S - segD(x, y, bar[k][0], bar[k][1], bar[k + 1][0], bar[k + 1][1]) + w2 * 2 * S; if (db > d) { d = db; lake = false; } }
        if (fy > .6) for (const [kx, ky, kr] of keys) { const kd = kr - Math.hypot((x - kx) * .75, y - ky) + w2 * 4 * S; if (kd > d) { d = kd; lake = false; } }
        if (d <= 0) {
          const ds = -d / S, n = vn(x / (3 * S), y / (1.6 * S), 70) * .05 - .025;
          if (lake) { kind[i] = LAKEW; set(lerp3(P3.shallow, P3.lake, Math.min(1, ds / 14))); }
          else { kind[i] = SEA; set(ds < 2 ? P3.foam : ds < 26 ? lerp3(P3.shallow, P3.mid, (ds - 2) / 24) : lerp3(P3.mid, P3.deep, Math.min(1, (ds - 26) / 120))); }
          base[i * 3] = cr * (1 + n); base[i * 3 + 1] = cg * (1 + n); base[i * 3 + 2] = cb * (1 + n);
          continue;
        }
        const nb = vn(x / (28 * S), y / (28 * S), 33), nf = vn(x / (12 * S), y / (12 * S), 34);
        let h = Math.min(d, 40 * S) / (40 * S) * 3 * S + fbm(x / (50 * S), y / (50 * S), 3, 4) * 5 * S, k = LAND;
        set(lerp3(P3.low, P3.low2, nf));
        /* сосновые леса севера */
        const pf = fbm(x / (40 * S), y / (40 * S), 2, 12) * sstep(.55, .15, fy);
        if (pf > .3) { blend(lerp3(P3.pine, P3.forest2, vn(x / (2 * S), y / (2 * S), 13)), sstep(.3, .42, pf)); h += sstep(.3, .45, pf) * 1.5 * S; }
        /* Маунт-Калага */
        const gk = G(x, y, .38, .11, 165, 72);
        if (gk > .02) {
          h += (gk - .02) * (24 + 72 * ridged(x / (38 * S), y / (38 * S), 30)) * S;
          const fw = sstep(.14, .26, gk * (.75 + .5 * nb));
          if (fw > 0) { blend(lerp3(P3.forest, P3.forest2, vn(x / (2 * S), y / (2 * S), 90)), fw); if (fw > .5) k = FOREST; }
          const rk = sstep(50 * S, 74 * S, h);
          if (rk > 0) { blend(lerp3(P3.rock, P3.rock2, sstep(68 * S, 96 * S, h)), rk); if (rk > .5) k = ROCK; }
        }
        /* Амброзия: поля сахарного тростника с рядами посадок */
        const ga = G(x, y, .5, .49, 100, 58);
        const fm = sstep(.28, .4, ga * (.7 + .6 * nb)) * (k === LAND ? 1 : 0);
        if (fm > 0) {
          const fh = 17 * S, fw2 = 26 * S, fyi = Math.floor(y / fh), off = hash(fyi, 1, 71) * fw2, fxi = Math.floor((x + off) / fw2);
          const ex = (x + off) - fxi * fw2, ey = y - fyi * fh, seed = hash(fxi, fyi, 7);
          if (ex < 1.2 || ey < 1.2) blend(P3.dirt, fm);
          else { const c = crops[Math.floor(seed * crops.length)], rows = Math.sin(((seed > .5 ? x : y) / (2.3 * S)) * Math.PI * 2) * .07; blend(c.map(v => v * (1 + rows)), fm); }
          if (fm > .5) k = FARM;
        }
        /* Грассриверс: осока, острова деревьев, протоки; мангры у берега */
        const gg = G(x, y, .64, .76, 78, 74);
        const sw = sstep(.12, .45, gg);
        if (sw > 0) {
          h *= 1 - .85 * sw;
          const sc = sstep(.22, .34, gg * (.7 + .6 * nb));
          if (sc > 0) {
            blend(lerp3(P3.saw, P3.saw2, vn(x / (5 * S), y / (9 * S), 95)), sc); k = SWAMP;
            const tree = fbm(x / (9 * S), y / (20 * S), 3, 57);
            if (tree > .6) { blend(P3.hammock, sstep(.6, .64, tree) * sc); h += sstep(.6, .66, tree) * 1.6 * S; }
            const ch = Math.abs(vn(x / (24 * S), y / (44 * S), 51) - .5), mw = sstep(.24, .5, gg * (.8 + .4 * nb));
            if (mw > 0 && (ch < (.01 + .024 * gg) * mw || fbm(x / (6 * S), y / (8 * S), 2, 55) > 1 - .3 * mw)) { k = MARSH; h *= .5; set(P3.marsh); }
            if (d < 10 * S && gg > .15) { set(P3.mangrove); k = MANGROVE; h += .8 * S; }
          }
        }
        if (d < (3 + w2 * 4) * S && k !== ROCK && k !== MANGROVE) { k = BEACH; h = Math.min(h, 1); set(lake ? P3.low2 : P3.beach); }
        /* городская застройка: ровная площадка, здания нарисуем вектором */
        if (d > 2.5 * S) for (const D of DIST) {
          const ux = (x / Wm - D.x) / D.rx, uy = (y / Hm - D.y) / D.ry;
          if (ux * ux + uy * uy + (nf - .5) * .5 < 1) { k = URBAN; set(P3.ground); break; }
        }
        kind[i] = k; hgt[i] = h; base[i * 3] = cr; base[i * 3 + 1] = cg; base[i * 3 + 2] = cb;
      }
      if (y % 6 === 5) yield .05 + y / Hm * .6;
    }

    /* проход 2: тени — проход вдоль направления к солнцу (свет сверху слева) */
    const Lx = -.55, Ly = -.6, Lz = .58, len = Math.hypot(Lx, Ly), a = -Lx / len, b = -Ly / len, tanE = Lz / len;
    const w10 = a * (1 - b), w01 = (1 - a) * b, w11 = a * b, ws = w10 + w01 + w11, sweep = new Float32Array(N);
    for (let y = 0; y < Hm; y++) for (let x = 0; x < Wm; x++) {
      const i = y * Wm + x, h = hgt[i];
      const up = x > 0 && y > 0 ? (w10 * sweep[i - 1] + w01 * sweep[i - Wm] + w11 * sweep[i - Wm - 1]) / ws - tanE : 0;
      const s = Math.max(h, up); sweep[i] = s; shade[i] = clamp((s - h) / (2.5 * S), 0, 1);
    }
    yield .7;

    /* проход 3: свет и тени */
    for (let y = 0; y < Hm; y++) {
      for (let x = 0; x < Wm; x++) {
        const i = y * Wm + x, k = kind[i];
        let lit = 1;
        if (k > LAKEW && k !== URBAN && x > 0 && y > 0 && x < Wm - 1 && y < Hm - 1) {
          const gx = (hgt[i + 1] - hgt[i - 1]) * .5, gy = (hgt[i + Wm] - hgt[i - Wm]) * .5, nl = Math.hypot(gx, gy, 1);
          lit = clamp(((-gx * Lx - gy * Ly + Lz) / nl) / Lz, .45, 1.3);
        }
        const f = lit * (1 - .4 * shade[i]) * (1 + (hash(x, y, 99) - .5) * .04), o = i * 4;
        out[o] = base[i * 3] * f; out[o + 1] = base[i * 3 + 1] * f; out[o + 2] = base[i * 3 + 2] * f; out[o + 3] = 255;
      }
      if (y % 12 === 11) yield .7 + y / Hm * .3;
    }
  }

  if (isWorker) {
    self.onmessage = e => {
      const {W, H} = e.data, out = new Uint8ClampedArray(W * H * 4), kind = new Uint8Array(W * H);
      for (const _ of mapGen(W, H, out, kind)) {}
      self.postMessage({out, kind}, [out.buffer, kind.buffer]);
    };
    return null;
  }
  return {mapGen, COAST, LAKE, BARRIER, KEYS_CURVE, MILE_ZERO, DIST, URBAN: 8};
}

/* =========================================================
   Векторный слой: реки, аэропорты, кварталы со зданиями и тенями,
   дороги, мосты, подписи, роза ветров
   ========================================================= */
function mapExtras(ctx, Wm, Hm, kind, M){
  const S = Wm / 800, R = rng(20261119), P = ([x, y]) => [x * Wm, y * Hm];
  const kindAt = (x, y) => { x |= 0; y |= 0; return x < 0 || y < 0 || x >= Wm || y >= Hm ? 0 : kind[y * Wm + x]; };
  const urban = (x, y) => kindAt(x, y) === M.URBAN;
  const path = pts => { ctx.beginPath(); pts.map(P).forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); };
  const smooth = pts => {
    const p = pts.map(P); ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
    ctx.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
  };
  ctx.lineCap = ctx.lineJoin = 'round';

  /* реки */
  ctx.strokeStyle = 'rgba(78,166,196,.9)';
  for (const [w, pts] of [[2.2, [[.4, .17], [.35, .26], [.31, .35], [.28, .42], [.265, .46]]], [2, [[.55, .06], [.59, .15], [.6, .25], [.6, .345]]], [1.8, [[.61, .455], [.62, .54], [.645, .63], [.63, .72]]]]) {
    ctx.lineWidth = w * S; smooth(pts); ctx.stroke();
  }

  /* аэропорт Вайс-Сити и авиабаза на острове Майл-Зиро */
  const runway = (cx, cy, L, ang) => {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
    ctx.fillStyle = '#c9ddb2'; ctx.fillRect(-L / 2 - 6 * S, -9 * S, L + 12 * S, 22 * S);
    ctx.fillStyle = '#6b7077'; ctx.fillRect(-L / 2, -5 * S, L, 3.4 * S); ctx.fillRect(-L / 2 + 6 * S, 6 * S, L - 12 * S, 3.4 * S);
    ctx.fillStyle = '#9aa0a8'; ctx.fillRect(-L / 2 + 4 * S, 1 * S, L - 8 * S, 1.2 * S);
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (let x = -L / 2 + 4 * S; x < L / 2 - 6 * S; x += 7 * S) { ctx.fillRect(x, -3.5 * S, 3.5 * S, .5 * S); ctx.fillRect(x + 6 * S, 7.5 * S, 3.5 * S, .5 * S); }
    ctx.restore();
  };
  runway(.722 * Wm, .604 * Hm, 46 * S, 0);
  runway(M.MILE_ZERO[0] * Wm, M.MILE_ZERO[1] * Hm, 26 * S, -.15);

  /* здания: собираем, сортируем по высоте, рисуем тень и крышу */
  const objs = [];
  const PAL = {
    vc: ['#f5f2ec', '#ebe6dc', '#f7dcd6', '#d9eee8', '#e4e8f0', '#f2e4ca', '#d2dbe6', '#fbe9d0'],
    town: ['#e9e2d4', '#dad3c5', '#efe7d7', '#cbc4b6', '#e3d7c1', '#d6cfc0'],
    glass: ['#a7bdd2', '#8ea8c1', '#c2d2df', '#7e96af', '#b5c7d6']
  };
  const split = (x, y, w, h, n, out) => {
    if (n <= 1 || w < 4 * S || h < 4 * S) { out.push([x, y, w, h]); return out; }
    const r = .35 + R() * .3;
    if (w >= h) { split(x, y, w * r, h, Math.ceil(n / 2), out); split(x + w * r, y, w * (1 - r), h, Math.floor(n / 2), out); }
    else { split(x, y, w, h * r, Math.ceil(n / 2), out); split(x, y + h * r, w, h * (1 - r), Math.floor(n / 2), out); }
    return out;
  };
  for (const D of M.DIST) {
    const bsz = D.b * S, st = Math.max(2, Math.round(bsz * .24));
    const x0 = (D.x - D.rx * 1.2) * Wm, x1 = (D.x + D.rx * 1.2) * Wm, y0 = (D.y - D.ry * 1.2) * Hm, y1 = (D.y + D.ry * 1.2) * Hm;
    for (let gy = y0; gy < y1; gy += bsz) for (let gx = x0; gx < x1; gx += bsz) {
      const bx = gx + st / 2, by = gy + st / 2, bw = bsz - st, bh = bsz - st;
      if (!(urban(bx, by) && urban(bx + bw, by) && urban(bx, by + bh) && urban(bx + bw, by + bh))) continue;
      const core = D.core ? Math.max(0, 1 - Math.hypot((bx + bw / 2) / Wm - D.core[0], ((by + bh / 2) / Hm - D.core[1]) * .75) / D.core[2]) : 0;
      if (core < .15 && R() < .07) { objs.push({t: 'park', x: bx, y: by, w: bw, h: bh, H: 0}); for (let k = 0; k < 4; k++) objs.push({t: 'tree', x: bx + R() * bw, y: by + R() * bh, H: 1.6 * S}); continue; }
      const lots = split(bx, by, bw, bh, core > .3 ? 1 + (R() < .5) : 2 + Math.floor(R() * 3), []);
      for (const [lx, ly, lw, lh] of lots) {
        const tall = core > .05, H = (tall ? 2 + D.coreH * core * (.3 + .7 * R()) : 1 + D.h * (.35 + .65 * R() * R())) * S;
        const pal = tall && H > 8 * S ? PAL.glass : PAL[D.pal];
        let w = lw - 1.4, h = lh - 1.4;
        if (!tall && lw * lh > 40 * S * S && R() < .18) { objs.push({t: 'pool', x: lx + lw * .58, y: ly + lh * .6, w: lw * .32, h: lh * .26, H: 0}); w *= .55; }
        if (w > 1.5 && h > 1.5) objs.push({t: 'bld', x: lx + .7, y: ly + .7, w, h, H, c: pal[Math.floor(R() * pal.length)]});
        if (!tall && R() < .35) objs.push({t: 'tree', x: lx + R() * lw, y: ly + lh - 1, H: 1.4 * S});
      }
    }
  }
  /* отели вдоль пляжного острова Оушен-Бич */
  const bar = M.BARRIER.map(P);
  for (let k = 0; k < bar.length - 1; k++) {
    const [ax, ay] = bar[k], [bx, by] = bar[k + 1], L = Math.hypot(bx - ax, by - ay);
    for (let t = 4 * S; t < L - 2 * S; t += (4.5 + R() * 2.5) * S) {
      const x = ax + (bx - ax) * t / L, y = ay + (by - ay) * t / L, w = (2.4 + R() * 1.6) * S, h = (2.6 + R() * 1.8) * S;
      if (R() < .12) { objs.push({t: 'pool', x: x - w / 2, y: y - h / 2, w: w * .7, h: h * .6, H: 0}); continue; }
      objs.push({t: 'bld', x: x - w / 2 - .6 * S, y: y - h / 2, w, h, H: (2 + R() * R() * 11) * S, c: PAL.vc[Math.floor(R() * PAL.vc.length)]});
    }
  }
  /* сахарный завод в Амброзии */
  const mx = .548 * Wm, my = .52 * Hm;
  objs.push({t: 'bld', x: mx, y: my, w: 14 * S, h: 8 * S, H: 5 * S, c: '#d7d2c8'}, {t: 'bld', x: mx + 15 * S, y: my + 2 * S, w: 6 * S, h: 6 * S, H: 7 * S, c: '#c9c3b7'});
  for (let k = 0; k < 3; k++) objs.push({t: 'stack', x: mx + (3 + k * 4) * S, y: my - 3 * S, r: 1.3 * S, H: 16 * S});
  objs.sort((p, q) => p.H - q.H);
  const sv = [.95, 1.03];
  for (const o of objs) {
    const sx = o.H * sv[0], sy = o.H * sv[1];
    if (o.t === 'park') { ctx.fillStyle = '#93c97c'; ctx.fillRect(o.x, o.y, o.w, o.h); continue; }
    if (o.t === 'pool') { ctx.fillStyle = '#5fd0e2'; ctx.fillRect(o.x, o.y, o.w, o.h); continue; }
    if (o.t === 'tree' || o.t === 'stack') {
      ctx.strokeStyle = 'rgba(25,40,35,.25)'; ctx.lineWidth = (o.r || 1.3 * S) * 2;
      ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + sx, o.y + sy); ctx.stroke();
      ctx.fillStyle = o.t === 'tree' ? '#4f9a5a' : '#b9b3a8'; ctx.beginPath(); ctx.arc(o.x, o.y, o.r || 1.3 * S, 0, 7); ctx.fill();
      continue;
    }
    const {x, y, w, h} = o;
    ctx.fillStyle = 'rgba(25,35,45,.27)';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w + sx, y + sy); ctx.lineTo(x + w + sx, y + h + sy); ctx.lineTo(x + sx, y + h + sy); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = o.c; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(x, y, w, .8); ctx.fillRect(x, y, .8, h);
    ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fillRect(x, y + h - .8, w, .8); ctx.fillRect(x + w - .8, y, .8, h);
    if (o.H > 10 * S && w > 5 && h > 5) { ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(x + w * .3, y + h * .3, w * .4, h * .4); }
  }

  /* дороги и мосты */
  const ROADS = [
    [[.95, 0], [.92, .12], [.885, .24], [.862, .34], [.848, .45], [.83, .55], [.816, .62], [.81, .7], [.79, .77], [.75, .83], [.7, .87], [.645, .905]],
    [[.245, .43], [.33, .47], [.42, .5], [.53, .5], [.62, .53], [.7, .58], [.79, .62]],
    [[.79, .6], [.74, .5], [.7, .38], [.66, .25], [.6, .12], [.56, 0]],
    [[.245, .43], [.2, .32], [.15, .2], [.12, .12], [.1, 0]],
    [[.53, .5], [.5, .38], [.46, .25], [.4, .14], [.3, .09], [.12, .12]]
  ];
  const keysRoad = Array.from({length: 30}, (_, i) => M.KEYS_CURVE(i / 29));
  const causeways = [[[.834, .575], [.876, .57]], [[.838, .635], [.871, .635]], [[.832, .7], [.866, .7]]];
  ctx.strokeStyle = 'rgba(0,0,0,.16)'; ctx.lineWidth = 4.2 * S;
  ROADS.forEach(r => { smooth(r); ctx.stroke(); });
  causeways.forEach(r => { path(r); ctx.stroke(); });
  smooth([[.645, .905], ...keysRoad, [.24, .945], M.MILE_ZERO]); ctx.lineWidth = 3 * S; ctx.stroke();
  ctx.strokeStyle = '#fff6e4'; ctx.lineWidth = 2.4 * S;
  ROADS.forEach(r => { smooth(r); ctx.stroke(); });
  causeways.forEach(r => { path(r); ctx.stroke(); });
  ctx.lineWidth = 1.5 * S; smooth([[.645, .905], ...keysRoad, [.24, .945], M.MILE_ZERO]); ctx.stroke();

  /* подписи */
  const font = (w, px) => `${w} ${Math.round(px * S)}px -apple-system,BlinkMacSystemFont,"Helvetica Neue",Helvetica,Arial,sans-serif`;
  const spaced = px => { if ('letterSpacing' in ctx) ctx.letterSpacing = `${px * S}px`; };
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = font(700, 15); spaced(6); ctx.fillStyle = 'rgba(255,255,255,.78)';
  ctx.fillText('ЗАЛИВ', .2 * Wm, .66 * Hm); ctx.fillText('ОКЕАН', .95 * Wm, .62 * Hm);
  ctx.font = font(700, 9); spaced(3); ctx.fillStyle = 'rgba(255,255,255,.9)';
  ctx.fillText('ОЗЕРО', M.LAKE.x * Wm, (M.LAKE.y - .015) * Hm); ctx.fillText('ЛЕОНИДА', M.LAKE.x * Wm, (M.LAKE.y + .017) * Hm);
  spaced(.2); ctx.font = font(600, 11);
  const label = (t, x, y, align = 'center') => {
    ctx.textAlign = align; ctx.lineWidth = 3.4 * S; ctx.strokeStyle = 'rgba(255,255,255,.88)'; ctx.fillStyle = '#26303b';
    ctx.strokeText(t, x * Wm, y * Hm); ctx.fillText(t, x * Wm, y * Hm);
  };
  label('Уэйнинг-Сэндс', .848, .3, 'right'); label('Йорктаун', .12, .158); label('Хэмлет', .69, .85, 'right');
  label('Майл-Зиро', M.MILE_ZERO[0], M.MILE_ZERO[1] + .04); label('Аэропорт', .722, .652); label('Оушен-Бич', .895, .52, 'left');

  /* роза ветров */
  const cx = .08 * Wm, cy = .86 * Hm, Rr = 24 * S;
  ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = 'rgba(255,255,255,.85)';
  for (let k = 0; k < 4; k++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, -Rr); ctx.lineTo(4.5 * S, 0); ctx.lineTo(-4.5 * S, 0); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = '#ff375f'; ctx.beginPath(); ctx.moveTo(0, -Rr); ctx.lineTo(4.5 * S, 0); ctx.lineTo(-4.5 * S, 0); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.textAlign = 'center'; ctx.font = font(700, 10); spaced(0); ctx.fillStyle = 'rgba(255,255,255,.92)';
  ctx.fillText('N', cx, cy - Rr - 7 * S);
}

/* =========================================================
   Текстура карты: из кэша браузера, из фонового потока
   или (если потоки недоступны) по кусочкам на главном потоке
   ========================================================= */
function mapTexture(){
  const KEY = 'vs_map_v5', Wm = 1200, Hm = 900, M = mapCore(false);
  const toUrl = data => fetch(data).then(r => r.blob()).then(b => URL.createObjectURL(b)).catch(() => data);
  try { const cached = localStorage.getItem(KEY); if (cached) return toUrl(cached); } catch (_) {}
  const viaWorker = () => new Promise(res => {
    let url;
    try {
      url = URL.createObjectURL(new Blob([`(${mapCore.toString()})(true);`], {type: 'text/javascript'}));
      const w = new Worker(url);
      const done = d => { w.terminate(); URL.revokeObjectURL(url); res(d); };
      w.onmessage = e => done(e.data);
      w.onerror = e => { e.preventDefault && e.preventDefault(); done(null); };
      w.postMessage({W: Wm, H: Hm});
    } catch (_) { res(null); }
  });
  const viaMain = () => new Promise(res => {
    const out = new Uint8ClampedArray(Wm * Hm * 4), kind = new Uint8Array(Wm * Hm), gen = M.mapGen(Wm, Hm, out, kind);
    const work = () => { const t0 = performance.now(); while (performance.now() - t0 < 8) { if (gen.next().done) { res({out, kind}); return; } } requestAnimationFrame(work); };
    requestAnimationFrame(work);
  });
  return viaWorker().then(d => d || viaMain()).then(({out, kind}) => {
    const cv = document.createElement('canvas'); cv.width = Wm; cv.height = Hm;
    const ctx = cv.getContext('2d');
    ctx.putImageData(new ImageData(out, Wm, Hm), 0, 0);
    mapExtras(ctx, Wm, Hm, kind, M);
    const data = cv.toDataURL('image/jpeg', .86);
    try { localStorage.setItem(KEY, data); } catch (_) {}
    return new Promise(res => cv.toBlob(b => res(b ? URL.createObjectURL(b) : data), 'image/jpeg', .9));
  });
}
