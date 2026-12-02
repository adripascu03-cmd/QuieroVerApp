"""Fábrica de maquetas: primitivas, materiales, luz y cámara comunes a todas las piezas.

Todo lo que define el estilo vive aquí (las reglas vienen de ../ideas/fusion/07-arte.md).
Las piezas (piezas.py) solo colocan cajas y cilindros y nombran los colores por su papel.
"""
import math
import random

import bpy
from mathutils import Vector

# ------------------------------------------------------------------ paletas
# Seis colores con papel fijo. El reparto que funciona: neutros 50 %, dominante 30 %, verde 12 %, acento 8 %.
_BASE = {
    'siesta': dict(fondo='#EDC7A2', dominante='#D8623F', acento='#2F7F86', claro='#FBF3E4', oscuro='#4B3A3F', verde='#7FA07A'),
    'piscina': dict(fondo='#BFE3D6', dominante='#2FA39B', acento='#F0603C', claro='#FFF6E6', oscuro='#1F4B55', verde='#6BA85C'),
    'muelle': dict(fondo='#2F5FD0', dominante='#F4F1EA', acento='#F7C531', claro='#C9D8F5', oscuro='#17264D', verde='#5DB89A'),
}


def _hex(h):
    h = h.lstrip('#')
    return [int(h[i:i + 2], 16) for i in (0, 2, 4)]


def mezcla(a, b, t):
    """Color entre `a` y `b` (t = 0 da a, t = 1 da b)."""
    return '#' + ''.join(f'{round(x + (y - x) * t):02x}' for x, y in zip(_hex(a), _hex(b)))


def paleta(nombre):
    p = dict(_BASE[nombre])
    p['nombre'] = nombre
    p['bandeja'] = mezcla(p['fondo'], '#ffffff', 0.32)      # la losa, un paso más clara que el fondo
    p['sombra'] = mezcla(p['fondo'], p['oscuro'], 0.28)     # las sombras, teñidas con el neutro oscuro
    p['medio'] = mezcla(p['claro'], p['oscuro'], 0.28)      # un gris de la casa, para lo metálico y el asfalto
    p['verde2'] = mezcla(p['verde'], p['oscuro'], 0.25)     # el segundo verde
    for papel in ('dominante', 'acento', 'claro'):
        p[papel + '2'] = mezcla(p[papel], p['oscuro'], 0.16)  # dos tonos por color: tapa y cuerpo
    return p


PALETAS = {n: paleta(n) for n in _BASE}

# ------------------------------------------------------------------ reglas del estilo
CAMARA_INCLINACION = 60.0   # grados desde la vertical: la baldosa sale un rombo 2:1 exacto
CAMARA_GIRO = 45.0
SOL_GIRO = -105.0           # las sombras caen hacia abajo a la derecha de la pantalla
SOL_TAMANO = 5.0            # grados: sombra larga y definida, de borde blando
# dos luces: la de maqueta (sol bajo, sombras largas) y la de ficha (sol alto, la pieza se lee limpia)
LUZ = {
    'maqueta': dict(altura=32.0, fuerza=2.75),
    'ficha': dict(altura=60.0, fuerza=2.0),
}
CIELO_FUERZA = 0.40         # relleno suave; calibrado para que las caras de arriba salgan del color pedido
RUGOSIDAD = 0.9             # todo mate: ni brillos ni emisión
BISEL_PROPORCION = 0.08     # el canto redondeado, como parte del lado menor
BISEL_SEGMENTOS = 4
GRANO = 0.012               # un grano muy leve en el acabado de las maquetas

_azar = random.Random(7)    # siempre la misma semilla: una pieza sale igual hoy que dentro de un año


def _lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgb(hex_):
    return tuple(_lin(v / 255) for v in _hex(hex_)) + (1.0,)


_mats = {}


def material(hex_, rugosidad=RUGOSIDAD):
    key = (hex_.lower(), rugosidad)
    if key not in _mats:
        m = bpy.data.materials.new(hex_)
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = rgb(hex_)
        b.inputs['Roughness'].default_value = rugosidad
        _mats[key] = m
    return _mats[key]


