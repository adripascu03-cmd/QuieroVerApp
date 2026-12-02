# Quiero ver · galería de prueba

Prueba visual de cómo se vería lo que guardas en «Quiero ver», hecha a partir de las referencias de `../../fabrica/ideas/quiero-ver/referencias.md`. Es una sola página (`quiero-ver.html`) que se abre en cualquier navegador; no usa bibliotecas ni imágenes.

## Qué enseña

Cada cosa guardada es un objeto con grosor, y cada tipo tiene su forma: la película es un cartel vertical, el libro tiene lomo ancho, el vídeo es apaisado y el pódcast es cuadrado. Hay tres maneras de recorrerlos:

- **Pila** (la que sale al abrir). Lo demás espera tumbado, todo al mismo ancho y con el título en el canto; lo que toca se levanta de frente. Se desliza en vertical.
- **Estante.** Lomos apretados; el que queda en el centro gira y enseña la portada. Se desliza en horizontal.
- **Cajón.** Una fila en diagonal de fundas iguales, como en una tienda de discos; la que toca se sale de la fila, recupera su forma y se gira hacia ti.

Además: filtros por tipo, «Ya la vi» con deshacer, y una lista de lo hecho. La vista elegida y lo marcado se guardan en el navegador. En el móvil se pasa deslizando o tocando por encima y por debajo; con ratón hay flechas, y las del teclado también valen.

## Qué no es

- **Las portadas son de ejemplo**, dibujadas por código a partir del título. Los títulos de películas y libros son clásicos; los vídeos y pódcast son inventados.
- **No guarda nada nuevo.** Añadir desde «compartir» es el corazón de la app y solo se puede hacer en una app instalada.
- No está probado en un iPhone real, solo en un navegador a su tamaño.

## Cómo está hecha

- El dedo mueve una lista invisible del navegador (así el arrastre y la inercia son los del sistema) y, a cada paso, el código coloca cada objeto según lo lejos que queda del centro.
- Cada objeto lleva su propia perspectiva y el orden de pintado se decide por código, sin depender de que el navegador ordene el 3D.
- El tamaño de letra de cada portada se calcula para que el título quepa.

La crítica del Director de arte a la primera versión, y lo que se cambió por ella, está en `../../fabrica/ideas/quiero-ver/07-arte.md`.

Lo siguiente, cuando haya treinta pendientes reales de la persona: montarlos aquí con la vista previa de cada enlace y compararlo con Sofa (`../../fabrica/ideas/quiero-ver/02-puerta-1.md`).
