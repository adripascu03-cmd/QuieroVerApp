# Fábrica de maquetas

Aquí se fabrica el arte «de maqueta» de los juegos: objetos low poly construidos por código y renderizados como imágenes. No se usa ningún modelo, textura ni imagen ajenos: todo son cajas, cilindros y esferas facetadas con bordes redondeados, una paleta corta y una luz suave.

## Por qué así

- **Coste cero por pieza.** Una pieza nueva son unas decenas de líneas en `piezas.py` y unos segundos de render.
- **Estilo constante.** Todas las piezas comparten cámara, luz, materiales y paleta: una pieza hecha hoy casa con una hecha dentro de un año.
- **Cambiar de paleta es cambiar una palabra.** El mismo objeto sale en cualquiera de las paletas de `maqueta.py`.
- **Dentro del juego son imágenes.** No hay 3D en vivo: el juego mueve dibujos ya hechos, así que va fluido en cualquier móvil.

## Cómo se usa

Hace falta Python con Blender como módulo (`pip install bpy`; se probó con bpy 5.3 y Python 3.13, render Cycles en CPU).

```
python render.py escena gasolinera muestras/gasolinera.png      # una maqueta completa, con su fondo
python render.py pieza furgoneta muestras/furgoneta.png         # una pieza suelta, fondo transparente y su sombra
python render.py catalogo salida/                               # todas las piezas, más una hoja de contactos
python render.py pieza furgoneta x.png --paleta menta           # la misma pieza en otra paleta
```

## Reglas del estilo

Están escritas como código en `maqueta.py` (cámara, sol, materiales, biselado) y explicadas en `../ideas/fusion/07-arte.md`.

## Tiempos medidos

En una máquina de 4 núcleos sin tarjeta gráfica: una maqueta de 1080 × 1080, unos 40 segundos; una pieza suelta de 512 × 512, unos 10.