def _acabar(o, color, bisel, grupo):
    o.data.materials.append(material(color))
    if bisel:
        mod = o.modifiers.new('bisel', 'BEVEL')
        mod.width = bisel
        mod.segments = BISEL_SEGMENTOS
        mod.limit_method = 'ANGLE'
    if grupo:
        o.parent = grupo
    return o


def caja(medidas, pos, color, bisel=None, giro=(0, 0, 0), grupo=None):
    """Una caja de canto redondeado. `bisel=None` aplica la regla de la casa; 0 la deja viva."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos, rotation=giro)
    o = bpy.context.object
    o.scale = medidas
    bpy.ops.object.transform_apply(scale=True)
    if bisel is None:
        bisel = max(0.015, min(medidas) * BISEL_PROPORCION * 2.2)
    return _acabar(o, color, bisel, grupo)


def cilindro(radio, alto, pos, color, bisel=None, giro=(0, 0, 0), caras=24, grupo=None, radio2=None):
    """Un cilindro (o un tronco de cono, si se da `radio2` para la boca de arriba)."""
    if radio2 is None:
        bpy.ops.mesh.primitive_cylinder_add(radius=radio, depth=alto, vertices=caras, location=pos, rotation=giro)
    else:
        bpy.ops.mesh.primitive_cone_add(radius1=radio, radius2=radio2, depth=alto, vertices=caras, location=pos, rotation=giro)
    if bisel is None:
        bisel = max(0.012, min(radio, alto) * BISEL_PROPORCION * 1.6)
    return _acabar(bpy.context.object, color, bisel, grupo)


def bola(radio, pos, color, grupo=None, escala=(1, 1, 1), facetas=1, desorden=0.12):
    """Lo que crece va facetado y un poco irregular (los vértices se desplazan con semilla fija)."""
    bpy.ops.mesh.primitive_ico_sphere_add(radius=radio, subdivisions=facetas, location=pos)
    o = bpy.context.object
    o.scale = escala
    for v in o.data.vertices:
        v.co *= 1 + _azar.uniform(-desorden, desorden)
    return _acabar(o, color, 0, grupo)


def toro(radio, grosor, pos, color, grupo=None, giro=(0, 0, 0)):
    """Un anillo (un flotador, un neumático)."""
    bpy.ops.mesh.primitive_torus_add(major_radius=radio, minor_radius=grosor, major_segments=28, minor_segments=10, location=pos, rotation=giro)
    return _acabar(bpy.context.object, color, 0, grupo)


def cono(radio, alto, pos, color, caras=8, grupo=None, giro=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(radius1=radio, radius2=0, depth=alto, vertices=caras, location=pos, rotation=giro)
    return _acabar(bpy.context.object, color, 0, grupo)


def grupo(nombre, pos=(0, 0, 0), giro_z=0.0, escala=1.0):
    e = bpy.data.objects.new(nombre, None)
    bpy.context.collection.objects.link(e)
    e.location = pos
    e.rotation_euler = (0, 0, giro_z)
    e.scale = (escala, escala, escala)
    return e


# ------------------------------------------------------------------ escena

def preparar(p, ancho, alto, escala, mira=(0, 0, 0.6), luz='maqueta', muestras=96):
    """Deja lista la escena: suelo que solo recoge sombras, un sol y una cámara sin perspectiva."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()
    _azar.seed(7)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = muestras
    s.cycles.use_denoising = True
    s.render.resolution_x, s.render.resolution_y = ancho, alto
    s.render.film_transparent = True
    s.view_settings.view_transform = 'Standard'
    mundo = bpy.data.worlds.new('mundo')
    s.world = mundo
    mundo.use_nodes = True
    cielo = mundo.node_tree.nodes['Background']
    cielo.inputs[0].default_value = rgb(mezcla(p['fondo'], '#ffffff', 0.55))
    cielo.inputs[1].default_value = CIELO_FUERZA
    bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, 0))
    suelo = bpy.context.object
    suelo.name = 'suelo'
    suelo.data.materials.append(material(p['fondo']))
    rig = LUZ[luz]
    sol = bpy.data.lights.new('sol', 'SUN')
    sol.energy = rig['fuerza']
    sol.angle = math.radians(SOL_TAMANO)
    so = bpy.data.objects.new('sol', sol)
    bpy.context.collection.objects.link(so)
    so.rotation_euler = (math.radians(90 - rig['altura']), 0, math.radians(SOL_GIRO))
    cam = bpy.data.cameras.new('camara')
    cam.type = 'ORTHO'
    cam.ortho_scale = escala
    co = bpy.data.objects.new('camara', cam)
    bpy.context.collection.objects.link(co)
    co.rotation_euler = (math.radians(CAMARA_INCLINACION), 0, math.radians(CAMARA_GIRO))
    atras = co.rotation_euler.to_matrix() @ Vector((0, 0, 1))
    co.location = Vector(mira) + atras * 60
    s.camera = co
    return s


