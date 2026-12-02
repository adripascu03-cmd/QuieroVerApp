# Widget en la pantalla de inicio

Una app web no puede poner widgets en iOS por sí misma. La forma de tenerlo es **Scriptable**, una app gratuita que dibuja widgets a partir de un pequeño programa.

> El programa usa solo funciones documentadas de Scriptable y está ejecutado contra una imitación de Scriptable para comprobar el dibujo, pero no en un iPhone. Si algo sale descuadrado, dime qué ves.

Los mismos pasos están dentro de la app, en **Ajustes → Widget en la pantalla de inicio**, con el programa ya relleno.

> No lo busques como «Hucha» en la lista de widgets del iPhone: aparece como **Scriptable**.

1. Instala **Scriptable** desde el App Store (gratis).
2. En Hucha: **Ajustes → Widget en la pantalla de inicio → Preparar el programa → Copiar el programa**. Ya lleva tu dirección y una clave (`hk_ver_…`) que solo deja leer el resumen del mes.
3. En Scriptable, **+** para crear un script y pega. Llámalo «Hucha». Pulsa ▶: debe salir una vista previa.
4. En la pantalla de inicio: mantén pulsado un hueco → **Editar** → **Añadir widget** → busca **Scriptable** → tamaño pequeño o mediano → **Añadir widget**.
5. Mantén pulsado el widget → **Editar widget** → **Script: Hucha**.

Si prefieres hacerlo a mano, el programa es [widget-scriptable.js](widget-scriptable.js): rellena sus dos primeras líneas con tu dirección y tu clave.

El widget enseña lo gastado en el mes y lo de hoy, y debajo un hilo con una bolita por grupo de gasto, de mayor a menor; el anillo del final es lo que te queda sin gastar. El mediano añade los tres grupos que más pesan y lo que hay en la cuenta (si has anotado tu saldo en la app). iOS decide cada cuánto lo refresca (suele ser cada 15–30 minutos).

**Dos dibujos a elegir.** De serie salen las bolitas en un hilo. Para el abanico de hilos (una barra arriba y un hilo hacia cada grupo), mantén pulsado el widget → **Editar widget** → en el campo **Parameter** escribe `hilos`. Se elige en cada widget, así que puedes tener los dos a la vez.

**Se actualiza solo.** Lo que pegas en Scriptable es un programa muy corto que descarga el dibujo de tu propia Hucha cada vez que el widget se refresca. Cuando la app mejora el widget, te llega sin volver a pegar nada. Si no hay conexión, usa la última copia.

**No se mueve ni se toca por dentro.** iOS solo deja que un widget sea una imagen fija que se renueva cada rato; no admite animaciones (los puntos recorriendo los hilos, como en la app) ni botones propios en este tipo de widget. Al tocarlo se abre la app.
