// Widget de Hucha para Scriptable. Rellena estas dos líneas:
const DIRECCION = "https://hucha.TU-CUENTA.workers.dev/api/summary";
const CLAVE = "hk_ver_PEGA_AQUI_TU_CLAVE";

// No hace falta tocar nada más. El dibujo se descarga de tu propia Hucha cada vez que el widget
// se refresca: cuando la app mejora, el widget mejora solo, sin volver a pegar nada aquí.
const origen = DIRECCION.replace("/api/summary", "/widget.js");
const disco = FileManager.local();
const copia = disco.joinPath(disco.documentsDirectory(), "hucha-widget.js");
let programa = null;
try {
  const peticion = new Request(origen);
  peticion.timeoutInterval = 10;
  const recibido = await peticion.loadString();
  // solo vale si es de verdad el dibujo (y no, por ejemplo, una página de error)
  if (recibido.includes("HUCHA-WIDGET")) {
    programa = recibido;
    disco.writeString(copia, recibido);
  }
} catch (error) {
  // sin conexión: se usa la última copia guardada
}
if (!programa && disco.fileExists(copia)) programa = disco.readString(copia);

if (programa) {
  await new Function("DIRECCION", "CLAVE", "return (async () => {" + programa + "\n})();")(DIRECCION, CLAVE);
} else {
  const aviso = new ListWidget();
  aviso.addText("Sin conexión con Hucha");
  if (config.runsInWidget) Script.setWidget(aviso);
  else await aviso.presentSmall();
  Script.complete();
}
