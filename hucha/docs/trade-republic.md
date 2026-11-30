# Trade Republic

## Lo que funciona: importar la exportación oficial

Trade Republic ofrece desde abril de 2026 una exportación de transacciones en CSV.

1. En Trade Republic: **Perfil → Extractos → Exportación de transacciones**. (El nombre exacto del menú en español no lo he podido confirmar; en alemán es «Kontoauszüge → Transaktionsexport».)
2. Elige el periodo y crea el archivo.
3. En Hucha: **Ajustes → Importar movimientos del banco** → elige el archivo.

Qué hace la app con cada tipo de movimiento:

| En el archivo | En Hucha |
|---|---|
| Pago con tarjeta | Gasto. Se clasifica por el nombre del comercio; si no lo conoce, por el tipo de comercio que marca la tarjeta. |
| Devolución de tarjeta | Resta gasto en esa misma categoría. |
| Abono en la tarjeta desde una entidad financiera | Ingreso. Así pagan las nóminas plataformas como Deel: en el archivo aparece como un «pago con tarjeta» en positivo, pero no es una devolución. |
| Pago con tarjeta a otra entidad financiera (recargar Revolut, un monedero) | «Traspasos»: es dinero tuyo que cambia de sitio, no cuenta como gasto. Si para ti sí lo es, cámbiale la categoría y marca «usar siempre». |
| Compra o venta de valores, plan de inversión, Saveback | «Inversión y ahorro»: no cuenta como gasto. |
| Intereses y dividendos | Ingreso, en «Intereses y dividendos». |
| Recarga de saldo con tarjeta | «Traspasos»: no cuenta. |
| Transferencias y recibos | Si el concepto da una pista clara (nómina, alquiler) se clasifican; si no, quedan sin clasificar la primera vez. Ponles categoría, marca «usar siempre» y ya no vuelve a preguntar. |

Lo que no tiene categoría no se pierde: si sale dinero cuenta como gasto y si entra cuenta como ingreso, hasta que le pongas la suya.

Dos reglas evitan que una coincidencia de palabras descuadre el mes:

- **El sentido del dinero manda.** Una transferencia que recibes de «Bar Pepe SL» no resta gasto en bares, y un pago no se apunta como ingreso. La única entrada de dinero que resta gasto es la devolución de un pago con tarjeta.
- **El tipo de movimiento fija la categoría.** Comprar o vender acciones de Amazon es inversión, no una compra en Amazon, y las reglas no lo cambian.

Para ver exactamente qué ha contado la app, en **Movimientos** están los filtros «Gastos», «Ingresos» y «No cuentan», cada uno con su total del mes.

Antes de importar, **«Ver qué trae el archivo y cómo se va a contar»** enseña, por meses y por tipo de movimiento, cuánto dinero entra y sale según el archivo y cuánto de eso sumará como ingreso o como gasto. No muestra nombres ni conceptos, solo totales, así que sirve para pedir ayuda si algo no cuadra.

Puedes importar el mismo periodo las veces que quieras: cada movimiento lleva el identificador de Trade Republic y no se duplica. Al reimportar, la clasificación de los movimientos que no has tocado a mano se pone al día. Si un pago ya estaba apuntado por Apple Pay o a mano (mismo importe, mismo día o el de al lado), se une al del extracto.

El lector está probado con seis exportaciones reales anonimizadas (las dos variantes del formato que existen). Si tu archivo no entra, la app dice qué columnas ha encontrado.

También acepta el CSV de otros bancos si trae columnas de fecha, concepto e importe.

## Lo que no hay: conexión directa

- **Trade Republic no tiene API pública** para particulares.
- **Open banking (PSD2)**: Trade Republic solo da acceso a proveedores con licencia. El único agregador con modo gratuito para particulares que lo lista (Enable Banking, en beta) devuelve los movimientos sin nombre de comercio, que es justo lo que hace falta para clasificar.
- **pytr** (herramienta no oficial): descarga los movimientos entrando con tu teléfono y tu PIN. Funciona, pero usa una API privada que se rompe a menudo, y obliga a dar tus credenciales del banco a un programa de terceros. No lo recomiendo como base. Si aun así lo usas por tu cuenta, Hucha lee su CSV.

Por eso el día a día va por Apple Pay ([apple-pay.md](apple-pay.md)) y el extracto sirve para repasar: una vez al mes lo importas y entra lo que el atajo no ve (compras por internet, transferencias, intereses).

## Pendiente

- Leer el extracto en **PDF**. Hoy solo CSV.
