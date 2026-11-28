# Apple Pay: que cada pago se apunte solo

El iPhone puede lanzar un atajo cada vez que pagas acercando el móvil. Ese atajo manda el importe y el comercio a tu servidor de Hucha, que lo clasifica y lo guarda. La próxima vez que abras la app, ya está.

Necesitas tener Hucha desplegada y conectada ([desplegar.md](desplegar.md)).

> El servidor está probado con llamadas idénticas a las que hace el atajo. Lo que no he podido probar es el atajo en un iPhone real con la tarjeta de Trade Republic: haz un pago pequeño de prueba al terminar.

## 1. Crea la clave

En Hucha: **Ajustes → Apple Pay y widget → Crear clave para el atajo**. Copia la **dirección** y la **clave** (empieza por `hk_pago_`). La clave solo se muestra una vez; si la pierdes, anúlala y crea otra.

## 2. Monta la automatización

En el iPhone, app **Atajos** → pestaña **Automatización** → **+**.

1. Elige **Transacción**. (En iOS 26 o posterior puede estar dentro de Cartera: «Cuando toque una tarjeta o pase».)
2. **Tarjeta**: la de Trade Republic. Deja todas las categorías marcadas.
3. Marca **Ejecutar inmediatamente** y desactiva «Notificar al ejecutar».
4. **Siguiente** → **Nueva automatización en blanco**.
5. Añade la acción **Obtener contenido de URL** y ábrela con la flecha:
   - **URL**: la dirección que copiaste (termina en `/api/ingest`).
   - **Método**: `POST`.
   - **Cabeceras** → nueva: clave `Authorization`, valor `Bearer ` seguido de tu clave (con el espacio: `Bearer hk_pago_…`).
   - **Cuerpo de la solicitud**: `JSON`. Añade dos campos de tipo Texto:
     - `amount` → toca el valor, elige **Entrada del atajo** y dentro **Importe**.
     - `merchant` → **Entrada del atajo** → **Comercio**.
6. Opcional, para ver la confirmación: añade **Obtener valor del diccionario** (clave `message`) y después **Mostrar notificación** con ese valor. Verás algo como «Mercadona: 23,40 € en Supermercado. Llevas 512 € este mes.»
7. **OK**.

## Qué esperar

- **Solo pagos en tienda.** El disparador salta al acercar el móvil. Las compras por internet con Apple Pay no lo activan.
- **A veces falla.** Si el banco tarda en mandar los datos a Cartera, iOS da «La automatización ha fallado». Es un fallo conocido de iOS sin arreglo.
- **Nunca duplica.** Si el atajo repite la llamada, el servidor lo detecta. Y cuando importes el extracto del mes, los pagos que ya entraron por aquí se reconocen.

Por eso conviene importar el extracto de Trade Republic una vez al mes: recoge lo que el atajo no vio.

## Si no funciona

| Qué pasa | Qué mirar |
|---|---|
| No aparece nada en la app | Abre la app y espera unos segundos: sincroniza al abrir. En Ajustes, la clave del atajo debe decir «Usada por última vez…». |
| La clave sigue «Sin usar todavía» | La llamada no llega: revisa la URL y que la cabecera sea `Authorization` con `Bearer ` delante. |
| Llega pero sin importe | La tarjeta no pasa los datos a Cartera. Comprueba que en Cartera, al tocar la tarjeta, salen las últimas transacciones. |
| Entra «sin clasificar» | Es un comercio que la app no conoce. Ponle categoría, marca «usar siempre» y el próximo pago ahí ya entra bien. |
