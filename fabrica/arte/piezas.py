"""El catálogo de piezas. Cada pieza es una función que recibe la paleta y devuelve su grupo.

`TALLA` dice cuánto mundo cabe en su imagen cuando se renderiza suelta: todas las piezas de una
misma talla salen a la misma escala y casan en la misma rejilla.
"""
import math

from maqueta import bola, caja, cilindro, grupo

TALLA = {'pequena': 3.2, 'mediana': 4.4, 'grande': 6.4}


def _ruedas(g, xs, y, p, radio=0.17, ancho=0.12):
    for x in xs:
        for lado in (-1, 1):
            cilindro(radio, ancho, (x, lado * y, radio), p['oscuro'], 0.02, (math.pi / 2, 0, 0), 16, g, 0.9)
            cilindro(radio * 0.5, ancho + 0.02, (x, lado * y, radio), p['medio'], 0.0, (math.pi / 2, 0, 0), 12, g, 0.5)


def _luces(g, largo, alto, p):
    for lado in (-1, 1):
        caja((0.04, 0.14, 0.08), (-largo / 2, lado * 0.22, alto), '#fff3c4', 0.0, grupo=g, luz=1.5)
        caja((0.04, 0.12, 0.07), (largo / 2, lado * 0.24, alto), '#e2533f', 0.0, grupo=g, luz=0.8)


def utilitario(p, color=None):
    c = color or p['acento']
    g = grupo('utilitario')
    caja((1.25, 0.62, 0.30), (0, 0, 0.33), c, 0.05, grupo=g)
    caja((0.66, 0.56, 0.26), (-0.06, 0, 0.60), c, 0.05, grupo=g)
    caja((0.60, 0.58, 0.16), (-0.06, 0, 0.60), p['cristal'], 0.02, grupo=g, rugosidad=0.25)
    _ruedas(g, (-0.40, 0.40), 0.30, p, 0.15)
    _luces(g, 1.25, 0.40, p)
    return g


def berlina(p, color=None):
    c = color or p['dominante']
    g = grupo('berlina')
    caja((1.55, 0.66, 0.30), (0, 0, 0.35), c, 0.06, grupo=g)
    caja((0.80, 0.58, 0.26), (-0.05, 0, 0.62), c, 0.07, grupo=g)
    caja((0.72, 0.60, 0.16), (-0.05, 0, 0.62), p['cristal'], 0.02, grupo=g, rugosidad=0.25)
    _ruedas(g, (-0.50, 0.50), 0.32, p, 0.16)
    _luces(g, 1.55, 0.40, p)
    return g


def furgoneta(p, color=None):
    c = color or p['claro']
    g = grupo('furgoneta')
    caja((1.60, 0.72, 0.62), (0.05, 0, 0.56), c, 0.07, grupo=g)
    caja((0.36, 0.74, 0.22), (-0.50, 0, 0.66), p['cristal'], 0.02, grupo=g, rugosidad=0.25)
    caja((1.62, 0.74, 0.06), (0.05, 0, 0.36), p['dominante'], 0.0, grupo=g)
    _ruedas(g, (-0.50, 0.55), 0.35, p, 0.17)
    _luces(g, 1.60, 0.50, p)
    return g


def camion(p, color=None):
    c = color or p['acento']
    g = grupo('camion')
    caja((0.56, 0.74, 0.60), (-0.62, 0, 0.56), c, 0.07, grupo=g)
    caja((0.20, 0.76, 0.22), (-0.80, 0, 0.66), p['cristal'], 0.02, grupo=g, rugosidad=0.25)
    caja((1.30, 0.80, 0.80), (0.36, 0, 0.72), p['claro'], 0.04, grupo=g)
    caja((1.90, 0.60, 0.10), (0.06, 0, 0.28), p['oscuro'], 0.02, grupo=g)
    _ruedas(g, (-0.62, 0.30, 0.66), 0.37, p, 0.18)
    _luces(g, 1.95, 0.50, p)
    return g


def autobus(p, color=None):
    c = color or p['dominante']
    g = grupo('autobus')
    caja((2.40, 0.80, 0.80), (0, 0, 0.68), c, 0.10, grupo=g)
    caja((2.20, 0.82, 0.26), (0, 0, 0.82), p['cristal'], 0.02, grupo=g, rugosidad=0.25)
    caja((2.42, 0.82, 0.07), (0, 0, 0.42), p['claro'], 0.0, grupo=g)
    _ruedas(g, (-0.80, 0.80), 0.40, p, 0.19)
    _luces(g, 2.40, 0.50, p)
    return g


