# Fábrica de maquetas

Aquí se fabrica el arte «de maqueta» de los juegos: objetos low poly construidos por código y renderizados como imágenes. No se usa ningún modelo, textura ni imagen ajenos: todo son cajas, cilindros y esferas facetadas con bordes redondeados, una paleta corta y una luz suave.

## Por qué así

- **Coste cero por pieza.** Una pieza nueva son entre diez y treinta líneas en `piezas.py` y unos segundos de render.
- **Estilo constante.** Todas las piezas comparten cámara, luz, materiales y paleta: una pieza hecha hoy casa con una hecha dentro de un año.
- **Cambiar de paleta es cambiar una palabra.** El mismo objeto sale en cualquiera de las paletas de `maqueta.py`.
- **Dentro del juego son imágenes.** No hay 3D en vivo: el juego mueve dibujos ya hechos, así que va fluido en cualquier móvil.

## Cómo se usa

Hace falta Python con Blender como módulo (`pip install bpy`; se probó con bpy 5.3 y Python 3.13, render Cycles en CPU).

```
python render.py pieza quiosco quiosco.png              # una pieza suelta: fondo transparente, más sus capas -objeto y -sombra
python render.py catalogo salida/                       # las doce piezas, listas para un juego
python render.py muestra muestras/piezas.png            # todas juntas sobre su fondo, por familias
python render.py muestra x.png --paleta siesta          # lo mismo en otra paleta (siesta, piscina, muelle)
```

![Las doce piezas de la paleta «Piscina»](muestras/piezas-piscina.jpg)

## Reglas del estilo

Están escritas como código en `maqueta.py` (cámara, sol, materiales, biselado) y explicadas en `../ideas/fusion/07-arte.md`.

## Tiempos medidos

En una máquina de 4 núcleos sin tarjeta gráfica: una pieza suelta de 512 × 512 con sus dos capas, unos 10 segundos; la hoja de las doce piezas a 1600 px, unos dos minutos y medio.
