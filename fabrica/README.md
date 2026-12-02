# Fábrica de apps

Aquí se decide qué apps se hacen, se hacen y se preparan para publicar. La guía larga (costes, tiendas, cómo se cobra) está en el documento «Fábrica de apps: guía y proceso».

## Cómo pasa una idea por la fábrica

| Etapa | Quién | Qué deja en la carpeta de la idea |
| --- | --- | --- |
| 0. Idea cruda | La persona | `00-idea.md`: la idea con sus palabras y sus referencias |
| 1. Mercado | Explorador de mercado | `01-mercado.md` |
| 2. Debate | El tribunal (seis voces) | `../tribunal/<fecha>-puerta-1.md`: lo que dice cada una, y la réplica |
| **Puerta 1: ¿hay hueco?** | La persona decide | `02-puerta-1.md`: veredictos, acuerdos, desacuerdos y recomendación |
| 3. Concepto | Producto (o Diseñador de juego y Director de arte, si es un juego) | `03-concepto.md` y `07-arte.md` |
| 4. Negocio | Negocio | `04-negocio.md` |
| **Puerta 2: ¿salen los números?** | La persona decide | `05-puerta-2.md` |
| 5. Diseño | La persona y Director de arte | `07-arte.md` y sus imágenes |
| 6. Desarrollo | Desarrollo y Pruebas | `apps/<nombre>/` |
| 7. Tienda | Tienda | `08-tienda.md` |
| 8. Medir | Medición | `09-medicion.md` |
| **Puerta 3: ¿retiene y paga?** | La persona decide | anuncios, mejorar o archivar |

Las cuentas de pago (Apple, Google) no hacen falta hasta la etapa 7. Hasta ahí todo se prueba en el iPhone con Expo Go y en el navegador.

## El tribunal

Las ideas no las juzga una sola voz. Seis asistentes leen la misma ficha de mercado, cada uno desde su sitio, **sin ver lo que dicen los demás**:

- **Abogado del diablo**: busca por qué va a fracasar.
- **Defensor**: busca la mejor versión posible de la idea y por qué podría ganar.
- **Usuario escéptico**: decide si la descargaría, si pagaría y qué usa hoy en su lugar.
- **Negocio**: mira solo el dinero.
- **Guardián de las tiendas**: mira reglas, clones, licencias y propiedad intelectual.
- **Productor**: mira qué cuesta hacerla de verdad con lo que tenemos.

Después hay **réplica**: las voces que más chocan leen lo que dijo la otra y contestan qué conceden y qué mantienen. El moderador no promedia: escribe en qué están de acuerdo, en qué no, y deja la decisión a la persona.

## El resto del equipo

| Asistente | Cuándo entra | Qué hace |
| --- | --- | --- |
| Explorador de mercado | Etapa 1 | Trae hechos con fuentes: quién lo hace ya, qué cobra, qué critica la gente |
| Cazador de ideas | Cuando el cajón se vacía | Propone ideas pequeñas y distintas a partir de lo ya investigado |
| Diseñador de juego | Etapa 3, en juegos | Convierte una intuición en dos o tres conceptos distintos, con su bucle de juego |
| Director de arte | Etapas 3 y 5 | Convierte las referencias en un estilo que se pueda fabricar |
| Producto | Etapa 3, en apps | Recorta la idea a su primera versión |
| Negocio | Debate y etapa 4 | Cómo cobra y si salen las cuentas |
| Desarrollo | Etapa 6 | Programa sobre la base común |
| Pruebas | Etapa 6 | Usa la app como alguien nuevo y busca fallos |
| Tienda | Etapa 7 | Ficha, capturas, privacidad y notas para la revisión |
| Medición | Etapa 8 | Lee los números y propone un único cambio |

## Reglas de la casa

- **Nada de clones.** Se puede hacer un juego o una app de un género que ya existe; no una copia de uno concreto (su nombre, su arte, sus niveles, su aspecto). Cada app lleva nombre, tema, arte y progresión propios.
- **Cada dato, con su fuente** y con una nota de si se leyó la página o viene de terceros.
- **Lo que no se pudo comprobar se dice.**
- **Archivar pronto es barato.** Una idea que no pasa una puerta se guarda con el motivo; no se borra.

## Carpetas

- `ideas/<nombre>/`: una carpeta por idea, con los archivos de la tabla.
- `investigacion/`: estudios que sirven a varias ideas (por ejemplo, qué tipos de juegos tienen sentido).
- `tribunal/`: lo que dijo cada voz en cada puerta, tal cual, y el resumen del moderador.
- `arte/`: la fábrica de maquetas, el arte low poly hecho por código.
- `../.claude/agents/`: las instrucciones de cada asistente.
- `../hucha/`: la primera app, ya hecha.
