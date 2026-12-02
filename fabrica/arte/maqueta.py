"""Fábrica de maquetas: primitivas, materiales, luz y cámara comunes a todas las piezas.

Todo lo que define el estilo vive aquí. Las piezas (piezas.py) solo colocan cajas y cilindros.
"""
import math

import bpy
from mathutils import Vector

# ------------------------------------------------------------------ paletas
# Cada paleta: un fondo (que es también el suelo), un color dominante, un acento, un verde
# para lo vegetal y tres neutros. Nunca más: la gracia del estilo es la paleta corta.
PALETAS = {
    'teja': dict(fondo='#e9c9a6', dominante='#d9684a', acento='#5f8f8b', verde='#5f8f8b', claro='#f3efe6', medio='#c9c2b4', oscuro='#2b2f36', cristal='#26343f'),
    'menta': dict(fondo='#a9d6c8', dominante='#f2efe4', acento='#e8674c', verde='#3f8f6a', claro='#f2efe4', medio='#8fbfb1', oscuro='#27403b', cristal='#27403b'),
    'azul': dict(fondo='#e8ebf2', dominante='#4a63e0', acento='#f3f4f8', verde='#4a63e0', claro='#f3f4f8', medio='#c5cbe0', oscuro='#27306b', cristal='#27306b'),
}

# ------------------------------------------------------------------ reglas del estilo
CAMARA_INCLINACION = 60.0   # grados desde la vertical: las baldosas salen el doble de anchas que altas
CAMARA_GIRO = 45.0
SOL_ALTURA = 52.0           # grados desde la vertical
SOL_GIRO = -128.0
SOL_FUERZA = 3.2
SOL_TAMANO = 14.0           # grados: cuanto mayor, más blanda la sombra
CIELO_FUERZA = 0.9          # luz de relleno, del color del fondo
BISEL = 0.03                # borde redondeado por defecto
RUGOSIDAD = 0.75


def _lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgb(hex_):
    h = hex_.lstrip('#')
    return tuple(_lin(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)


_mats = {}


def material(hex_, rugosidad=RUGOSIDAD, luz=0.0):
    key = (hex_, rugosidad, luz)
    if key not in _mats:
        m = bpy.data.materials.new(hex_)
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = rgb(hex_)
        b.inputs['Roughness'].default_value = rugosidad
        if luz:
            b.inputs['Emission Color'].default_value = rgb(hex_)
            b.inputs['Emission Strength'].default_value = luz
        _mats[key] = m
    return _mats[key]


def _acabar(o, color, bisel, rugosidad, luz, grupo):
    o.data.materials.append(material(color, rugosidad, luz))
    if bisel:
        mod = o.modifiers.new('bisel', 'BEVEL')
        mod.width = bisel
        mod.segments = 3
        mod.limit_method = 'ANGLE'
    if grupo:
        o.parent = grupo
    return o


def caja(medidas, pos, color, bisel=BISEL, giro=(0, 0, 0), grupo=None, rugosidad=RUGOSIDAD, luz=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos, rotation=giro)
    o = bpy.context.object
    o.scale = medidas
    bpy.ops.object.transform_apply(scale=True)
    return _acabar(o, color, bisel, rugosidad, luz, grupo)


def cilindro(radio, alto, pos, color, bisel=0.02, giro=(0, 0, 0), caras=20, grupo=None, rugosidad=RUGOSIDAD):
    bpy.ops.mesh.primitive_cylinder_add(radius=radio, depth=alto, vertices=caras, location=pos, rotation=giro)
    return _acabar(bpy.context.object, color, bisel, rugosidad, 0.0, grupo)


def bola(radio, pos, color, facetas=1, grupo=None, escala=(1, 1, 1)):
    bpy.ops.mesh.primitive_ico_sphere_add(radius=radio, subdivisions=facetas, location=pos)
    o = bpy.context.object
    o.scale = escala
    return _acabar(o, color, 0, 0.85, 0.0, grupo)


def cono(radio, alto, pos, color, caras=7, grupo=None):
    bpy.ops.mesh.primitive_cone_add(radius1=radio, radius2=0, depth=alto, vertices=caras, location=pos)
    return _acabar(bpy.context.object, color, 0, 0.85, 0.0, grupo)


def grupo(nombre, pos=(0, 0, 0), giro_z=0.0):
    e = bpy.data.objects.new(nombre, None)
    bpy.context.collection.objects.link(e)
    e.location = pos
    e.rotation_euler = (0, 0, giro_z)
    return e


# ------------------------------------------------------------------ escena

def preparar(fondo, ancho, alto, escala, mira=(0, 0, 0.6), muestras=96, transparente=False):
    """Deja lista la escena: suelo del color del fondo (sin horizonte), sol blando y cámara sin perspectiva."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = muestras
    s.cycles.use_denoising = True
    s.render.resolution_x, s.render.resolution_y = ancho, alto
    s.render.film_transparent = transparente
    s.view_settings.view_transform = 'Standard'
    mundo = bpy.data.worlds.new('mundo')
    s.world = mundo
    mundo.use_nodes = True
    cielo = mundo.node_tree.nodes['Background']
    cielo.inputs[0].default_value = rgb(fondo)
    cielo.inputs[1].default_value = CIELO_FUERZA
    bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, 0))
    suelo = bpy.context.object
    suelo.data.materials.append(material(fondo, 0.95))
    if transparente:
        suelo.is_shadow_catcher = True   # de la pieza suelta solo queda ella y su sombra
    sol = bpy.data.lights.new('sol', 'SUN')
    sol.energy = SOL_FUERZA
    sol.angle = math.radians(SOL_TAMANO)
    so = bpy.data.objects.new('sol', sol)
    bpy.context.collection.objects.link(so)
    so.rotation_euler = (math.radians(SOL_ALTURA), 0, math.radians(SOL_GIRO))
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


def renderizar(ruta):
    bpy.context.scene.render.filepath = ruta
    bpy.ops.render.render(write_still=True)


def a_la_derecha(x):
    """Posición en el suelo que queda `x` unidades a la derecha en pantalla (para poner piezas en fila)."""
    k = math.sqrt(0.5)
    return (x * k, x * k, 0)
