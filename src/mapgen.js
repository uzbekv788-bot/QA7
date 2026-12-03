/* =========================================================
   Рельеф карты Леониды — процедурно, прямо в браузере.
   Высоты → отмывка рельефа → тени, «пройденные» к солнцу
   (проход по направлению света) → цвет. Генератор отдаёт
   управление каждые несколько строк, чтобы загрузчик не замирал.
   ========================================================= */
const COAST = [[0, -.05], [1.05, -.05], [1.05, .16], [.93, .22], [.9, .3], [.87, .41], [.855, .5], [.85, .58], [.81, .67], [.75, .75], [.67, .8], [.6, .83],
  [.53, .8], [.47, .73], [.42, .66], [.36, .6], [.3, .55], [.25, .5], [.2, .47], [.13, .45], [.06, .42], [-.05, .41]];
const ROADS = [
  [[.25, .46], [.33, .45], [.42, .44], [.55, .47], [.68, .47], [.83, .5]],
  [[.83, .5], [.85, .4], [.87, .3], [.9, .2], [.96, .08], [1, .02]],
  [[.55, .47], [.56, .36], [.56, .24], [.52, .13], [.47, 0]],
  [[.56, .24], [.45, .19], [.33, .15], [.22, .12]],
  [[.25, .46], [.17, .4], [.08, .36], [0, .34]],
  [[.83, .5], [.8, .6], [.74, .7], [.66, .77], [.6, .82]]
];
const KEYS_CURVE = t => { const u = 1 - t; return [u * u * .6 + 2 * u * t * .48 + t * t * .3, u * u * .86 + 2 * u * t * .965 + t * t * .925]; };

