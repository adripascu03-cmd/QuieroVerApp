# Widget en la pantalla de inicio

Una app web no puede poner widgets en iOS por sí misma. La forma de tenerlo es **Scriptable**, una app gratuita que dibuja widgets a partir de un pequeño programa.

> El programa usa solo funciones documentadas de Scriptable y el servidor devuelve los datos que espera, pero no lo he podido ejecutar en un iPhone. Si algo sale descuadrado, dime qué ves.

1. Instala **Scriptable** desde el App Store.
2. En Hucha: **Ajustes → Apple Pay y widget → Crear clave para el widget**. Copia la dirección y la clave (`hk_ver_…`). Esta clave solo deja leer el resumen del mes.
3. En Scriptable, **+** para crear un script. Pega el contenido de [widget-scriptable.js](widget-scriptable.js) y rellena las dos primeras líneas con tu dirección y tu clave. Llámalo «Hucha».
4. Pulsa ▶ para probarlo: debe salir una vista previa.
5. En la pantalla de inicio: mantén pulsado → **+** → Scriptable → tamaño pequeño o mediano → añade el widget → tócalo → **Script: Hucha**.

El pequeño muestra lo gastado en el mes y lo de hoy. El mediano añade el reparto por grupos. iOS decide cada cuánto lo refresca (suele ser cada 15–30 minutos).
