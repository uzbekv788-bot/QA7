#!/usr/bin/env python3
"""Собирает сайт из src/ в один файл index.html."""
from pathlib import Path

ROOT = Path(__file__).parent
SRC = ROOT / 'src'
read = lambda name: (SRC / name).read_text(encoding='utf-8')

css = read('styles.css') + '\n' + read('styles2.css') + '\n' + read('vice.css')
body = read('body.html').replace('<!--CHAPTERS-->', read('chapters.html'))
import json, base64
b64 = lambda f: base64.b64encode(Path(f).read_bytes()).decode()

# Портреты персонажей (официальные арты Rockstar Games, img/characters/) встраиваются в файл,
# чтобы сайт работал и без папки img: карточка — <id>.jpg, кружок с лицом — face/<id>.jpg
def pics(d):
    return {f.stem: b64(f) for f in sorted(d.iterdir()) if f.suffix.lower() in ('.jpg', '.jpeg')} if d.is_dir() else {}
photo_dir = ROOT / 'img' / 'characters'
photos, faces, heroes = pics(photo_dir), pics(photo_dir / 'face'), pics(photo_dir / 'hero')
# Кадры из игры (официальные скриншоты Rockstar Games, img/shots/): какие кадры к какому герою и региону — pick.json
shot_dir = ROOT / 'img' / 'shots'
shot_pick = json.loads((shot_dir / 'pick.json').read_text(encoding='utf-8'))
shot_pick = {k: [n.lower() for n in v] for k, v in shot_pick.items()}
shots = {f.stem: b64(f) for f in sorted(shot_dir.glob('*.webp'))}
assert all(n in shots for v in shot_pick.values() for n in v), 'нет файла кадра'
js = ('const PHOTOS = ' + json.dumps(photos) + ';\nconst FACES = ' + json.dumps(faces) + ';\nconst HEROES = ' + json.dumps(heroes)
      + ';\nconst SHOT_PICK = ' + json.dumps(shot_pick) + ';\n'
      + '\n'.join(read(n) for n in ['characters.js', 'data.js', 'art.js', 'core.js', 'theme.js', 'worlds.js', 'mapgen.js', 'map.js', 'viewer.js', 'shots.js', 'ui.js']))

# Официальная карта Леониды (Rockstar Games): малая текстура для складной карты
# и 4K (3840×5356) для полноэкранного просмотра, в дневном и ночном вариантах.
# Встраиваются после основного скрипта — страница стартует сразу, карта декодируется в фоне.
maps = '\n'.join(
    f'<script type="text/plain" id="{el}">{b64(SRC / f)}</script>'
    for el, f in (('mapLightS', 'map-light-s.webp'), ('mapViceS', 'map-vice-s.webp'), ('mapLight', 'map-light.webp'), ('mapVice', 'map-vice.webp')))
maps += '\n<script type="application/json" id="shotData">' + json.dumps(shots) + '</script>'

html = f'''<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light">
<meta name="theme-color" content="#fbfbfd">
<meta name="description" content="Неофициальный фан-гид по GTA VI: сюжет пролога и глав 1–3, биографии персонажей и карта Леониды — без спойлеров после третьей главы.">
<title>Истории Леониды — фан-гид по GTA VI, главы 1–3</title>
<script>try{{if(localStorage.getItem('vs_theme')==='vice')document.documentElement.classList.add('vice')}}catch(e){{}}</script>
<style>
{css}
</style>
</head>
<body>
{body}
<script>
(() => {{
'use strict';
{js}
}})();
</script>
{maps}
</body>
</html>
'''

for bad in ('Флорид', 'пародия', 'Майами'):
    assert bad not in html, f'В сборке осталось упоминание: {bad}'
(ROOT / 'index.html').write_text(html, encoding='utf-8')
print(f'index.html: {len(html.encode("utf-8")) / 1024:.0f} КБ')
