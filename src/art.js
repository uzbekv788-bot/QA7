/* =========================================================
   Иллюстрации: всё рисуется кодом (SVG), без чужих картинок
   ========================================================= */
function rng(seed){ return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const f1 = n => Math.round(n * 10) / 10;

/* Пальма. mirror — наклон влево */
function palm(o){
  const {x, y, h, lean = .12, trunk = '#8b5e3c', band = '#6b4529', leaves = ['#2f9a63', '#237a4e'], rib = 'rgba(255,255,255,.25)', nut = '#5b3a22', mirror = false} = o;
  const d = mirror ? -1 : 1, tx = x + d * lean * h, ty = y - h;
  const c1x = x + d * lean * h * .05, c1y = y - h * .4, c2x = x + d * lean * h * .55, c2y = y - h * .82;
  const w = Math.max(5, h / 46);
  const bez = t => { const u = 1 - t; return {x: u*u*u*x + 3*u*u*t*c1x + 3*u*t*t*c2x + t*t*t*tx, y: u*u*u*y + 3*u*u*t*c1y + 3*u*t*t*c2y + t*t*t*ty}; };
  let s = `<path fill="${trunk}" d="M${f1(x - w*1.4)} ${y} C${f1(c1x - w*1.1)} ${f1(c1y)} ${f1(c2x - w*.85)} ${f1(c2y)} ${f1(tx - w*.6)} ${f1(ty)} L${f1(tx + w*.6)} ${f1(ty)} C${f1(c2x + w*.85)} ${f1(c2y)} ${f1(c1x + w*1.1)} ${f1(c1y)} ${f1(x + w*1.4)} ${y}Z"/>`;
  if (band) for (let t = .06; t < .94; t += .065) { const p = bez(t), ww = w * (1.4 - .8 * t); s += `<path d="M${f1(p.x - ww)} ${f1(p.y)} q${f1(ww)} ${f1(-w*.45)} ${f1(ww*2)} 0" stroke="${band}" stroke-width="${f1(w*.28)}" fill="none" opacity=".6"/>`; }
  const k = h / 430;
  const L = 'M0 0C34 -40 96 -40 140 6C104 -14 52 -16 0 0Z', R = 'M0 0C38 -30 92 -30 136 4';
  const right = [[-74, .82], [-44, 1], [-16, 1.06], [10, 1], [36, .9]], left = [[-66, .86], [-38, 1], [-12, 1.04], [16, .96], [42, .84]];
  const leaf = (tr, i) => `<path d="${L}" fill="${leaves[i % 2]}" transform="${tr}"/>` + (rib ? `<path d="${R}" fill="none" stroke="${rib}" stroke-width="2" transform="${tr}"/>` : '');
  right.forEach(([a, z], i) => s += leaf(`translate(${f1(tx)} ${f1(ty)}) rotate(${a}) scale(${f1(k*z*100)/100})`, i));
  left.forEach(([a, z], i) => s += leaf(`translate(${f1(tx)} ${f1(ty)}) scale(-1 1) rotate(${a}) scale(${f1(k*z*100)/100})`, i + 1));
  s += `<path d="${L}" fill="${leaves[0]}" transform="translate(${f1(tx)} ${f1(ty)}) rotate(-98) scale(${f1(k*72)/100})"/>`;
  if (nut) [[-6, 10], [7, 12], [0, 19]].forEach(([dx, dy]) => s += `<circle cx="${f1(tx + dx*k)}" cy="${f1(ty + dy*k)}" r="${f1(7*k)}" fill="${nut}"/>`);
  return s;
}
/* Силуэт города */
function skyline(o){
  const {x0, x1, base, minH, maxH, minW = 30, maxW = 90, colors, seed = 1, windows = false, winColors = [], antenna = 0} = o;
  const r = rng(seed); let s = '', w = '';
  for (let x = x0; x < x1;) {
    const bw = minW + r() * (maxW - minW), tall = r() > .8, bh = tall ? maxH * (.7 + r() * .3) : minH + r() * (maxH - minH) * .6, y = base - bh;
    s += `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(bw)}" height="${f1(bh + 2)}" fill="${colors[Math.floor(r() * colors.length)]}"/>`;
    if (tall && antenna && r() > .4) s += `<rect x="${f1(x + bw/2 - 1.5)}" y="${f1(y - 34)}" width="3" height="34" fill="${colors[0]}"/><circle cx="${f1(x + bw/2)}" cy="${f1(y - 36)}" r="3.5" fill="#ff4d6d"/>`;
    if (windows) for (let wy = y + 10; wy < base - 8; wy += 13) for (let wx = x + 6; wx < x + bw - 7; wx += 11)
      if (r() > .7) w += `<rect x="${f1(wx)}" y="${f1(wy)}" width="5" height="6" fill="${winColors[Math.floor(r() * winColors.length)]}" opacity="${(.45 + r() * .5).toFixed(2)}"/>`;
    x += bw + r() * 6;
  }
  return s + w;
}
const island = (cx, cy, w, h, c) => `<path fill="${c}" d="M${cx - w} ${cy}Q${cx - w*.5} ${cy - h*1.25} ${cx} ${cy - h}Q${cx + w*.55} ${cy - h*1.2} ${cx + w} ${cy}Z"/>`;
function shimmer(seed, x0, x1, y0, y1, n, color, op = .5){
  const r = rng(seed); let s = '';
  for (let i = 0; i < n; i++) { const y = y0 + Math.pow(r(), 1.6) * (y1 - y0), len = 14 + r() * 60 * (1 + (y - y0) / (y1 - y0)); s += `<rect x="${f1(x0 + r() * (x1 - x0))}" y="${f1(y)}" width="${f1(len)}" height="${f1(2 + (y - y0) / 120)}" rx="2" fill="${color}" opacity="${(op * (.4 + r() * .6)).toFixed(2)}"/>`; }
  return s;
}
const sunSVG = (id, x, y, r, c0, c1, glow) => `<defs><radialGradient id="${id}s"><stop offset="0" stop-color="${c0}"/><stop offset="1" stop-color="${c1}"/></radialGradient><radialGradient id="${id}g"><stop offset="0" stop-color="${glow}"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient></defs><circle cx="${x}" cy="${y}" r="${r * 3}" fill="url(#${id}g)"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id}s)"/>`;
const lin = (id, stops, vertical = true) => `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;

/* =========================================================
   Миры. VW — ширина viewBox (1600 альбомная, 700 портретная)
   ========================================================= */
function worldArt(i, VW){
  const P = VW < 1000, H = 620, X = f => f1(f * VW);
  if (i === 0) return {
    sky: 'linear-gradient(180deg,#9ad8f7 0%,#cdeefa 36%,#ffe6d6 57%,#ffcfb8 63%)',
    layers: [
      [.12, sunSVG('w0', X(P ? .72 : .7), 560, P ? 70 : 92, '#fffbe6', '#ffe08a', 'rgba(255,236,170,.7)') + island(X(.12), H + 2, X(.2), 34, '#a6d8cf') +
        skyline({x0: X(P ? .5 : .58), x1: X(.99), base: H + 2, minH: 40, maxH: 200, minW: 22, maxW: 60, colors: ['#c9b8ea', '#b9a7e2', '#d8ccf3'], seed: 3})],
      [.38, `<defs>${lin('w0sea', [[0, '#5fd5e6'], [.4, '#2cb6d2'], [1, '#1590b6']])}</defs><rect x="0" y="${H}" width="${VW}" height="${1000 - H}" fill="url(#w0sea)"/>` +
        shimmer(5, 0, VW, H + 8, 960, P ? 50 : 110, '#fff', .55) +
        `<g transform="translate(${X(.3)} ${H + 20})"><path d="M0 0h60l-8 12h-46z" fill="#fff"/><path d="M28 -2V-70L56 -4z" fill="#fff"/><path d="M24 -4V-56L4 -4z" fill="#ff9fb4"/></g>` +
        `<path d="M0 ${P ? 840 : 800}C${X(.2)} 770 ${X(.36)} 850 ${X(.52)} 1000L0 1000Z" fill="#f8e4b8"/><path d="M0 ${P ? 836 : 796}C${X(.2)} 766 ${X(.36)} 846 ${X(.52)} 1000" fill="none" stroke="#fff" stroke-width="6" opacity=".7"/>`],
      [.9, `<g transform="translate(${X(.2)} 920)"><rect x="-3" y="-120" width="6" height="140" fill="#fff"/><path d="M-90 -112Q0 -170 90 -112Z" fill="#ff5f7e"/><path d="M-30 -112Q0 -170 30 -112Z" fill="#fff"/></g>` +
        palm({x: X(P ? .86 : .9), y: 1010, h: P ? 380 : 640, lean: .16, mirror: true}) + palm({x: X(P ? 1.02 : .99), y: 1010, h: P ? 300 : 520, lean: .12, mirror: true, leaves: ['#36a96d', '#28845a']})]
    ]
  };
  if (i === 1) return {
    sky: 'linear-gradient(180deg,#3b4fb8 0%,#8a63bd 30%,#f08aa0 50%,#ffc07a 62%)', dark: true,
    layers: [
      [.12, sunSVG('w1', X(P ? .5 : .34), 600, P ? 80 : 110, '#ffe2a3', '#ff8e5a', 'rgba(255,170,110,.7)') +
        island(X(.62), H + 2, X(.06), 22, '#6b4a8a') + island(X(.86), H + 2, X(.11), 40, '#5b3d7a') +
        palm({x: X(.84), y: H - 14, h: 110, lean: .2, trunk: '#4a2f6a', band: '', leaves: ['#4a2f6a', '#4a2f6a'], rib: '', nut: ''}) +
        palm({x: X(.9), y: H - 18, h: 86, lean: .14, trunk: '#4a2f6a', band: '', leaves: ['#4a2f6a', '#4a2f6a'], rib: '', nut: '', mirror: true}) +
        `<g fill="#4a2f6a"><rect x="${X(.7)}" y="${H - 48}" width="70" height="32"/><path d="M${X(.7) - 8} ${H - 48}l43 -22 43 22z"/>${[6, 30, 56].map(d => `<rect x="${X(.7) + d}" y="${H - 16}" width="3" height="20"/>`).join('')}</g>`],
      [.22, `<g transform="translate(${X(P ? .62 : .76)} ${P ? 300 : 250}) scale(${P ? .8 : 1})" fill="#3b2a5c"><path d="M0 0c30-6 90-6 120 0l14-14h10l-6 18c-50 10-110 10-138-4z"/><path d="M50 -2l-14 -26h16l22 26z"/><rect x="34" y="8" width="3" height="16"/><rect x="88" y="8" width="3" height="16"/><path d="M20 24h90l-6 6h-80z"/></g>`],
      [.4, `<defs>${lin('w1sea', [[0, '#f6a28c'], [.35, '#b47ab4'], [1, '#3e4d9a']])}</defs><rect x="0" y="${H}" width="${VW}" height="${1000 - H}" fill="url(#w1sea)"/>` +
        Array.from({length: 14}, (_, k) => `<rect x="${f1(X(P ? .5 : .34) - (90 - k * 5))}" y="${H + 10 + k * k * 2.2}" width="${180 - k * 10}" height="${3 + k * .4}" rx="2" fill="#ffd28a" opacity="${(.75 - k * .04).toFixed(2)}"/>`).join('') +
        shimmer(9, 0, VW, H + 10, 980, P ? 30 : 70, '#ffd7e6', .35)],
      [.9, `<g fill="#2d1d45">${[.74, .8, .86, .92, .98].map((f, k) => `<rect x="${X(P ? f - .08 : f)}" y="${760 - k * 30}" width="${22 + k * 6}" height="${300}" rx="4"/>`).join('')}<path d="M${X(P ? .64 : .72)} 790L${VW} ${640}V${680}L${X(P ? .64 : .72)} ${830}Z"/></g>` +
        `<path d="M${X(P ? .66 : .74)} 770Q${X(P ? .7 : .78)} 800 ${X(P ? .76 : .84)} 755" stroke="#2d1d45" stroke-width="4" fill="none"/>`]
    ]
  };
  if (i === 2) return {
    sky: 'linear-gradient(180deg,#8ecae6 0%,#cfe5e8 32%,#f4dcb0 54%,#f1b98a 62%)',
    layers: [
      [.12, sunSVG('w2', X(.8), 170, 56, '#fffef6', '#fff3cf', 'rgba(255,250,225,.8)') +
        `<rect x="0" y="${H - 20}" width="${VW}" height="40" fill="#d9c08e"/>` +
        Array.from({length: P ? 3 : 7}, (_, k) => `<ellipse cx="${X(.08 + k * (P ? .32 : .14))}" cy="${H - 18}" rx="${40 + (k % 3) * 14}" ry="${20 + (k % 2) * 8}" fill="#9aab6c"/>`).join('') +
        `<g fill="#8c7a6e" transform="translate(${X(P ? .1 : .045)} ${H - 20})"><rect x="-18" y="-110" width="4" height="110"/><rect x="14" y="-110" width="4" height="110"/><rect x="-26" y="-150" width="52" height="40" rx="18"/><rect x="-2" y="-170" width="4" height="22"/></g>` +
        Array.from({length: 6}, (_, k) => `<rect x="${X(.36 + k * .12)}" y="${H - 96}" width="4" height="78" fill="#8c7a6e"/><rect x="${X(.36 + k * .12) - 12}" y="${H - 92}" width="28" height="3" fill="#8c7a6e"/>`).join('') +
        `<path d="M${X(.36) + 2} ${H - 90}${Array.from({length: 5}, (_, k) => `Q${X(.42 + k * .12)} ${H - 70} ${X(.48 + k * .12) + 2} ${H - 90}`).join('')}" fill="none" stroke="#8c7a6e" stroke-width="1.5"/>`],
      [.4, `<rect x="0" y="${H}" width="${VW}" height="${1000 - H}" fill="#e0c493"/><path d="M${X(P ? -.2 : .2)} 1000L${X(.52)} ${H + 2}H${X(.58)}L${X(P ? 1.3 : .95)} 1000Z" fill="#6f6268"/>` +
        Array.from({length: 8}, (_, k) => { const t = Math.pow((k + 1) / 9, 1.8), y = H + 6 + t * 380, x = X(.55) + (P ? 0 : X(.0)) ; return `<rect x="${f1(x - 2 - t * 6)}" y="${f1(y)}" width="${f1(4 + t * 12)}" height="${f1(6 + t * 40)}" fill="#f3e3a8"/>`; }).join('') +
        `<g transform="translate(${X(P ? .62 : .66)} ${H + 60})"><rect x="0" y="-70" width="${P ? 240 : 420}" height="70" fill="#8fd3cc"/><rect x="-10" y="-84" width="${P ? 260 : 440}" height="16" fill="#e98b6d"/>${Array.from({length: P ? 5 : 9}, (_, k) => `<rect x="${14 + k * 46}" y="-50" width="20" height="50" fill="#ff8a7a"/><rect x="${36 + k * 46}" y="-48" width="12" height="16" fill="#fff6e0"/>`).join('')}</g>`],
      [.9, `<g transform="translate(${X(P ? .8 : .8)} ${P ? 1150 : 1000}) scale(${P ? .8 : 1})"><rect x="-9" y="-640" width="18" height="640" fill="#5a4b55"/><rect x="-150" y="-700" width="300" height="130" rx="22" fill="#ff6b5b"/><rect x="-140" y="-690" width="280" height="110" rx="16" fill="none" stroke="#ffe7a0" stroke-width="4" stroke-dasharray="2 12" stroke-linecap="round"/>` +
        `<text x="0" y="-616" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif" font-size="66" font-weight="800" fill="#fff" letter-spacing="2">MOTEL</text>` +
        `<path d="M-120 -540h170l40 -30v60l-40 -30" fill="#ffd35a"/><text x="-40" y="-528" text-anchor="middle" font-family="-apple-system,Helvetica,Arial,sans-serif" font-size="30" font-weight="700" fill="#5a4b55">VACANCY</text></g>` +
        palm({x: X(P ? .94 : .97), y: 1010, h: P ? 340 : 560, lean: .14, mirror: true, trunk: '#9a6a46', leaves: ['#4f9a55', '#3b7d44']})]
    ]
  };
  return {
    sky: 'linear-gradient(180deg,#060a26 0%,#141a52 40%,#4b237a 56%,#a83a7d 63%)', dark: true,
    layers: [
      [.1, (() => { const r = rng(11); let s = ''; for (let k = 0; k < (P ? 60 : 140); k++) s += `<circle cx="${f1(r() * VW)}" cy="${f1(r() * 480)}" r="${f1(.6 + r() * 1.6)}" fill="#fff" opacity="${(.3 + r() * .7).toFixed(2)}"/>`; return s; })() +
        sunSVG('w3', X(.82), 150, 44, '#ffffff', '#e4e0ff', 'rgba(200,190,255,.55)') +
        skyline({x0: -20, x1: VW + 20, base: H + 2, minH: 60, maxH: P ? 300 : 340, minW: 26, maxW: 80, colors: ['#1a1446', '#221a5c', '#16103c'], seed: 21, windows: true, winColors: ['#ff6fb1', '#6ff3ff', '#ffd68a', '#ffffff'], antenna: 1})],
      [.4, `<defs>${lin('w3sea', [[0, '#2a1760'], [.5, '#120c3a'], [1, '#07051c']])}</defs><rect x="0" y="${H}" width="${VW}" height="${1000 - H}" fill="url(#w3sea)"/>` +
        (() => { const r = rng(4); let s = ''; for (let k = 0; k < (P ? 14 : 34); k++) { const x = r() * VW, c = ['#ff4f9a', '#4fe6ff', '#ffd36b'][k % 3]; for (let j = 0; j < 9; j++) s += `<rect x="${f1(x + Math.sin(j * 1.7 + k) * 6)}" y="${H + 6 + j * 14}" width="${f1(10 + r() * 14)}" height="3" rx="1.5" fill="${c}" opacity="${(.55 - j * .05).toFixed(2)}"/>`; } return s; })() +
        `<rect x="0" y="930" width="${VW}" height="70" fill="#0b0726"/><rect x="0" y="928" width="${VW}" height="3" fill="#ff4f9a" opacity=".6"/>`],
      [.9, palm({x: X(P ? .88 : .9), y: 1010, h: P ? 380 : 660, lean: .16, mirror: true, trunk: '#0a0620', band: '', leaves: ['#0a0620', '#120b30'], rib: '', nut: ''}) +
        palm({x: X(P ? 1.04 : .99), y: 1010, h: P ? 300 : 520, lean: .1, mirror: true, trunk: '#0a0620', band: '', leaves: ['#120b30', '#0a0620'], rib: '', nut: ''}) +
        (P ? '' : palm({x: X(.02), y: 1010, h: 380, lean: .1, trunk: '#0a0620', band: '', leaves: ['#0a0620', '#120b30'], rib: '', nut: ''}))]
    ]
  };
}

