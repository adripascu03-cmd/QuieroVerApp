"""Renderiza maquetas y piezas. Uso: ver README.md."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import maqueta as m  # noqa: E402
import piezas as pz  # noqa: E402


def escena_gasolinera(p):
    m.preparar(p['fondo'], 1080, 1080, 13.5, (0.2, 0.4, 0.9))
    pz.gasolinera(p)
    coche = pz.utilitario(p)
    coche.location = (-0.4, -1.3, 0.06)
    furgo = pz.furgoneta(p)
    furgo.location = (-2.6, -3.4, 0)
    for pos, alto in (((-4.6, 2.6, 0), 1.5), ((-4.0, 3.6, 0), 1.1), ((4.8, 2.4, 0), 1.3), ((5.4, 1.2, 0), 0.9)):
        pz.arbol(p, alto, pos)
    for x, y in ((-2.2, 2.4), (-1.5, 2.7), (4.4, -1.2), (2.6, 2.2), (-4.9, 0.9), (1.2, -3.2)):
        pz.arbusto(p, 0.28, (x, y, 0))
    m.caja((16, 2.0, 0.02), (0, -3.4, 0.01), p['medio'], 0.0)
    for x in range(-7, 8, 2):
        m.caja((0.8, 0.08, 0.01), (x, -3.4, 0.025), p['claro'], 0.0)


def escena_cadena(p):
    m.preparar(p['fondo'], 2000, 560, 21.5, (0.4, 0.4, 0.5))
    nombres = ['utilitario', 'berlina', 'furgoneta', 'camion', 'autobus', 'tranvia']
    for nombre, x in zip(nombres, [-8.6, -6.3, -3.8, -0.9, 2.5, 7.0]):
        pz.CATALOGO[nombre][0](p).location = m.a_la_derecha(x)


ESCENAS = {'gasolinera': escena_gasolinera, 'cadena': escena_cadena}


def pieza(nombre, p, ruta, lado=512):
    funcion, talla = pz.CATALOGO[nombre]
    m.preparar(p['fondo'], lado, lado, pz.TALLA[talla], (0, 0, 0.45), muestras=64, transparente=True)
    funcion(p)
    m.renderizar_pieza(ruta, p['sombra'])


def main(argv):
    args = [a for a in argv if not a.startswith('--')]
    paleta = 'teja'
    if '--paleta' in argv:
        paleta = argv[argv.index('--paleta') + 1]
        args = [a for a in args if a != paleta]
    p = m.PALETAS[paleta]
    modo = args[0]
    if modo == 'escena':
        ESCENAS[args[1]](p)
        m.renderizar(args[2])
    elif modo == 'pieza':
        pieza(args[1], p, args[2])
    elif modo == 'catalogo':
        os.makedirs(args[1], exist_ok=True)
        for nombre in pz.CATALOGO:
            pieza(nombre, p, os.path.join(args[1], f'{nombre}.png'))
    else:
        raise SystemExit(__doc__)


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:])
