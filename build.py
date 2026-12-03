#!/usr/bin/env python3
"""Собирает сайт из src/ в один файл index.html."""
from pathlib import Path

ROOT = Path(__file__).parent
SRC = ROOT / 'src'
read = lambda name: (SRC / name).read_text(encoding='utf-8')

css = read('styles.css') + '\n' + read('styles2.css')
body = read('body.html').replace('<!--CHAPTERS-->', read('chapters.html'))
import json
photo_dir = ROOT / 'img' / 'characters'
photos = {}
if photo_dir.is_dir():
    for f in sorted(photo_dir.iterdir()):
        if f.suffix.lower() in ('.jpg', '.jpeg', '.png', '.webp', '.avif'):
            photos[f.stem] = f'img/characters/{f.name}'
js = 'const PHOTOS = ' + json.dumps(photos, ensure_ascii=False) + ';\n' + '\n'.join(read(n) for n in ['characters.js', 'data.js', 'art.js', 'core.js', 'worlds.js', 'mapgen.js', 'map.js', 'ui.js'])

html = f'''<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light">
<meta name="theme-color" content="#fbfbfd">
<meta name="description" content="Неофициальный фан-гид по GTA VI: сюжет пролога и глав 1–3, биографии персонажей и карта Леониды — без спойлеров после третьей главы.">
<title>Истории Леониды — фан-гид по GTA VI, главы 1–3</title>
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
</body>
</html>
'''

for bad in ('Флорид', 'пародия', 'Майами'):
    assert bad not in html, f'В сборке осталось упоминание: {bad}'
(ROOT / 'index.html').write_text(html, encoding='utf-8')
print(f'index.html: {len(html.encode("utf-8")) / 1024:.0f} КБ')