/* Мини-иллюстрации для открыток (300×200) */
const MOTIF = {
  city: c => `<rect x="0" y="130" width="300" height="70" fill="${c}" opacity=".35"/>` + skyline({x0: 0, x1: 300, base: 140, minH: 20, maxH: 100, minW: 14, maxW: 34, colors: [c], seed: 7}),
  keys: c => `<rect x="0" y="140" width="300" height="60" fill="#fff" opacity=".25"/>` + island(150, 142, 110, 22, c) + palm({x: 140, y: 136, h: 80, lean: .2, trunk: c, band: '', leaves: [c, c], rib: '', nut: ''}) + palm({x: 175, y: 138, h: 62, lean: .2, trunk: c, band: '', leaves: [c, c], rib: '', nut: '', mirror: true}),
  swamp: c => `<rect x="0" y="140" width="300" height="60" fill="#fff" opacity=".2"/>` + Array.from({length: 18}, (_, k) => `<rect x="${10 + k * 16}" y="${110 + (k % 3) * 8}" width="3" height="${40 - (k % 3) * 8}" fill="${c}"/>`).join('') + `<path d="M110 160q20 -14 40 -3q14 -6 26 2q-30 8 -66 1z" fill="${c}"/>`,
  motel: c => `<rect x="0" y="150" width="300" height="50" fill="${c}" opacity=".3"/><rect x="30" y="110" width="170" height="44" fill="${c}"/><rect x="24" y="102" width="182" height="10" fill="${c}"/><rect x="232" y="40" width="6" height="114" fill="${c}"/><rect x="200" y="30" width="80" height="34" rx="8" fill="${c}"/>`,
  hills: c => `<path d="M0 200V150Q50 110 100 140T200 130T300 120V200Z" fill="${c}"/><path d="M0 200V170Q60 150 120 165T300 160V200Z" fill="${c}" opacity=".6"/><circle cx="150" cy="128" r="9" fill="none" stroke="${c}" stroke-width="4"/><circle cx="178" cy="128" r="9" fill="none" stroke="${c}" stroke-width="4"/><path d="M150 128l12 -14l16 14" stroke="${c}" stroke-width="4" fill="none"/>`,
  club: c => `<rect x="70" y="80" width="160" height="120" fill="${c}"/><path d="M150 72c-14-26-52-12-36 18l36 32 36-32c16-30-22-44-36-18z" fill="none" stroke="#ff6fb1" stroke-width="6"/>`,
  bank: c => `<path d="M60 90L150 50L240 90Z" fill="${c}"/><rect x="64" y="92" width="172" height="8" fill="${c}"/>${[0, 1, 2, 3, 4].map(k => `<rect x="${76 + k * 34}" y="104" width="14" height="70" fill="${c}"/>`).join('')}<rect x="56" y="176" width="188" height="12" fill="${c}"/>`
};
function postcardSVG(p, id){
  return `<svg viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>${lin('pc' + id, [[0, p.g[0]], [1, p.g[1]]])}</defs><rect width="300" height="200" fill="url(#pc${id})"/><circle cx="${p.sx || 220}" cy="${p.sy || 70}" r="30" fill="#fff" opacity=".85"/>${MOTIF[p.motif](p.c || 'rgba(20,10,40,.55)')}</svg>`;
}
