"""El catálogo de piezas. Cada pieza es una función que recibe la paleta y devuelve su grupo.

Todas caben en una baldosa de 1 × 1 y se renderizan con el mismo encuadre (`ENCUADRE`), así que
casan en la misma rejilla. Los colores se nombran por su papel en la paleta, nunca por su código.

Regla de la casa para una cadena de fusión: cada nivel cambia de silueta y de tamaño, no solo de color.
"""
import math

from maqueta import bola, caja, cilindro, cono, grupo, mezcla, toro

# Lo que ve la cámara al renderizar una pieza suelta: 2,6 unidades de mundo en una imagen cuadrada,
# mirando a 0,75 de altura. El centro de la baldosa cae en el 50 % del ancho y el 75 % del alto.
ENCUADRE = dict(escala=2.6, mira=(0, 0, 0.75))


def _tronco(p):
    return mezcla(p['acento'], p['oscuro'], 0.6)


# ------------------------------------------------------------------ lo verde

def maceta(p):
    g = grupo('maceta')
    cilindro(0.17, 0.24, (0, 0, 0.12), p['acento'], radio2=0.23, grupo=g)
    cilindro(0.25, 0.05, (0, 0, 0.255), p['acento2'], grupo=g)
    bola(0.19, (0, 0, 0.40), p['verde'], g, (1, 1, 0.9))
    bola(0.12, (0.10, -0.06, 0.52), p['verde2'], g)
    return g


def arbusto(p):
    g = grupo('arbusto')
    bola(0.30, (-0.08, 0.02, 0.24), p['verde'], g, (1.1, 1, 0.8))
    bola(0.24, (0.20, 0.10, 0.20), p['verde2'], g, (1, 1, 0.8))
    bola(0.22, (0.10, -0.18, 0.30), p['verde'], g)
    for x, y, z in ((-0.20, -0.14, 0.42), (0.22, -0.06, 0.40), (0.02, 0.16, 0.44)):
        bola(0.055, (x, y, z), p['acento'], g, desorden=0)
    return g


def arbol(p):
    g = grupo('arbol')
    cilindro(0.085, 0.52, (0, 0, 0.26), _tronco(p), grupo=g, caras=10)
    bola(0.38, (0, 0, 0.78), p['verde'], g)
    bola(0.27, (0.18, -0.12, 1.04), p['verde2'], g)
    bola(0.23, (-0.20, 0.06, 0.98), p['verde'], g)
    return g


def palmera(p):
    g = grupo('palmera')
    x, z = -0.10, 0.0
    for i in range(6):
        cilindro(0.09 - i * 0.007, 0.27, (x, 0, z + 0.13), _tronco(p), bisel=0.02, giro=(0, 0.09 * i, 0), caras=10, grupo=g)
        x += 0.03 * i
        z += 0.25
    for k in range(8):
        a = k * math.pi / 4
        caja((0.66, 0.17, 0.045), (x + math.cos(a) * 0.30, math.sin(a) * 0.30, z - 0.05),
             p['verde'] if k % 2 else p['verde2'], bisel=0.02, giro=(0, 0.5, a), grupo=g)
    bola(0.10, (x, 0, z), _tronco(p), g, desorden=0)
    for dx, dy in ((0.09, 0.06), (-0.07, 0.08), (0.02, -0.10)):
        bola(0.06, (x + dx, dy, z - 0.10), p['acento'], g, desorden=0)
    return g


# ------------------------------------------------------------------ la piscina

def flotador(p):
    g = grupo('flotador')
    cx, cy = -0.06, 0.04
    toro(0.22, 0.085, (cx, cy, 0.085), p['acento'], g)
    for a in (0.4, 1.97, 3.54, 5.11):   # cuatro franjas claras: tramos cortos algo más gruesos que el anillo
        cilindro(0.09, 0.11, (cx + math.cos(a) * 0.22, cy + math.sin(a) * 0.22, 0.085), p['claro'],
                 bisel=0.03, giro=(math.pi / 2, 0, a), caras=14, grupo=g)
    bola(0.11, (0.27, -0.24, 0.11), p['dominante'], g, desorden=0, facetas=2)
    return g


