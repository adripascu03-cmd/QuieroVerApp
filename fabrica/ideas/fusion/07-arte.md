# Dirección de arte · maquetas de lo corriente

Informe del Director de arte, 2 de diciembre de 2026, a partir de las referencias (`referencias.md`) y de la primera prueba de render. Las reglas que da están aplicadas en `fabrica/arte/maqueta.py`.

Maqueta por código y Cycles alcanza el estilo de las referencias: falta dirección, no medios. No he visto las imágenes originales ni he renderizado nada: los tiempos por pieza son estimados.

## Rasgos comunes
- **Cámara:** elevada, sin fuga ni horizonte.
- **Luz:** un solo sol bajo; una sombra larga y blanda por objeto.
- **Paleta:** dominante, acento y neutros; de dos a cinco colores.
- **Forma:** cajas y cilindros de canto redondeado, color plano por pieza, sin textura dibujada.
- **Composición:** sujeto aislado sobre fondo liso, contorno limpio con detalle menudo dentro, figuritas que dan escala.

## Reglas
- **Cámara única:** ortográfica, 60° desde la vertical y giro de 45° (hoy 58°): rombo 2:1 exacto, cómodo para el código 2D.
- **Luz:** un sol de 5° de tamaño angular (hoy 14°), a 30° de altura en maquetas y 60° en fichas; sombras hacia abajo-derecha, teñidas con el neutro oscuro al 28 %.
- **Forma y detalle:** lo fabricado, biselado (8 % del lado menor o más); lo que crece, facetado. Nada más fino que 1/16 del ancho.
- **Material:** mate (rugosidad 0,9), sin brillos ni emisión; grano del 2 % en posproceso.
- **Fondo:** color plano exacto, compuesto después sobre un render transparente cuyo suelo solo recoge la sombra.
- **Color:** neutros 50 %, dominante 30 %, verde 12 %, acento 8 %.
- **Tipografía:** Rubik 500 y 700 (esquinas redondeadas como los biseles; licencia por confirmar), en neutro oscuro, sin contorno ni degradado.

## Tres paletas
| Paleta | Fondo | Dominante | Acento | Claro | Oscuro | Verde |
|---|---|---|---|---|---|---|
| **Siesta**: cálida, nostálgica | `#EDC7A2` | `#D8623F` | `#2F7F86` | `#FBF3E4` | `#4B3A3F` | `#7FA07A` |
| **Piscina**: fresca, veraniega | `#BFE3D6` | `#2FA39B` | `#F0603C` | `#FFF6E6` | `#1F4B55` | `#6BA85C` |
| **Muelle**: gráfica, industrial | `#2F5FD0` | `#F4F1EA` | `#F7C531` | `#C9D8F5` | `#17264D` | `#5DB89A` |

Recomiendo Siesta para empezar; la paleta es un parámetro, y un mundo nuevo es volver a renderizar.

## Crítica de la gasolinera
**Funciona:** sin horizonte, paleta corta, lectura inmediata; el rebote teja en la caseta y la penumbra bajo la marquesina ya parecen maqueta física.

**La delata:**
- **Sobreexposición.** El fondo pedido `#e9c9a6` sale `#ffd9a9` y la teja `#d9684a` sale `#ff896e`: el rojo llega al tope y el crema se quema. Las sombras son una mancha del mismo naranja.
- **Vacío.** Solo el 15 % del cuadro difiere del fondo; la carretera se corta en el aire.
- **Proporciones realistas:** pilares como alfileres, ruedas pequeñas.
- **Dos lenguajes:** biseles de 0,03 invisibles junto a arbustos que parecen dados.

**Cinco cambios, por impacto:**
1. **Bandeja y encuadre.** Todo sobre una losa redondeada con canto visible, un paso más clara que el fondo, al 70 % del ancho; la carretera muere en su borde.
2. **Luz calibrada.** Las reglas de arriba, bajando la energía hasta que cada color medido coincida con su código.
3. **Proporción de juguete.** Pilares ×2,5, ruedas ×1,4, vehículos ×1,3 frente a los edificios; biseles de cuatro segmentos.
4. **Materiales.** Dos tonos por color (tapa y cuerpo); cristales y ruedas en neutro oscuro, no en negro.
5. **Detalle en tres escalones.** Una forma grande, cuatro medianas y diez pequeñas agrupadas (figuritas, neumáticos, conos, macetas); vegetación en dos verdes con vértices desplazados.

## Fabricación y coste
1. Tres fotos del objeto real (nunca ilustraciones ajenas) y su silueta en 5–8 primitivas.
2. Código con el kit, nombrando colores por papel («dominante»), no por código.
3. Render a 512 px con el montaje fijo; si la pieza circula, cuatro orientaciones con la luz de maqueta.
4. Posproceso por código (sombra teñida, grano, reducción) y hoja de contacto a 96 px sobre los tres fondos.

Coste: montaje y kit, un día, una sola vez. Cada objeto, 30–60 minutos de asistente y unos 10 segundos por vista; cada maqueta, 2–4 horas.

## Fichas y maqueta
**Ficha (96–160 px):** un objeto reconocible en silueta negra que llena el 80 % de la caja; tres colores y un solo detalle de acento; ruedas, asas y chimeneas exageradas ×1,5; sin peana (el hueco del tablero se dibuja en vector). Cada nivel cambia de silueta y tamaño, no solo de color: si dos vecinos se confunden en gris a 96 px, se rehace.

**Maqueta:** una bandeja, un edificio protagonista en el dominante, un 30 % de suelo libre y sombras largas hacia el mismo lado. El circuito es una carretera con curvas dentro de la bandeja; marquesinas y puentes van en capa aparte para que las piezas pasen por debajo.

## Qué luce
Lo fabricado con cajas y cilindros: carretera, electrodomésticos, quioscos, muelle. No lucen animales, caras, tela, cristal, líquidos, carrocerías curvas ni nada que pida letras o alambre fino.

Quince objetos: bombona de butano, buzón, cafetera italiana, tostadora, radiocasete, televisor de tubo, lavadora, nevera, máquina expendedora, cabina telefónica, quiosco, surtidor, contenedor marítimo, caravana y carretilla elevadora.

## Evitar
Cielos degradados, brillos, contornos negros, texto con borde, colores de «rareza», mascotas de ojos grandes y el circuito circular. El low poly isométrico ya es un tópico de tutorial: la identidad la ponen el tema (lo corriente de aquí: butano, quiosco, peaje) y la disciplina de paleta.