function* mapGen(Wm, Hm, out){
  const S = Wm / 800, N = Wm * Hm;
  const hgt = new Float32Array(N), kind = new Uint8Array(N), shade = new Float32Array(N);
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
  const keys = Array.from({length: 17}, (_, i) => { const [x, y] = KEYS_CURVE(i / 16); return [x * Wm, y * Hm, (6 + 8 * hash(i, 3, 9)) * S * (i < 3 ? 1.5 : 1)]; });
  const G = (x, y, cx, cy, sx, sy) => { const dx = (x - cx * Wm) / (sx * S), dy = (y - cy * Hm) / (sy * S); return Math.exp(-.5 * (dx * dx + dy * dy)); };
  const SEA = 0, BEACH = 1, LAND = 2, FOREST = 3, SWAMP = 4, MARSH = 5, FARM = 6, URBAN = 7, STREET = 8, PARK = 9, ROCK = 10;

  const P3 = {
    deep: [32, 128, 176], mid: [58, 172, 206], shallow: [128, 220, 228], foam: [214, 245, 240], beach: [243, 226, 178],
    low: [146, 206, 120], low2: [120, 184, 102], forest: [62, 134, 82], forest2: [44, 108, 68], rock: [164, 150, 128], rock2: [206, 196, 178],
    swamp: [108, 162, 112], marsh: [86, 168, 166], street: [200, 202, 208], park: [128, 196, 108], hedge: [150, 186, 110]
  };
  const farm = [[190, 216, 122], [216, 206, 132], [154, 198, 112], [228, 198, 122], [172, 208, 142], [204, 222, 150]];
  const roofs = [[232, 232, 236], [208, 212, 222], [240, 218, 206], [192, 200, 214], [246, 200, 210], [184, 226, 228], [250, 232, 214]];
  const base = new Float32Array(N * 3);
  let cr = 0, cg = 0, cb = 0;
  const set = col => { cr = col[0]; cg = col[1]; cb = col[2]; };
  const blend = (col, t) => { if (t <= 0) return; cr += (col[0] - cr) * t; cg += (col[1] - cg) * t; cb += (col[2] - cb) * t; };
  const lerp3 = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];

  /* проход 1: высоты, типы поверхности и базовый цвет (границы регионов размыты шумом, высоты непрерывны) */
  for (let y = 0; y < Hm; y++) {
    for (let x = 0; x < Wm; x++) {
      const i = y * Wm + x;
      const w1 = fbm(x / (70 * S), y / (70 * S), 3, 1) - .5, w2 = vn(x / (14 * S), y / (14 * S), 20) - .5;
      let d = -sdPoly(x + .5, y + .5) + w1 * 44 * S + w2 * 8 * S;
      if (y > .6 * Hm) for (const [kx, ky, kr] of keys) { const kd = kr - Math.hypot((x - kx) * .8, y - ky) + w2 * 5 * S; if (kd > d) d = kd; }
      if (d <= 0) {
        kind[i] = SEA;
        const ds = -d / S, n = vn(x / (3 * S), y / (1.6 * S), 70) * .06 - .03;
        set(ds < 2.2 ? P3.foam : ds < 26 ? lerp3(P3.shallow, P3.mid, (ds - 2.2) / 24) : lerp3(P3.mid, P3.deep, Math.min(1, (ds - 26) / 110)));
        base[i * 3] = cr * (1 + n); base[i * 3 + 1] = cg * (1 + n); base[i * 3 + 2] = cb * (1 + n);
        continue;
      }
      const nb = vn(x / (28 * S), y / (28 * S), 33), nf = vn(x / (12 * S), y / (12 * S), 34);
      let h = Math.min(d, 40 * S) / (40 * S) * 3 * S + fbm(x / (50 * S), y / (50 * S), 3, 4) * 5 * S, k = LAND;
      const gk = G(x, y, .3, .13, 125, 85), ga = G(x, y, .56, .25, 115, 70), gg = G(x, y, .62, .64, 62, 92),
            gv = G(x, y, .825, .5, 34, 92), gc = G(x, y, .835, .47, 16, 26), gp = G(x, y, .255, .455, 26, 18);
      set(lerp3(P3.low, P3.low2, nf));
      if (gk > .02) {
        h += (gk - .02) * (24 + 80 * ridged(x / (40 * S), y / (40 * S), 30)) * S;
        const fw = sstep(.15, .27, gk * (.75 + .5 * nb));
        if (fw > 0) { blend(lerp3(P3.forest, P3.forest2, vn(x / (2.2 * S), y / (2.2 * S), 90)), fw); if (fw > .5) k = FOREST; }
        const rk = sstep(52 * S, 76 * S, h);
        if (rk > 0) { blend(lerp3(P3.rock, P3.rock2, sstep(70 * S, 100 * S, h)), rk); if (rk > .5) k = ROCK; }
      }
      if (ga > .03) {
        h += (ga - .03) * 9 * S * fbm(x / (26 * S), y / (26 * S), 2, 40);
        const fm = sstep(.3, .42, ga * (.7 + .6 * nb)) * (k === LAND ? 1 : 0);
        if (fm > 0) {
          const fy = Math.floor(y / (18 * S)), off = hash(fy, 1, 71) * 30 * S, fx = Math.floor((x + off) / (30 * S));
          const edge = (x + off) % (30 * S) < 1 || y % (18 * S) < 1;
          blend(edge ? P3.hedge : farm[Math.floor(hash(fx, fy, 7) * farm.length)], fm * .85); k = FARM;
        }
      }
      const sw = sstep(.12, .5, gg);
      if (sw > 0) {
        h *= 1 - .85 * sw;
        const sc = sstep(.24, .36, gg * (.7 + .6 * nb));
        if (sc > 0) {
          blend(lerp3(P3.swamp, P3.low2, vn(x / (6 * S), y / (6 * S), 95)), sc); k = SWAMP;
          const ch = Math.abs(vn(x / (22 * S), y / (22 * S), 51) - .5);
          const mw = sstep(.22, .5, gg * (.8 + .4 * nb));
          if (mw > 0 && (ch < (.012 + .03 * gg) * mw || fbm(x / (7 * S), y / (7 * S), 2, 55) > 1 - .34 * mw)) { k = MARSH; h *= .6; set(P3.marsh); }
        }
      }
      if (d < (3 + w2 * 4) * S && k !== ROCK) { k = BEACH; h = Math.min(h, 1); set(P3.beach); }
      const tv = gv * (.55 + .9 * nf), tp = gp * (.55 + .9 * nf);
      if ((tv > .32 || tp > .45) && d > 2.5 * S) {
        const cs = Math.max(6, Math.round(8 * S)), cx = Math.floor(x / cs), cy = Math.floor(y / cs), lx = x - cx * cs, ly = y - cy * cs;
        if (lx < 2 || ly < 2) { k = STREET; h = .3 * S; set(P3.street); }
        else if (hash(cx, cy, 8) < .08) { k = PARK; h = .6 * S; set(P3.park); }
        else { k = URBAN; h = (1.4 + Math.pow(hash(cx, cy, 5), 2) * (2 + 13 * gc + (tv > .32 ? 3 : 0))) * S; set(roofs[Math.floor(hash(cx, cy, 6) * roofs.length)]); }
      }
      kind[i] = k; hgt[i] = h; base[i * 3] = cr; base[i * 3 + 1] = cg; base[i * 3 + 2] = cb;
    }
    if (y % 4 === 3) yield y / Hm * .6;
  }

  /* проход 2: тени — проход по направлению к солнцу (свет сверху слева) */
  const Lx = -.55, Ly = -.6, Lz = .58, len = Math.hypot(Lx, Ly), dx = -Lx / len, dy = -Ly / len, tanE = Lz / len;
  const a = dx, b = dy, w10 = a * (1 - b), w01 = (1 - a) * b, w11 = a * b, ws = w10 + w01 + w11;
  const sweep = new Float32Array(N);
  for (let y = 0; y < Hm; y++) {
    for (let x = 0; x < Wm; x++) {
      const i = y * Wm + x, h = hgt[i];
      let up = 0;
      if (x > 0 && y > 0) up = (w10 * sweep[i - 1] + w01 * sweep[i - Wm] + w11 * sweep[i - Wm - 1]) / ws - tanE;
      const s = Math.max(h, up); sweep[i] = s;
      shade[i] = clamp((s - h) / (2.5 * S), 0, 1);
    }
  }
  yield .65;

  /* проход 3: свет и тени */
  for (let y = 0; y < Hm; y++) {
    for (let x = 0; x < Wm; x++) {
      const i = y * Wm + x, k = kind[i];
      let lit = 1;
      if (k !== SEA && k < URBAN && x > 0 && y > 0 && x < Wm - 1 && y < Hm - 1) {
        const gx = (hgt[i + 1] - hgt[i - 1]) * .5, gy = (hgt[i + Wm] - hgt[i - Wm]) * .5, nl = Math.hypot(gx, gy, 1);
        lit = clamp(((-gx * Lx - gy * Ly + Lz) / nl) / Lz, .45, 1.3);
      }
      const f = lit * (1 - .4 * shade[i]) * (1 + (hash(x, y, 99) - .5) * .05), o = i * 4;
      out[o] = base[i * 3] * f; out[o + 1] = base[i * 3 + 1] * f; out[o + 2] = base[i * 3 + 2] * f; out[o + 3] = 255;
    }
    if (y % 8 === 7) yield .65 + y / Hm * .35;
  }
}

