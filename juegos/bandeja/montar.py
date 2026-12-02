"""Monta el juego en un solo archivo HTML, con las piezas dentro.

Uso: python montar.py <carpeta con los renders de fabrica/arte> <salida.html>
Sin argumentos, reutiliza las piezas ya reducidas de sprites/ y escribe dist/bandeja.html.
"""
import base64
import io
import json
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
PIEZAS = ['maceta', 'arbusto', 'arbol', 'palmera', 'flotador', 'sombrilla', 'piscina', 'torre', 'bombona', 'buzon', 'cabina', 'quiosco']
LADO = 288   # el juego las enseña a unos 130 px: con 288 quedan nítidas en pantallas de alta densidad


def reducir(origen):
    """Deja en sprites/ el objeto y la sombra de cada pieza, a 288 px."""
    from PIL import Image
    os.makedirs(os.path.join(AQUI, 'sprites'), exist_ok=True)
    for nombre in PIEZAS:
        for capa in ('objeto', 'sombra'):
            im = Image.open(os.path.join(origen, f'{nombre}-{capa}.png')).convert('RGBA')
            im = im.resize((LADO, LADO), Image.LANCZOS)
            im.save(os.path.join(AQUI, 'sprites', f'{nombre}-{capa}.png'), optimize=True)


def montar(salida):
    sprites = {}
    for nombre in PIEZAS:
        sprites[nombre] = {}
        for capa in ('objeto', 'sombra'):
            with open(os.path.join(AQUI, 'sprites', f'{nombre}-{capa}.png'), 'rb') as f:
                sprites[nombre][capa] = 'data:image/png;base64,' + base64.b64encode(f.read()).decode()
    with open(os.path.join(AQUI, 'bandeja.src.html'), encoding='utf-8') as f:
        pagina = f.read()
    marca = '/*SPRITES*/'
    assert marca in pagina
    pagina = pagina.replace(marca, 'const SPRITES = ' + json.dumps(sprites) + ';')
    os.makedirs(os.path.dirname(os.path.abspath(salida)), exist_ok=True)
    with open(salida, 'w', encoding='utf-8') as f:
        f.write(pagina)
    print(f'{salida} · {len(pagina) / 1024:.0f} kB')


if __name__ == '__main__':
    if len(sys.argv) >= 3:
        reducir(sys.argv[1])
        montar(sys.argv[2])
    else:
        montar(os.path.join(AQUI, 'dist', 'bandeja.html'))
