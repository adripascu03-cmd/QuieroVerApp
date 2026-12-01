# Seguridad y conexión con el banco

Escrito en diciembre de 2026. Lo que se dice aquí de Trade Republic y de iOS puede cambiar; al final se indica de dónde sale cada cosa.

## Dónde están tus datos

- En tu iPhone y en tu ordenador, dentro del navegador (la app instalada desde Safari es eso: un navegador sin barra).
- En **tu propia cuenta de Cloudflare**, en una base de datos que solo usa esta app. No hay ninguna empresa en medio, ni analíticas, ni anuncios, ni nadie más con acceso.
- Los datos viajan siempre cifrados (HTTPS).

## Qué protege el acceso

- **La contraseña de la app.** Sin ella, la dirección no enseña nada: cualquiera puede abrir la página, pero sale vacía. Se guarda de forma que no se puede leer ni recuperar, y tras varios intentos fallidos el servidor hace esperar.
- **Claves separadas y limitadas.** La del atajo de Apple Pay solo sirve para apuntar pagos; la del widget, solo para leer el resumen del mes. Ninguna de las dos deja ver tus movimientos, y se anulan desde Ajustes.
- **La app nunca tiene tus credenciales del banco.** Ni teléfono, ni PIN, ni nada con lo que se pueda mover dinero. Lo peor que puede pasar si alguien entra es que **vea** tus gastos; no puede tocar tu cuenta.

## Lo que no hace (para que lo sepas)

- **No está cifrada de extremo a extremo.** Quien tenga la contraseña de la app, o entre en tu cuenta de Cloudflare, puede leer los movimientos. Por eso las dos cosas de abajo importan.
- **No pide Face ID al abrirse.** La barrera es el bloqueo del propio iPhone.
- **Las sesiones no caducan solas.** Si pierdes un dispositivo, entra desde otro y ciérrale la sesión en **Ajustes → Sincronización → Dispositivos con la sesión abierta**. La contraseña no se puede recuperar, pero sí cambiar si la olvidas: en la pantalla de entrada, «No recuerdo la contraseña» explica cómo (hay que guardar una frase secreta en tu Cloudflare, que es la prueba de que el servidor es tuyo).

## Qué te recomiendo hacer

1. Una contraseña de la app larga y que no uses en otro sitio.
2. **Verificación en dos pasos en Cloudflare y en GitHub.** Son las dos puertas de atrás: quien entre ahí puede leer la base de datos o cambiar la app.
3. El iPhone con código y Face ID, como ya lo tendrás.

## ¿Se puede conectar con Trade Republic de forma automática y segura?

**Hoy, de forma oficial y con los nombres de los comercios, no.** En detalle:

| Vía | ¿Sirve? | Por qué |
| --- | --- | --- |
| API oficial para clientes | No existe | Trade Republic no ofrece a sus clientes ninguna forma de leer su cuenta desde otra app. |
| Open banking (PSD2) | Existe, pero no sirve para esto | Solo pueden usarlo empresas con licencia. Uno de esos proveedores (Enable Banking) añadió Trade Republic en 2026 y deja usarlo gratis con tu propia cuenta, pero quienes lo han probado cuentan que cada movimiento llega **sin nombre de comercio**: solo fecha e importe. Sin el comercio no se puede clasificar nada. Además hay que renovar el permiso cada 90 días. |
| `pytr` (programa no oficial) | Funciona a ratos; **no lo recomiendo** | Habría que darle a la app tu teléfono y tu PIN de Trade Republic, se rompe cada vez que el banco cambia algo, y no es una vía que el banco reconozca. |
| Exportar el CSV | Sí, y es lo que usa la app | Lo sacas tú desde la app del banco; trae comercio, tipo y categoría. No hay exportación programada: hay que pedirla a mano. |
| Atajo de Apple Pay | Sí, automático | Cada pago acercando el iPhone se apunta solo, con importe y comercio. No cubre compras por internet, transferencias ni ingresos. |
| Atajo al recibir una notificación | **Prometedor, sin probar** | Desde iOS 27, Atajos puede lanzarse cuando llega una notificación de una app concreta y leer su texto. Si las notificaciones de Trade Republic traen importe y concepto, eso apuntaría también compras online, transferencias (el alquiler) e ingresos (la nómina), sin dar ninguna credencial. No está probado con Trade Republic. |

La combinación que hoy da menos trabajo: **Apple Pay para el día a día** y **el CSV una vez al mes** para lo que no pasa por el móvil (alquiler, nómina, compras online). Al importar no se duplica nada: lo que ya apuntó el atajo se une con su línea del extracto.

## Si algún día se quiere convertir en una app para más gente

- **Leer cuentas bancarias de otras personas está regulado en la UE**: hace falta registrarse como proveedor de información sobre cuentas ante el banco central del país, o trabajar con contrato a través de un proveedor que ya tenga la licencia.
- **App Store**: cuenta de desarrollador de Apple (99 USD al año) y una app nativa de verdad. Apple suele rechazar las que son solo una web envuelta, y los widgets reales de iOS solo se pueden hacer desde una app nativa.
- Habría que añadir cuentas de usuario, cifrado por usuario, política de privacidad y soporte para más bancos.

## De dónde sale esto

- Interfaz PSD2 de Trade Republic solo para proveedores con licencia: guía para terceros de Trade Republic.
- Trade Republic en Enable Banking sin datos de comercio: varios informes de usuarios en proyectos de código abierto que lo usan (2026). No lo he probado yo.
- Estado de `pytr`: su repositorio público (fallos de inicio de sesión en noviembre de 2026).
- Disparador de notificaciones en Atajos desde iOS 27: documentación de Apple y reseñas; visto a través de terceros, no probado en un dispositivo.
- Requisitos legales: directrices de la Autoridad Bancaria Europea sobre proveedores de información sobre cuentas.