def tranvia(p, color=None):
    c = color or p['acento']
    g = grupo('tranvia')
    for dx in (-1.05, 1.05):
        caja((2.00, 0.80, 0.84), (dx, 0, 0.72), c, 0.12, grupo=g)
        caja((1.80, 0.82, 0.28), (dx, 0, 0.86), p['cristal'], 0.02, grupo=g, rugosidad=0.25)
        caja((2.02, 0.82, 0.07), (dx, 0, 0.44), p['claro'], 0.0, grupo=g)
    caja((0.16, 0.60, 0.70), (0, 0, 0.70), p['oscuro'], 0.02, grupo=g)
    caja((0.06, 0.06, 0.50), (-1.05, 0, 1.38), p['oscuro'], 0.0, grupo=g)
    caja((1.20, 0.05, 0.05), (-0.55, 0, 1.62), p['oscuro'], 0.0, grupo=g)
    _ruedas(g, (-1.70, -0.45, 0.45, 1.70), 0.38, p, 0.16)
    _luces(g, 4.10, 0.50, p)
    return g


def arbol(p, alto=1.0, pos=(0, 0, 0)):
    g = grupo('arbol', pos)
    cilindro(0.06, 0.4 * alto, (0, 0, 0.2 * alto), '#7a5a43', 0.0, caras=8, grupo=g)
    bola(0.34 * alto, (0, 0, 0.62 * alto), p['verde'], 1, g)
    bola(0.24 * alto, (0.14 * alto, 0.08 * alto, 0.9 * alto), p['verde'], 1, g)
    return g


def arbusto(p, radio=0.25, pos=(0, 0, 0)):
    return bola(radio, (pos[0], pos[1], radio * 0.6), p['verde'], 1, None, (1.2, 1, 0.7))


def gasolinera(p):
    """Una gasolinera de carretera: marquesina, surtidores, caseta y cartel."""
    g = grupo('gasolinera')
    d, claro = p['dominante'], p['claro']
    caja((4.2, 2.6, 0.06), (0, 0.2, 0.03), p['medio'], 0.02, grupo=g)
    for x in (-1.5, 1.5):
        cilindro(0.09, 2.1, (x, 0.2, 1.05), claro, 0.0, caras=12, grupo=g)
    caja((4.4, 2.3, 0.26), (0, 0.2, 2.2), d, 0.06, grupo=g)
    caja((4.42, 2.32, 0.07), (0, 0.2, 2.12), claro, 0.0, grupo=g)
    for x in (-0.8, 0.8):
        caja((0.34, 0.46, 0.10), (x, 0.2, 0.11), p['medio'], 0.02, grupo=g)
        caja((0.26, 0.38, 0.86), (x, 0.2, 0.58), claro, 0.05, grupo=g)
        caja((0.27, 0.22, 0.20), (x, 0.2, 0.78), p['cristal'], 0.01, grupo=g, rugosidad=0.3)
        caja((0.28, 0.40, 0.10), (x, 0.2, 0.98), d, 0.02, grupo=g)
    caja((1.5, 1.2, 1.3), (3.2, 0.3, 0.65), claro, 0.05, grupo=g)
    caja((1.6, 1.3, 0.12), (3.2, 0.3, 1.36), d, 0.03, grupo=g)
    caja((0.04, 0.7, 0.55), (2.44, 0.5, 0.8), p['cristal'], 0.01, grupo=g, rugosidad=0.3)
    caja((0.04, 0.36, 0.9), (2.44, -0.1, 0.47), d, 0.01, grupo=g)
    cilindro(0.05, 3.0, (-3.0, 1.4, 1.5), p['medio'], 0.0, caras=10, grupo=g)
    caja((0.16, 1.1, 0.9), (-3.0, 1.4, 2.9), d, 0.06, grupo=g)
    caja((0.18, 0.8, 0.14), (-3.0, 1.4, 3.0), claro, 0.0, grupo=g)
    caja((0.18, 0.5, 0.10), (-3.0, 1.4, 2.75), claro, 0.0, grupo=g)
    return g


# nombre → (función, talla). El orden de los vehículos es el de una cadena de fusión.
CATALOGO = {
    'utilitario': (utilitario, 'pequena'),
    'berlina': (berlina, 'pequena'),
    'furgoneta': (furgoneta, 'pequena'),
    'camion': (camion, 'mediana'),
    'autobus': (autobus, 'mediana'),
    'tranvia': (tranvia, 'grande'),
    'arbol': (arbol, 'pequena'),
}