/* Дороги, мосты к островам, река, подписи морей */
function mapExtras(ctx, Wm, Hm){
  const S = Wm / 800, P = ([x, y]) => [x * Wm, y * Hm];
  const line = (pts, w, col) => { ctx.beginPath(); pts.map(P).forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke(); };
  ctx.lineCap = ctx.lineJoin = 'round';
  /* река с гор к заливу */
  ctx.beginPath(); ctx.moveTo(.3 * Wm, .2 * Hm);
  ctx.bezierCurveTo(.26 * Wm, .28 * Hm, .36 * Wm, .32 * Hm, .3 * Wm, .4 * Hm); ctx.bezierCurveTo(.27 * Wm, .44 * Hm, .3 * Wm, .47 * Hm, .29 * Wm, .53 * Hm);
  ctx.lineWidth = 2.2 * S; ctx.strokeStyle = 'rgba(70,165,200,.85)'; ctx.stroke();
  /* шоссе к островам */
  const keys = Array.from({length: 24}, (_, i) => KEYS_CURVE(i / 23));
  line([[.6, .82], ...keys], 3.2 * S, 'rgba(255,255,255,.55)');
  line([[.6, .82], ...keys], 1.4 * S, 'rgba(120,120,130,.8)');
  for (const r of ROADS) { line(r, 4 * S, 'rgba(0,0,0,.12)'); line(r, 2.4 * S, '#fff7e8'); }
  ctx.font = `600 ${Math.round(13 * S)}px -apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif`;
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.textAlign = 'center';
  if (ctx.letterSpacing !== undefined) ctx.letterSpacing = `${4 * S}px`;
  ctx.fillText('ЗАЛИВ', .2 * Wm, .7 * Hm); ctx.fillText('ОКЕАН', .95 * Wm, .76 * Hm);
  /* роза ветров */
  const cx = .1 * Wm, cy = .88 * Hm, R = 26 * S;
  ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = 'rgba(255,255,255,.85)';
  for (let k = 0; k < 4; k++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, -R); ctx.lineTo(5 * S, 0); ctx.lineTo(-5 * S, 0); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = '#ff375f'; ctx.beginPath(); ctx.moveTo(0, -R); ctx.lineTo(5 * S, 0); ctx.lineTo(-5 * S, 0); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.font = `700 ${Math.round(11 * S)}px -apple-system,Helvetica,Arial,sans-serif`; ctx.fillStyle = 'rgba(255,255,255,.9)';
  ctx.fillText('N', cx, cy - R - 6 * S);
}