def sombrilla(p):
    g = grupo('sombrilla')
    caja((0.56, 0.28, 0.03), (-0.06, -0.20, 0.015), p['claro'], bisel=0.01, giro=(0, 0, 0.25), grupo=g)
    caja((0.10, 0.282, 0.032), (-0.06, -0.20, 0.016), p['dominante'], bisel=0, giro=(0, 0, 0.25), grupo=g)
    cilindro(0.028, 0.92, (0.10, 0.12, 0.46), p['claro2'], bisel=0, grupo=g, caras=10)
    cono(0.46, 0.24, (0.10, 0.12, 0.98), p['acento'], 8, g)
    bola(0.04, (0.10, 0.12, 1.11), p['claro'], g, desorden=0)
    return g


def piscina(p):
    g = grupo('piscina')
    for y in (-0.31, 0.31):
        caja((0.90, 0.10, 0.20), (0, y, 0.10), p['claro'], grupo=g)
    for x in (-0.40, 0.40):   # los lados cortos encajan entre los largos, sin pisarse
        caja((0.10, 0.52, 0.20), (x, 0, 0.10), p['claro'], grupo=g)
    caja((0.74, 0.56, 0.13), (0, 0, 0.07), p['dominante'], bisel=0, grupo=g)
    for x in (0.22, 0.30):   # la escalerilla
        cilindro(0.016, 0.26, (x, -0.31, 0.30), p['oscuro'], bisel=0, caras=8, grupo=g)
    toro(0.09, 0.035, (-0.14, 0.08, 0.15), p['acento'], g)
    return g


def torre(p):
    """La torre de saltos: dos trampolines y su escalera."""
    g = grupo('torre')
    caja((0.24, 0.24, 1.46), (-0.22, 0.12, 0.73), p['claro'], grupo=g)
    caja((0.66, 0.30, 0.06), (0.06, 0.12, 0.74), p['claro2'], grupo=g)
    caja((0.80, 0.30, 0.06), (0.12, 0.12, 1.44), p['claro2'], grupo=g)
    for z, largo, cx in ((0.74, 0.66, 0.06), (1.44, 0.80, 0.12)):   # barandillas, el único acento
        for y in (-0.02, 0.26):
            caja((largo * 0.62, 0.022, 0.022), (cx - largo * 0.16, y, z + 0.20), p['acento'], bisel=0, grupo=g)
            for dx in (-0.45, -0.16, 0.14):
                caja((0.022, 0.022, 0.20), (cx + largo * dx, y, z + 0.11), p['acento'], bisel=0, grupo=g)
    caja((0.05, 0.22, 1.40), (-0.37, 0.12, 0.70), p['acento'], bisel=0.01, grupo=g)
    caja((0.50, 0.36, 0.07), (0.26, -0.24, 0.035), p['dominante'], grupo=g)
    return g


# ------------------------------------------------------------------ la calle

def bombona(p):
    g = grupo('bombona')
    cilindro(0.15, 0.04, (0, 0, 0.02), p['oscuro'], bisel=0, grupo=g)
    cilindro(0.18, 0.32, (0, 0, 0.20), p['acento'], bisel=0.05, grupo=g)
    cilindro(0.18, 0.10, (0, 0, 0.41), p['acento'], radio2=0.09, bisel=0, grupo=g)
    toro(0.085, 0.022, (0, 0, 0.50), p['acento2'], g)
    cilindro(0.035, 0.06, (0, 0, 0.48), p['oscuro'], bisel=0, caras=10, grupo=g)
    return g


