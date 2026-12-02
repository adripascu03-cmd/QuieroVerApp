"""Renderiza piezas y hojas de muestra. Uso: ver README.md."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import maqueta as m  # noqa: E402
import piezas as pz  # noqa: E402


def pieza(nombre, p, ruta, lado=512):
    m.preparar(p, lado, lado, pz.ENCUADRE['escala'], pz.ENCUADRE['mira'], luz='ficha', muestras=64)
    g = pz.CATALOGO[nombre](p)
    k = pz.AUMENTO.get(nombre, 1.0)
    g.scale = (k, k, k)
    m.renderizar_pieza(ruta, p)


def muestra(p, ruta):
    """Las doce piezas en una sola imagen, por familias: una fila por familia, de menor a mayor."""
    m.preparar(p, 1600, 1280, 8.6, (0, 0, 0.55), luz='maqueta', muestras=96)
    for fila, familia in enumerate(pz.FAMILIAS.values()):
        for col, funcion in enumerate(familia):
            funcion(p).location = m.a_la_derecha((col - 1.5) * 1.75, (1 - fila) * 3.3)
    m.renderizar_maqueta(ruta, p)


def main(argv):
    paleta = 'piscina'
    if '--paleta' in argv:
        i = argv.index('--paleta')
        paleta = argv[i + 1]
        argv = argv[:i] + argv[i + 2:]
    p = m.PALETAS[paleta]
    modo = argv[0]
    if modo == 'pieza':
        pieza(argv[1], p, argv[2])
    elif modo == 'catalogo':
        os.makedirs(argv[1], exist_ok=True)
        for nombre in pz.CATALOGO:
            pieza(nombre, p, os.path.join(argv[1], f'{nombre}.png'))
    elif modo == 'muestra':
        muestra(p, argv[1])
    else:
        raise SystemExit(__doc__)


if __name__ == '__main__':
    main(sys.argv[1:])
