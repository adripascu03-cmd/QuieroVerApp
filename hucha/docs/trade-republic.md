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
| Compra o venta de valores, plan de inversión, Saveback | «Inversión y ahorro»: no cuenta como gasto. |
| Intereses y dividendos | Ingreso, en «Intereses y dividendos». |
| Recarga de saldo con tarjeta | «Traspasos»: no cuenta. |
| Transferencias y recibos | Sin clasificar la primera vez. Ponle categoría, marca «usar siempre» y ya no vuelve a preguntar (la nómina, el alquiler…). |

Puedes importar el mismo periodo las veces que quieras: cada movimiento lleva el identificador de Trade Republic y no se duplica. Si un pago ya estaba apuntado por Apple Pay o a mano (mismo importe, mismo día o el de al lado), se une al del extracto.

El lector está probado con seis exportaciones reales anonimizadas (las dos variantes del formato que existen). Si tu archivo no entra, la app dice qué columnas ha encontrado.

También acepta el CSV de otros bancos si trae columnas de fecha, concepto e importe.

## Lo que no hay: conexión directa

- **Trade Republic no tiene API pública** para particulares.
- **Open banking (PSD2)**: Trade Republic solo da acceso a proveedores con licencia. El único agregador con modo gratuito para particulares que lo lista (Enable Banking, en beta) devuelve los movimientos sin nombre de comercio, que es justo lo que hace falta para clasificar.
- **pytr** (herramienta no oficial): descarga los movimientos entrando con tu teléfono y tu PIN. Funciona, pero usa una API privada que se rompe a menudo, y obliga a dar tus credenciales del banco a un programa de terceros. No lo recomiendo como base. Si aun así lo usas por tu cuenta, Hucha lee su CSV.

Por eso el día a día va por Apple Pay ([apple-pay.md](apple-pay.md)) y el extracto sirve para repasar: una vez al mes lo importas y entra lo que el atajo no ve (compras por internet, transferencias, intereses).

## Pendiente

- Leer el extracto en **PDF**. Hoy solo CSV.
