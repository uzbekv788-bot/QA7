#!/usr/bin/env python3
"""Перерисовывает карту Леониды по эталонному изображению в 4K (3840×2880).

Эталон размечается на классы (море, город, лес, поля, болота, пляжи, дороги),
подписи эталона удаляются, границы сглаживаются при увеличении, дороги
выделяются отдельно. Затем карта раскрашивается заново в двух палитрах:
светлой и ночной «Вайс-Сити». Подписи рисуются по-русски.

    python3 tools/trace_map.py <эталон.png> src/
"""
import sys
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as ndi

REF, OUT = sys.argv[1], sys.argv[2].rstrip('/')
rgb = np.array(Image.open(REF).convert('RGB'))
H0, W0 = rgb.shape[:2]
OX, W1, H1 = 312, 1580, 1185          # эталон вписан в рамку 4:3 с запасом моря
OW, OH = 3840, 2880
K = OW / W1
rng = np.random.default_rng(7)

lab = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB).astype(np.float32)
L = lab[..., 0]
WATER, MARSH, URBAN, SAND, FOREST, GREEN, PALE, FARM, WHITE, DARK = range(10)
P = [
 [[83,174,202],[68,158,185],[101,170,184],[58,148,178],[95,180,210]],
 [[90,158,158],[100,160,150]],
 [[175,188,192],[195,209,210],[185,195,200],[165,178,186]],
 [[209,206,172],[228,212,160],[235,220,170]],
 [[101,152,122],[92,142,112]],
 [[117,164,142],[126,171,153]],
 [[154,181,177],[145,178,165]],
 [[132,161,118],[150,163,105],[160,170,110]],
 [[244,248,249],[225,233,236]],
 [[77,101,102],[50,70,75]],
]
protos, pid = [], []
for i, cs in enumerate(P):
    for c in cs:
        protos.append(cv2.cvtColor(np.uint8([[c]]), cv2.COLOR_RGB2LAB)[0, 0].astype(np.float32)); pid.append(i)
protos, pid = np.array(protos), np.array(pid)
cls = pid[((lab[:, :, None, :] - protos[None, None]) ** 2).sum(-1).argmin(-1)]

# --- подписи эталона ---
boxes = [(419,112,567,138),(566,322,737,350),(285,371,425,399),(393,476,603,512),(632,637,813,665),(285,897,453,925)]
inbox = np.zeros((H0, W0), bool)
for x0, y0, x1, y1 in boxes: inbox[y0:y1, x0:x1] = True
text = inbox & np.isin(cls, [WHITE, DARK, PALE, URBAN])
text = ndi.binary_dilation(text, iterations=1) & inbox

# --- дороги: светлые тонкие линии ---
top = L - ndi.grey_opening(L, size=(5, 5))
road = np.clip((top - 6) / 22, 0, 1)
road[cls == WHITE] = np.maximum(road[cls == WHITE], .9)
road[inbox] = 0
water0 = ndi.binary_closing(cls == WATER, np.ones((5, 5)))
dland = ndi.distance_transform_edt(water0)
yy, xx = np.mgrid[0:H0, 0:W0]
border_line = water0 & (dland > 1) & (xx < 300) & (yy > 200) & (yy < 620)  # граница округа в море
road[border_line] = 0
cls[border_line] = WATER
road[(water0) & (dland > 14)] = 0
lab_r, n = ndi.label(road > .3)
sizes = ndi.sum(np.ones_like(road), lab_r, range(n + 1))
road[(sizes[lab_r] < 12) & (lab_r > 0)] = 0

# --- чистка классов ---
unknown = text | np.isin(cls, [WHITE, DARK]) | (road > .35)
idx = ndi.distance_transform_edt(unknown, return_distances=False, return_indices=True)
cls = cls[idx[0], idx[1]]
def majority(c, n=8, s=.8):
    best = np.full(c.shape, -1.0, np.float32); out = np.zeros_like(c)
    for k in range(n):
        m = cv2.GaussianBlur((c == k).astype(np.float32), (0, 0), s)
        upd = m > best; best[upd] = m[upd]; out[upd] = k
    return out
cls = majority(majority(cls))

# рельеф из яркости эталона (без дорог)
Lr = np.where(road > .2, ndi.median_filter(L, 5), L)
Lr = np.where(inbox, cv2.GaussianBlur(Lr, (0, 0), 4), Lr)
relief = np.clip(Lr - cv2.GaussianBlur(Lr, (0, 0), 5), -12, 12)
relief[cls == WATER] = 0

