# Apple Pay: que cada pago se apunte solo

El iPhone puede lanzar un atajo cada vez que pagas acercando el móvil. Ese atajo manda el importe y el comercio a tu servidor de Hucha, que lo clasifica y lo guarda. La próxima vez que abras la app, ya está.

Necesitas tener Hucha desplegada y conectada ([desplegar.md](desplegar.md)).

> El servidor está probado con llamadas idénticas a las que hace el atajo. Lo que no he podido probar es el atajo en un iPhone real con la tarjeta de Trade Republic: haz un pago pequeño de prueba al terminar.

Los mismos pasos están dentro de la app, en **Ajustes → Apple Pay**, con la dirección lista para copiar.

## 1. Crea tu dirección

En Hucha: **Ajustes → Apple Pay → Crear mi dirección**. Cópiala. Lleva dentro una clave (`hk_pago_…`) que solo sirve para apuntar pagos; no deja ver tus datos. Solo se muestra una vez: si la pierdes, anúlala y crea otra.

## 2. Monta la automatización

En el iPhone, app **Atajos** → abajo, **Automatización** → **+**.

1. Elige **Transacción**. (En iOS recientes puede llamarse **Cartera**: «Cuando toque una tarjeta o pase».)
2. **Tarjeta**: la de Trade Republic. Deja todas las categorías marcadas.
3. Marca **Ejecutar inmediatamente**.
4. **Siguiente** → **Nueva automatización en blanco**.
5. Busca la acción **Obtener contenido de URL**, añádela y en «URL» pega tu dirección.
6. Toca la flecha **›** de esa acción y pon:
   - **Método**: `POST`.
   - **Cuerpo de la solicitud**: `JSON`. Añade dos campos de tipo Texto:
     - `amount` → toca el valor, elige **Entrada del atajo** y dentro **Importe**.
     - `merchant` → **Entrada del atajo** → **Comercio**.
7. Opcional, para ver la confirmación: añade **Obtener valor del diccionario** (clave `message`) y después **Mostrar notificación** con ese valor. Verás algo como «Mercadona: 23,40 € en Supermercado. Llevas 512 € este mes.»
8. **OK**.

## 3. Pruébalo

Haz un pago pequeño acercando el iPhone y abre Hucha. Debe salir en Movimientos con la marca «Apple Pay», y en **Ajustes → Apple Pay** la clave dirá «Funciona: usada por última vez…».

## Qué esperar

- **Solo pagos en tienda.** El disparador salta al acercar el móvil. Las compras por internet con Apple Pay no lo activan.
- **A veces falla.** Si el banco tarda en mandar los datos a Cartera, iOS da «La automatización ha fallado». Es un fallo conocido de iOS sin arreglo.
- **Nunca duplica.** Si el atajo repite la llamada, el servidor lo detecta. Y cuando importes el extracto del mes, los pagos que ya entraron por aquí se reconocen.

Por eso conviene importar el extracto de Trade Republic una vez al mes: recoge lo que el atajo no vio.

## Si no funciona

| Qué pasa | Qué mirar |
|---|---|
| No aparece nada en la app | Abre la app y espera unos segundos: sincroniza al abrir. En Ajustes, la clave del atajo debe decir «Funciona: usada por última vez…». |
| La clave sigue sin usarse | La llamada no llega: revisa que la dirección esté pegada entera (acaba en tu clave), que el método sea `POST` y el cuerpo `JSON`. |
| Llega pero sin importe | La tarjeta no pasa los datos a Cartera. Comprueba que en Cartera, al tocar la tarjeta, salen las últimas transacciones. |
| Entra «sin clasificar» | Es un comercio que la app no conoce. Ponle categoría, marca «usar siempre» y el próximo pago ahí ya entra bien. |