def buzon(p):
    g = grupo('buzon')
    cilindro(0.17, 0.08, (0, 0, 0.04), p['oscuro'], grupo=g)
    cilindro(0.20, 0.52, (0, 0, 0.34), p['dominante'], grupo=g)
    cilindro(0.225, 0.07, (0, 0, 0.63), p['dominante2'], grupo=g)
    bola(0.20, (0, 0, 0.66), p['dominante2'], g, (1, 1, 0.55), facetas=3, desorden=0)
    caja((0.20, 0.04, 0.045), (0, -0.19, 0.50), p['oscuro'], bisel=0, grupo=g)
    caja((0.12, 0.03, 0.10), (0, -0.20, 0.32), p['claro'], bisel=0, grupo=g)
    return g


def cabina(p):
    g = grupo('cabina')
    caja((0.50, 0.50, 0.07), (0, 0, 0.035), p['oscuro'], grupo=g)
    caja((0.44, 0.44, 1.02), (0, 0, 0.58), p['claro'], grupo=g)
    caja((0.30, 0.02, 0.64), (0, -0.222, 0.64), p['oscuro'], bisel=0, grupo=g)
    caja((0.02, 0.30, 0.64), (0.222, 0, 0.64), p['oscuro'], bisel=0, grupo=g)
    caja((0.10, 0.03, 0.16), (0.06, -0.20, 0.62), p['dominante'], bisel=0.01, grupo=g)   # el teléfono, tras el cristal
    caja((0.54, 0.54, 0.13), (0, 0, 1.155), p['acento'], grupo=g)
    caja((0.30, 0.02, 0.06), (0, -0.275, 1.155), p['claro'], bisel=0, grupo=g)
    return g


def quiosco(p):
    g = grupo('quiosco')
    caja((0.88, 0.80, 0.06), (0, 0.02, 0.03), p['medio'], grupo=g)
    caja((0.70, 0.60, 0.70), (0, 0.06, 0.41), p['dominante'], grupo=g)
    caja((0.50, 0.04, 0.30), (0, -0.24, 0.52), p['oscuro'], bisel=0, grupo=g)
    caja((0.58, 0.16, 0.045), (0, -0.30, 0.345), p['claro'], grupo=g)
    for i, color in enumerate((p['acento'], p['claro'], p['claro2'])):
        caja((0.035, 0.13, 0.17), (0.365, -0.12 + 0.17 * i, 0.46), color, bisel=0.008, grupo=g)
    caja((0.86, 0.44, 0.05), (0, -0.34, 0.78), p['claro'], bisel=0.015, giro=(0.38, 0, 0), grupo=g)
    for x in (-0.30, 0.0, 0.30):
        caja((0.14, 0.445, 0.052), (x, -0.34, 0.781), p['acento'], bisel=0, giro=(0.38, 0, 0), grupo=g)
    caja((0.80, 0.70, 0.10), (0, 0.06, 0.81), p['claro2'], grupo=g)
    caja((0.30, 0.30, 0.12), (0, 0.06, 0.92), p['dominante2'], grupo=g)
    return g


# Tres familias de cuatro niveles. El orden dentro de cada lista es el de la fusión.
FAMILIAS = {
    'verde': [maceta, arbusto, arbol, palmera],
    'piscina': [flotador, sombrilla, piscina, torre],
    'calle': [bombona, buzon, cabina, quiosco],
}
CATALOGO = {f.__name__: f for familia in FAMILIAS.values() for f in familia}

# Proporción de juguete: las piezas pequeñas se agrandan para que se lean en una ficha de móvil.
# Siguen creciendo de nivel en nivel, pero la primera no es una mota.
AUMENTO = {
    'maceta': 1.6, 'arbusto': 1.35, 'arbol': 1.1, 'palmera': 1.0,
    'flotador': 1.4, 'sombrilla': 1.15, 'piscina': 1.08, 'torre': 1.0,
    'bombona': 1.6, 'buzon': 1.35, 'cabina': 1.05, 'quiosco': 1.05,
}
