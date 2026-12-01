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

El widget dibuja el mes como en la app: una barra arriba (lo que entra), hilos que se juntan y se abren, y un punto por grupo de gasto, más grande cuanto más se ha ido ahí. El anillo de la derecha es lo que te queda sin gastar. El pequeño muestra la cifra del mes y el dibujo. El mediano añade lo de hoy, tu saldo (si lo has anotado en la app) y, bajo cada punto, una mota por cada pago. iOS decide cada cuánto lo refresca (suele ser cada 15–30 minutos).
