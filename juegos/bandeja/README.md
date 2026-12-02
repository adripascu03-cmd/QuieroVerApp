# Bandeja

Primera prueba jugable del concepto «Bandeja» (`../../fabrica/ideas/fusion/03-concepto.md`): la maqueta del día.

Veinte piezas, las mismas para todo el mundo y a la vista desde el principio. Las colocas en una losa de 5 × 5; dos iguales juntas se funden en la siguiente de su familia. Al acabar puntúa cada pieza y lo bien que se lleva con sus vecinas, y te llevas la foto de tu maqueta con tus puntos frente a los que saca el programa con la misma bandeja.

- `bandeja.src.html`: el juego entero (página, estilo y reglas). No usa ninguna biblioteca.
- `sprites/`: las doce piezas (objeto y sombra por separado), renderizadas con `../../fabrica/arte/`.
- `montar.py`: mete las piezas dentro de la página y deja un solo archivo que se abre en cualquier navegador.

```
python montar.py                       # dist/bandeja.html, con las piezas de sprites/
python montar.py <renders> <salida>    # vuelve a reducir las piezas desde los renders de la fábrica de arte
```

## Lo que está decidido con números

Se simularon 200 bandejas con tres jugadores (al azar, mirando una jugada y mirando dos):

| Bandeja | Al azar | Una jugada | Dos jugadas | Fusiones por partida |
| --- | --- | --- | --- | --- |
| 5 × 5, piezas a 1/3/7/15 | 57 | 77 | 84 | 3,2 |
| **5 × 5, piezas a 1/4/12/32** | **72** | **93** | **103** | **5,4** |
| 4 × 4, 20 piezas | 78 | 86 | 99 | 5,2 |

Con los primeros valores fundir casi no compensaba (la pareja fundida valía un punto más que suelta). Con 1/4/12/32 pensar se nota: quien mira dos jugadas saca un 43 % más que quien juega al azar. La losa de 4 × 4 se queda sin sitio en media partida y apenas distingue al que piensa del que no.

## Lo que no está probado

- Con personas. Las cifras de arriba son de programas jugando.
- Si la bandeja del día tiene una jugada obvia y todos sacan lo mismo (es el riesgo que señaló el Diseñador de juego).
- Guardar la foto desde dentro de la app de Claude: el visor no deja que la página descargue archivos; hay que mantener el dedo sobre la imagen.