# --- рамка 4:3 и дорисовка южных островов Кис ---
C = np.full((H1, W1), WATER, np.int32); C[:H0, OX:OX + W0] = cls
R = np.zeros((H1, W1), np.float32); R[:H0, OX:OX + W0] = road
E = np.zeros((H1, W1), np.float32); E[:H0, OX:OX + W0] = relief
def o2e(x, y):  # координаты официальной карты → рамка
    return 535 + (x - 800) * .759 + OX, 690 + (y - 1150) * .759
def P2(pts): return np.array([[round(x + OX), round(y)] for x, y in pts], np.int32)
def island(pts, w, core=GREEN):
    a = P2(pts)
    cv2.polylines(C, [a], False, SAND, w, cv2.LINE_8)
    if w > 4: cv2.polylines(C, [a], False, core, w - 4, cv2.LINE_8)
low = C.copy()
island([(497,1126),(482,1142),(468,1153)], 11, URBAN)                     # окончание Ки-Ленто
cv2.fillPoly(C, [P2([(196,1126),(278,1126),(270,1139),(240,1146),(212,1144),(198,1136)])], URBAN)   # Майл-Зиро
cv2.polylines(C, [P2([(196,1128),(212,1146),(242,1148),(272,1140),(280,1126)])], False, SAND, 3)
island([(372,1163),(395,1168),(420,1170),(445,1167),(463,1160)], 7)         # Абисмо-Ки
island([(418,1137),(430,1141),(440,1137)], 6)                               # Марун-Ки
for pts, w in [([(318,1136),(330,1140)],4),([(352,1146),(362,1148)],4),([(458,1150),(466,1152)],3),([(300,1131),(309,1134)],3)]:
    island(pts, w)
C[:H0 - 6, :] = np.where(np.arange(W1)[None, :] >= 0, low[:H0 - 6, :], 0)   # выше среза эталона ничего не меняем
hw = P2([(468,1152),(440,1158),(421,1160),(383,1150),(345,1143),(318,1136),(296,1128),(284,1118)])
tmp = np.zeros_like(R); cv2.polylines(tmp, [hw], False, 1.0, 1, cv2.LINE_AA)
R = np.maximum(R, tmp * (np.arange(H1)[:, None] >= H0 - 2))

# --- увеличение до 4K ---
def up(a, interp=cv2.INTER_CUBIC): return cv2.resize(a, (OW, OH), interpolation=interp)
best = np.full((OH, OW), -9.0, np.float32); CK = np.zeros((OH, OW), np.uint8)
for k in range(8):
    m = up(cv2.GaussianBlur((C == k).astype(np.float32), (0, 0), .75))
    u = m > best; best[u] = m[u]; CK[u] = k
del best
RK = up(cv2.GaussianBlur(R, (0, 0), .35))
RK = np.clip((RK - .22) / .38, 0, 1); RK = RK * RK * (3 - 2 * RK)
EK = up(E)

