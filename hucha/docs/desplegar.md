# Desplegar Hucha

Se hace una vez. Al terminar tendrás una dirección tuya (`https://hucha.<tu-cuenta>.workers.dev`) con la app y el servidor. Todo cabe en el plan gratuito de Cloudflare.

> Estos pasos están comprobados en local con las herramientas de Cloudflare, pero el despliegue en una cuenta real no se ha hecho todavía. Los nombres de los botones pueden variar un poco.

## 1. Desde el panel de Cloudflare (sin instalar nada)

1. Crea una cuenta gratuita en <https://dash.cloudflare.com/sign-up>.
2. Ve a **Workers & Pages** → **Create application** → **GitHub**. Autoriza a Cloudflare a ver el repositorio `QuieroVerApp`.
3. Elige el repositorio y rellena:

   | Campo | Valor |
   |---|---|
   | Project name | `hucha` (tiene que ser exactamente este) |
   | Git branch | la rama donde esté este código |
   | Root directory | `hucha` |
   | Build command | `npm run build` |
   | Deploy command | `npx wrangler deploy` |

   Ojo con **Git branch** y **Root directory**: vienen rellenos con `main` y `/`, y con esos valores la compilación falla con «Could not read package.json», porque busca la app en la raíz del repositorio.

4. **Save and Deploy**. Tarda uno o dos minutos. La base de datos se crea sola.
5. Abre la dirección que te da.

A partir de ahí, cada cambio que llegue a esa rama se publica solo.

Todo esto se puede hacer desde el navegador del móvil.

**Si ya lo creaste con los valores por defecto**: en el Worker, **Settings → Build**. En **Branch control** cambia la rama de producción, y en la configuración de build pon `hucha` en **Root directory**. «Retry build» repite la compilación anterior, así que no sirve: la siguiente subida a la rama lanza una nueva.

**Si el despliegue falla por la base de datos** (un error que mencione D1 o permisos): en el panel, **Storage & Databases** → **D1** → **Create**, llámala `hucha`, copia su identificador y añádelo en `wrangler.jsonc`:

```jsonc
"d1_databases": [{ "binding": "DB", "database_name": "hucha", "database_id": "PEGA-AQUÍ-EL-ID" }]
```

## 2. Alternativa: desde tu ordenador

Con [Node.js](https://nodejs.org) 22 o superior instalado, dentro de la carpeta `hucha`:

```
npm install
npx wrangler login
npm run deploy
```

## 3. Estrenarla

1. Abre la dirección en el ordenador → **Ajustes** → **Conectar tus dispositivos** → crea tu contraseña (mínimo 10 caracteres). Hazlo nada más desplegar: la primera persona que abre el servidor es quien pone la contraseña.
2. En el iPhone, abre la misma dirección **en Safari** → botón Compartir → **Añadir a pantalla de inicio**. Abre la app desde el icono nuevo → Ajustes → escribe la contraseña.
3. Desde ese momento los dos ven lo mismo. Sin cobertura la app sigue funcionando y sube los cambios al volver.

Importante en el iPhone: instálala desde Safari y entra siempre por el icono. Safari y la app instalada guardan los datos por separado.

Si empiezas por el iPhone, el orden es el mismo al revés: instala la app, crea la contraseña dentro de la app instalada (no en Safari) y luego escríbela en el ordenador.

## Límites del plan gratuito

100.000 peticiones al día y 5 GB de base de datos. Un uso personal no se acerca ni de lejos.
