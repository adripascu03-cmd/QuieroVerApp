# Hucha

App personal para llevar los gastos: movimientos clasificados solos, gráficos del mes, presupuestos y previsión de ahorro. Funciona en el iPhone (instalada desde Safari, sin App Store ni Mac) y en el ordenador, con los mismos datos en los dos.

Vive en esta carpeta, aparte de la app de iOS «Quiero ver» que hay en la raíz del repositorio. No comparten nada.

## Qué hace

- **Inicio**: el balance del mes en una sola cifra y, debajo, **el mes dibujado como un haz de hilos**: el dinero entra por arriba, los hilos se juntan en el centro y se abren hacia cada grupo de gasto con su color; de cada grupo cuelgan sus movimientos como puntos (uno por pago, más grande cuanto mayor fue). Al tocar un grupo se abre en subcategorías y comercios, y debajo aparecen **sus movimientos de mayor a menor**; al entrar en un comercio la lista se queda con los suyos y sus pagos se ponen en fila. Tocar un punto señala su fila en la lista.
- **Para ti**: avisos sacados de tus movimientos (cuánto puedes gastar al día, cómo vas frente al mes pasado, tu costumbre del mes, el pago que se sale de lo normal, lo que suman las suscripciones al año).
- **Clasificar en un momento**: lo que queda sin categoría se resuelve de uno en uno; la app propone según el tipo de movimiento (una transferencia grande a una persona suele ser el alquiler) y recuerda la respuesta.
- **Análisis**: tres dibujos con el mismo lenguaje que el de inicio (hilos finos y puntos). **Saldo**: con cuánto empiezas el mes, cuánto sube el día que cobras y con cuánto lo acabas, día a día (basta decirle una vez cuánto tienes en la cuenta). **Día a día**: un calendario donde cada pago es un punto de su color. **Entra y sale**: por cada mes, un anillo (lo que entró) y un punto (lo que salió) unidos por un hilo que mide lo que te quedó.
- **Categorías a tu medida**: grupos (Comida, Vehículo y transporte, Ropa y compras…) con subcategorías, color, icono y presupuesto mensual. Puedes crear, cambiar y borrar los que quieras.
- **Clasificación automática**: reconoce unos 850 comercios habituales en España e Italia. Cuando corriges uno, puedes marcar «usar siempre» y lo recuerda para los siguientes y para los que ya había.
- **Trade Republic**: importa la exportación oficial de transacciones (CSV). No duplica aunque importes el mismo periodo dos veces. Ver [docs/trade-republic.md](docs/trade-republic.md).
- **Apple Pay**: un atajo del iPhone apunta cada pago en tienda al momento. Ver [docs/apple-pay.md](docs/apple-pay.md).
- **Ahorro**: lo que tienes ahora y cómo ha ido mes a mes, media mensual, proyección a un año, meta con fecha estimada, «¿y si gastara 100 € menos?» y cargos fijos detectados.
- **Widget** para la pantalla de inicio con la app Scriptable: el dibujo de hilos y puntos del mes, en pequeño. Ver [docs/widget.md](docs/widget.md).

## Cómo está montado

| Pieza | Dónde | Qué es |
|---|---|---|
| App | `src/` | React + TypeScript + Tailwind. Guarda todo en el propio dispositivo (IndexedDB) y funciona sin conexión. Los gráficos son SVG propio (`src/charts/`). |
| Servidor | `worker/` | Un Cloudflare Worker con base de datos D1. Sincroniza dispositivos, recibe los pagos de Apple Pay y da el resumen al widget. |
| Común | `shared/` | Modelo de datos, diccionario de comercios y clasificador. Lo usan la app y el servidor. |

La app funciona sin servidor: los datos se quedan en ese dispositivo. El servidor hace falta para tres cosas: ver lo mismo en iPhone y PC, Apple Pay y el widget.

## Ponerla en marcha

Para usarla de verdad hay que desplegarla una vez en Cloudflare (plan gratuito): [docs/desplegar.md](docs/desplegar.md).

Para trastear en el ordenador hace falta [Node.js](https://nodejs.org) 22 o superior:

```
npm install
npm run dev          # la app, en http://localhost:5173
npm run dev:server   # el servidor, en http://localhost:8787 (en otra terminal)
```

## Comprobaciones

```
npm test             # 136 pruebas: importes, clasificador, cálculos, saldo, flujo del mes, avisos, importadores, almacenamiento
npm run typecheck
node worker/e2e.mjs  # servidor de punta a punta; necesita `npm run dev:server` sobre una base vacía
```

`npm run build:preview` genera `dist-preview/index.html`: la app entera en un solo archivo con datos de ejemplo, para enseñarla sin desplegar nada.

## Seguridad y privacidad

- Tus datos están en tu dispositivo y en tu propia cuenta de Cloudflare. No pasan por ningún tercero.
- El servidor se protege con una contraseña que creas la primera vez que lo abres. Se guarda cifrada (PBKDF2); no hay forma de recuperarla.
- El atajo y el widget usan claves separadas y limitadas: la del atajo solo puede apuntar pagos, la del widget solo puede leer el resumen. Se anulan desde Ajustes.
- La app nunca tiene tus credenciales de Trade Republic: solo lee el archivo que tú exportas.

Más detalle, lo que no hace y el estado de la conexión con el banco: [docs/seguridad.md](docs/seguridad.md).