water = CK == WATER
land = ~water
nc, comp = cv2.connectedComponents(water.astype(np.uint8), connectivity=4)
border = set(np.unique(np.concatenate([comp[0], comp[-1], comp[:, 0], comp[:, -1]])))
ocean = np.isin(comp, list(border)) & water
lake = water & ~ocean
dist = cv2.distanceTransform(water.astype(np.uint8), cv2.DIST_L2, 5)
shadow = cv2.GaussianBlur(np.roll(np.roll(land.astype(np.float32), 9, 0), 6, 1), (0, 0), 11)
fine = cv2.GaussianBlur(rng.standard_normal((OH, OW)).astype(np.float32), (0, 0), 1.3); fine /= fine.std() + 1e-6
coarse = up(cv2.GaussianBlur(rng.standard_normal((H1 // 4, W1 // 4)).astype(np.float32), (0, 0), 3)); coarse /= coarse.std() + 1e-6
# кварталы: сетка участков с разной яркостью
gy, gx = np.mgrid[0:OH, 0:OW]
cell = ((gx // 11) * 7919 + (gy // 9) * 104729) % 9973 / 9973.0
gap = ((gx % 11) == 0) | ((gy % 9) == 0)
rows = (np.sin((gx * .8 + gy * .35) * .9) > .2)            # ряды посадок на полях
coast = water & (dist < 4)
urb = (CK == URBAN).astype(np.float32)
city_glow = cv2.GaussianBlur(urb, (0, 0), 22)

FONT = '/usr/share/fonts/opentype/inter/'
def font(w, s): return ImageFont.truetype(FONT + {'b': 'Inter-Bold.otf', 's': 'Inter-SemiBold.otf', 'i': 'Inter-MediumItalic.otf', 'x': 'Inter-ExtraBold.otf', 'l': 'Inter-Light.otf'}[w], s)
def K2(x, y):
    ex, ey = o2e(x, y); return ex * K, ey * K
COUNTIES = [('ОКРУГ ЛАММОКС', 727, 402), ('ОКРУГ КЕЛЛИ', 612, 800), ('ОКРУГ ЛЕОНАРД', 1030, 742), ('ОКРУГ ВАЙС-ДЕЙЛ', 1075, 1160), ('ОКРУГ МАРИАНА', 590, 1478)]
PLACES = [('Вайс-Бич', 1250, 985), ('Оушен-Бич', 1240, 1050), ('Аэропорт VCIA', 820, 1196), ('Озеро Леонида', 885, 640), ('Хэмлет', 818, 1385),
          ('Майл-Зиро', 405, 1760), ('Уэйнинг-Сэндс', 1085, 652), ('Миллпорт', 962, 462), ('Бонанза', 703, 286), ('Капри', 420, 1062),
          ('Белвилл', 960, 795), ('Драпер-Айленд', 360, 603), ('Ки-Ленто', 838, 1668), ('Уотсон-Бэй', 632, 1408), ('Йорктаун', 0, 0)][:-1]
WATERS = [('Залив Леонида', 210, 1290), ('Атлантический океан', 1290, 600)]

def spaced(d, xy, s, f, fill, sp, anchor='mm', **kw):
    w = sum(d.textlength(ch, font=f) for ch in s) + sp * (len(s) - 1)
    x, y = xy[0] - w / 2, xy[1]
    for ch in s:
        d.text((x, y), ch, font=f, fill=fill, anchor='lm', **kw); x += d.textlength(ch, font=f) + sp

def labels(img, theme):
    im = Image.fromarray(img)
    halo = Image.new('L', im.size, 0); hd = ImageDraw.Draw(halo)
    txt = Image.new('RGBA', im.size, (0, 0, 0, 0)); td = ImageDraw.Draw(txt)
    shd = Image.new('RGBA', im.size, (0, 0, 0, 0)); sd = ImageDraw.Draw(shd)
    fc, fp, fw, ft = font('x', 50), font('s', 33), font('i', 44), font('l', 120)
    vice = theme == 'vice'
    for s, x, y in COUNTIES:
        p = K2(x, y)
        if vice: spaced(hd, p, s, fc, 150, 9, stroke_width=10)
        else: spaced(sd, p, s, fc, (28, 62, 74, 150), 9, stroke_width=4)
        spaced(td, p, s, fc, (255, 255, 255, 245) if not vice else (255, 210, 245, 240), 9)
    for s, x, y in PLACES:
        p = K2(x, y)
        hd.text(p, s, font=fp, fill=255 if not vice else 200, anchor='mm', stroke_width=7)
        td.text(p, s, font=fp, fill=(40, 52, 66, 255) if not vice else (255, 236, 160, 255), anchor='mm')
    for s, x, y in WATERS:
        spaced(td, K2(x, y), s, fw, (20, 90, 120, 170) if not vice else (120, 240, 255, 200), 6)
    # заголовок в море
    tx, ty = K2(1170, 1560)
    spaced(td, (tx, ty), 'ШТАТ', font('s', 46), (255, 255, 255, 230) if not vice else (255, 120, 210, 240), 18)
    spaced(td, (tx, ty + 105), 'ЛЕОНИДА', ft, (255, 255, 255, 240) if not vice else (255, 230, 120, 255), 22)
    # роза ветров
    cx, cy = K2(250, 1400); r = 92
    col = (30, 90, 120, 210) if not vice else (45, 226, 230, 230)
    td.polygon([(cx, cy - r), (cx + 16, cy), (cx, cy + r), (cx - 16, cy)], fill=col)
    td.polygon([(cx - r, cy), (cx, cy - 16), (cx + r, cy), (cx, cy + 16)], fill=col)
    td.polygon([(cx, cy - r), (cx + 16, cy), (cx - 16, cy)], fill=(255, 70, 110, 240) if not vice else (255, 80, 200, 255))
    td.text((cx, cy - r - 30), 'С', font=font('b', 36), fill=col, anchor='mm')
    # ореол: светлый на дневной карте, свечение на ночной
    if vice:
        glow = halo.filter(ImageFilter.GaussianBlur(14))
        g = np.array(glow, np.float32)[..., None] / 255
        base = np.array(im, np.float32)
        base = base + g * np.array([255, 40, 170]) * .35
        im = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8))
        sh = txt.filter(ImageFilter.GaussianBlur(8))
        im = Image.alpha_composite(Image.alpha_composite(im.convert('RGBA'), sh), txt)
    else:
        h = np.array(halo.filter(ImageFilter.GaussianBlur(2)), np.float32)[..., None] / 255
        base = np.array(im, np.float32)
        base = base * (1 - h * .75) + 255 * h * .75
        im = Image.alpha_composite(Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)).convert('RGBA'), shd.filter(ImageFilter.GaussianBlur(3)))
        im = Image.alpha_composite(im, txt)
    return im.convert('RGB')

def render(theme):
    vice = theme == 'vice'
    if not vice:
        pal = {MARSH: (110, 166, 150), URBAN: (200, 204, 216), SAND: (238, 220, 168), FOREST: (92, 146, 112), GREEN: (124, 172, 136), PALE: (156, 190, 164), FARM: (176, 178, 112)}
        deep, mid, shallow, lakec = np.array([30, 120, 176]), np.array([58, 160, 204]), np.array([120, 208, 222]), np.array([78, 170, 206])
    else:
        pal = {MARSH: (34, 32, 86), URBAN: (86, 38, 118), SAND: (255, 140, 96), FOREST: (36, 18, 66), GREEN: (48, 24, 84), PALE: (62, 32, 98), FARM: (84, 36, 92)}
        deep, mid, shallow, lakec = np.array([10, 6, 30]), np.array([20, 10, 56]), np.array([44, 22, 104]), np.array([24, 30, 92])
    img = np.zeros((OH, OW, 3), np.float32)
    for k, c in pal.items(): img[CK == k] = c
    # рельеф и фактура суши
    shade = 1 + EK * (.017 if not vice else .03) + fine * .018 + coarse * .02
    tex = np.ones((OH, OW), np.float32)
    u = CK == URBAN
    tex[u] = (1 + (cell[u] - .5) * .07) * np.where(gap[u], 1.05 if not vice else .82, 1)
    f = CK == FARM; tex[f] = np.where(rows[f], 1.04, .97)
    img *= (shade * tex)[..., None]
    # вода: глубина, тень берега, полоса прибоя
    t = 1 - np.exp(-dist / 150)
    t2 = np.clip(t * 1.6, 0, 1)[..., None]
    sea = shallow * (1 - t2) + mid * t2
    t3 = np.clip((t - .55) / .45, 0, 1)[..., None]
    sea = sea * (1 - t3) + deep * t3
    sea *= (1 + coarse * (.008 if not vice else .02))[..., None]
    sea *= (1 - shadow * (.22 if not vice else .35))[..., None]
    img[ocean] = sea[ocean]
    img[lake] = (lakec * (1 + coarse[lake, None] * .02)) * np.where(dist[lake, None] < 10, .94, 1)
    if not vice:
        img[coast] = img[coast] * .4 + np.array([235, 248, 250]) * .6
    else:
        line = (coast & ocean).astype(np.float32) + (coast & lake) * .35
        g = cv2.GaussianBlur(line, (0, 0), 7)
        img += (g * 1.4)[..., None] * np.array([45, 226, 230]) * .5
        oc = coast & ocean; lc = coast & lake
        img[oc] = img[oc] * .3 + np.array([90, 240, 245]) * .7
        img[lc] = img[lc] * .65 + np.array([90, 240, 245]) * .35
        img += (city_glow * .5)[..., None] * np.array([255, 40, 170]) * .5
        # ретро-сетка по морю
        grid = (((gx % 160) < 2) | ((gy % 160) < 2)) & ocean & (dist > 30)
        img[grid] = img[grid] * .6 + np.array([140, 60, 220]) * .4
    # дороги
    a = RK[..., None]
    if not vice:
        img = img * (1 - a * .9) + np.array([255, 255, 255]) * a * .9
    else:
        glow = cv2.GaussianBlur(RK, (0, 0), 5)[..., None]
        img += glow * np.array([255, 60, 190]) * .55
        img = img * (1 - a * .85) + np.array([255, 120, 220]) * a * .85
    img = cv2.GaussianBlur(np.clip(img, 0, 255), (0, 0), .55).astype(np.uint8)
    im = labels(img, theme)
    im.save(f'{OUT}/map-{theme}.webp', 'WEBP', quality=84, method=6)
    if len(sys.argv) > 3:
        im.resize((1280, 960), Image.LANCZOS).save(f'{sys.argv[3]}/map-{theme}-preview.png')
        im.crop((2150, 1100, 3050, 1700)).save(f'{sys.argv[3]}/map-{theme}-crop.png')

for th in ('light', 'vice'):
    render(th)

def frac(x, y):
    ex, ey = o2e(x, y); return round(ex / W1, 4), round(ey / H1, 4)
for k, (x, y) in {'vc': (990, 1062), 'keys': (700, 1745), 'grass': (650, 1332), 'port': (452, 752), 'amb': (800, 700), 'kal': (727, 455)}.items():
    print(k, frac(x, y))
