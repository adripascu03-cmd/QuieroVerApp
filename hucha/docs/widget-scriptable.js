// Widget de Hucha para Scriptable. Rellena estas dos líneas:
const DIRECCION = "https://hucha.TU-CUENTA.workers.dev/api/summary";
const CLAVE = "hk_ver_PEGA_AQUI_TU_CLAVE";
// Opcional: la dirección de tu app, para abrirla al tocar el widget.
const ABRIR = DIRECCION.replace("/api/summary", "/");

const tinta = Color.dynamic(new Color("#14171c"), new Color("#eef0f3"));
const tinta2 = Color.dynamic(new Color("#57606c"), new Color("#a3aab5"));
const fondo = Color.dynamic(new Color("#ffffff"), new Color("#181b20"));
const pista = Color.dynamic(new Color("#eef0f3"), new Color("#2a2f37"));
const oscuro = Device.isUsingDarkAppearance();

const euros = (centimos, decimales) =>
  (centimos / 100).toLocaleString("es-ES", {
    minimumFractionDigits: decimales, maximumFractionDigits: decimales,
  }) + " €";
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

async function cargar() {
  const peticion = new Request(DIRECCION);
  peticion.headers = { Authorization: "Bearer " + CLAVE };
  peticion.timeoutInterval = 15;
  return await peticion.loadJSON();
}

// Barra de reparto: un bloque por grupo, con separación entre bloques.
function barra(grupos, ancho, alto) {
  const dibujo = new DrawContext();
  dibujo.size = new Size(ancho, alto);
  dibujo.opaque = false;
  dibujo.respectScreenScale = true;
  const total = grupos.reduce((suma, g) => suma + g.amount, 0);
  const hueco = 2;
  const util = ancho - hueco * (grupos.length - 1);
  let x = 0;
  for (const g of grupos) {
    const w = Math.max(2, (util * g.amount) / total);
    const forma = new Path();
    forma.addRoundedRect(new Rect(x, 0, w, alto), 3, 3);
    dibujo.addPath(forma);
    dibujo.setFillColor(new Color(oscuro ? g.colorDark : g.color));
    dibujo.fillPath();
    x += w + hueco;
  }
  return dibujo.getImage();
}

function etiqueta(pila, texto) {
  const t = pila.addText(texto.toUpperCase());
  t.font = Font.mediumMonospacedSystemFont(9);
  t.textColor = tinta2;
  return t;
}

async function construir() {
  const widget = new ListWidget();
  widget.backgroundColor = fondo;
  widget.setPadding(14, 14, 14, 14);
  widget.url = ABRIR;
  widget.refreshAfterDate = new Date(Date.now() + 20 * 60 * 1000);

  let datos;
  try {
    datos = await cargar();
  } catch (error) {
    datos = null;
  }
  if (!datos || !datos.ok) {
    const aviso = widget.addText(datos && datos.error ? datos.error : "Sin conexión con Hucha");
    aviso.font = Font.systemFont(12);
    aviso.textColor = tinta2;
    return widget;
  }

  const mediano = config.widgetFamily === "medium" || config.widgetFamily === "large";
  const mes = MESES[Number(datos.month.slice(5)) - 1];

  etiqueta(widget, "Gastado en " + mes);
  widget.addSpacer(4);
  const total = widget.addText(euros(datos.spent, 0));
  total.font = Font.semiboldSystemFont(mediano ? 32 : 28);
  total.textColor = tinta;
  total.minimumScaleFactor = 0.6;
  total.lineLimit = 1;

  widget.addSpacer(3);
  let nota = "Hoy " + euros(datos.today, 2);
  if (datos.deltaVsPrevious !== null && Math.abs(datos.deltaVsPrevious) >= 500) {
    nota += datos.deltaVsPrevious > 0
      ? " · " + euros(datos.deltaVsPrevious, 0) + " más que el mes pasado"
      : " · " + euros(-datos.deltaVsPrevious, 0) + " menos que el mes pasado";
  }
  const linea = widget.addText(mediano ? nota : "Hoy " + euros(datos.today, 2));
  linea.font = Font.systemFont(12);
  linea.textColor = tinta2;
  linea.lineLimit = 1;
  linea.minimumScaleFactor = 0.8;

  widget.addSpacer();

  const grupos = datos.groups.slice(0, 6);
  if (grupos.length > 0) {
    const imagen = widget.addImage(barra(grupos, mediano ? 300 : 130, 8));
    imagen.imageSize = new Size(mediano ? 300 : 130, 8);
    widget.addSpacer(8);
    if (mediano) {
      const fila = widget.addStack();
      fila.layoutHorizontally();
      fila.spacing = 12;
      for (const g of grupos.slice(0, 3)) {
        const celda = fila.addStack();
        celda.layoutHorizontally();
        celda.centerAlignContent();
        celda.spacing = 4;
        const punto = celda.addStack();
        punto.size = new Size(7, 7);
        punto.cornerRadius = 2;
        punto.backgroundColor = new Color(oscuro ? g.colorDark : g.color);
        const texto = celda.addText(g.name + " " + euros(g.amount, 0));
        texto.font = Font.systemFont(11);
        texto.textColor = tinta2;
        texto.lineLimit = 1;
      }
    } else {
      const primero = grupos[0];
      const texto = widget.addText(primero.name + " " + Math.round(primero.share * 100) + " %");
      texto.font = Font.systemFont(11);
      texto.textColor = tinta2;
      texto.lineLimit = 1;
    }
  } else {
    const vacio = widget.addStack();
    vacio.size = new Size(mediano ? 300 : 130, 8);
    vacio.cornerRadius = 3;
    vacio.backgroundColor = pista;
  }
  return widget;
}

const widget = await construir();
if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  await widget.presentMedium();
}
Script.complete();