def _render(ruta):
    bpy.context.scene.render.filepath = ruta
    bpy.ops.render.render(write_still=True)


def _capas(base, ocultar=None):
    """Renderiza en dos pasadas: los objetos (con la luz que rebota del suelo) y solo su sombra sobre el suelo."""
    suelo = bpy.data.objects['suelo']
    mallas = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o is not suelo]
    suelo.is_shadow_catcher = False
    suelo.visible_camera = False
    for o in mallas:
        o.visible_camera = True
    _render(base + '-objeto.png')
    suelo.visible_camera = True
    suelo.is_shadow_catcher = True
    for o in mallas:
        o.visible_camera = False
    _render(base + '-sombra.png')
    for o in mallas:
        o.visible_camera = True


def _componer(base, p, fondo, opacidad=1.0):
    from PIL import Image
    objeto = Image.open(base + '-objeto.png').convert('RGBA')
    alfa = Image.open(base + '-sombra.png').convert('RGBA').getchannel('A').point(lambda a: int(a * opacidad))
    sombra = Image.new('RGBA', objeto.size, tuple(_hex(p['sombra'])) + (0,))
    sombra.putalpha(alfa)
    sombra.save(base + '-sombra.png')
    lienzo = Image.new('RGBA', objeto.size, tuple(_hex(p['fondo'])) + (255 if fondo else 0,))
    lienzo = Image.alpha_composite(lienzo, sombra) if fondo else sombra
    return Image.alpha_composite(lienzo, objeto)


def _grano(img, cantidad=GRANO):
    from PIL import Image, ImageChops
    ruido = Image.effect_noise(img.size, 255 * cantidad).convert('L')
    capa = Image.merge('RGB', (ruido, ruido, ruido))
    rgb_ = ImageChops.add(img.convert('RGB'), capa, scale=1, offset=-128)
    rgb_.putalpha(img.getchannel('A'))
    return rgb_


def renderizar_maqueta(ruta, p):
    """Una maqueta entera sobre su fondo liso, del color exacto de la paleta, con sombras teñidas y grano."""
    import os
    base = ruta[:-4]
    _capas(base)
    _grano(_componer(base, p, fondo=True)).convert('RGB').save(ruta)
    os.remove(base + '-objeto.png')
    os.remove(base + '-sombra.png')


def renderizar_pieza(ruta, p):
    """Una pieza suelta para un juego: fondo transparente. Guarda también sus dos capas (`-objeto`, `-sombra`)
    para que el juego pueda levantar el objeto y dejar la sombra en el suelo."""
    base = ruta[:-4]
    _capas(base)
    _componer(base, p, fondo=False, opacidad=0.9).save(ruta)


def a_la_derecha(x, fondo=0.0):
    """Posición en el suelo que queda `x` unidades a la derecha en pantalla y `fondo` unidades hacia atrás."""
    k = math.sqrt(0.5)
    return (x * k - fondo * k, x * k + fondo * k, 0)
