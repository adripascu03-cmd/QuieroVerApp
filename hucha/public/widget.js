// HUCHA-WIDGET · el dibujo del widget. Lo descarga y ejecuta el pequeño programa que pegaste en Scriptable,
// que le pasa DIRECCION y CLAVE. Al vivir aquí, en tu propia Hucha, se actualiza solo con cada versión.

const ABRIR = DIRECCION.replace("/api/summary", "/");
const oscuro = Device.isUsingDarkAppearance();
const TINTA = oscuro ? "#eef0f3" : "#14171c";
const tinta = new Color(TINTA);
const tinta2 = new Color(oscuro ? "#a3aab5" : "#57606c");
const raya = new Color(oscuro ? "#2a2f37" : "#dfe2e7");
const fondo = new Color(oscuro ? "#0e1013" : "#f2f3f5");

// Tamaño del widget en puntos según el alto de la pantalla. Si no conozco la pantalla, tiro por lo bajo:
// un widget con aire de sobra se ve bien; uno que no cabe, no.
const TALLAS = [[932, 170, 364], [926, 170, 364], [896, 169, 360], [852, 158, 338], [844, 158, 338], [812, 155, 329], [780, 155, 329], [736, 157, 348], [667, 148, 321], [568, 141, 292]];
const pantalla = Device.screenSize();
const altoPantalla = Math.max(pantalla.width, pantalla.height);
const talla = TALLAS.find((t) => altoPantalla >= t[0]) || TALLAS[TALLAS.length - 1];
const MARGEN = 16;
// Dos dibujos a elegir. "fila": las bolitas ensartadas en un hilo, de mayor a menor (el de serie).
// "abanico": los hilos que se abren hacia cada grupo. Se elige en cada widget: al editarlo en la pantalla
// de inicio, en el campo «Parameter» se escribe «hilos» (o «abanico») para el segundo.
const pedido = String((typeof args !== "undefined" && args.widgetParameter) || "").toLowerCase();
const ESTILO = /hilo|abanico/.test(pedido) ? "abanico" : "fila";
const ALTO = talla[1] - MARGEN * 2 - 2;       // alto útil, igual en el pequeño y en el mediano
const ANCHO_MEDIANO = talla[2] - MARGEN * 2 - 2;

// 187345 → «1.873 €»
const euros = (centimos, decimales) => {
  const [entero, resto] = Math.abs(centimos / 100).toFixed(decimales).split(".");
  const miles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return (centimos < 0 ? "−" : "") + miles + (resto ? "," + resto : "") + " €";
};
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const colorDe = (g) => (oscuro ? g.colorDark : g.color);

async function cargar() {
  const peticion = new Request(DIRECCION);
  peticion.headers = { Authorization: "Bearer " + CLAVE };
  peticion.timeoutInterval = 15;
  return await peticion.loadJSON();
}

function lienzo(ancho, alto) {
  const dibujo = new DrawContext();
  dibujo.size = new Size(ancho, alto);
  dibujo.opaque = false;
  dibujo.respectScreenScale = true;
  return dibujo;
}

// El mayor en el centro y los demás alternando a los lados: el abanico queda simétrico.
function alCentro(lista) {
  const orden = [];
  lista.forEach((cosa, i) => (i % 2 === 0 ? orden.push(cosa) : orden.unshift(cosa)));
  return orden;
}

// El mes en una línea: un hilo con una bolita por grupo de gasto, de mayor a menor, y al final del hilo
// un anillo con lo que queda sin gastar. Es el mismo lenguaje que el icono de la app.
function fila(datos, ancho, alto) {
  const dibujo = lienzo(ancho, alto);
  const grupos = datos.groups.slice(0, 6);
  if (grupos.length === 0) return dibujo.getImage();
  const queda = datos.income - datos.spent;
  const maximo = Math.max(grupos[0].amount, queda > 0 ? queda : 0);
  const rMax = Math.min(alto / 2 - 1, 13);
  const radio = (peso) => Math.max(2.4, rMax * Math.sqrt(peso / maximo));
  const y = alto / 2;
  const rAnillo = queda > 0 ? radio(queda) : 0;
  // si no caben todas, se aprietan un poco; nunca se salen
  const anchos = grupos.map((g) => radio(g.amount) * 2);
  const libre = ancho - (queda > 0 ? rAnillo * 2 + 10 : 0);
  const suma = anchos.reduce((a, b) => a + b, 0);
  const hueco = Math.max(2, Math.min(6, (libre - suma) / Math.max(1, grupos.length - 1)));
  const escala = Math.min(1, (libre - hueco * (grupos.length - 1)) / suma);

  const hilo = new Path();
  hilo.move(new Point(0, y));
  hilo.addLine(new Point(ancho - (queda > 0 ? rAnillo * 2 : 0), y));
  dibujo.addPath(hilo);
  dibujo.setStrokeColor(new Color(TINTA, 0.28));
  dibujo.setLineWidth(1);
  dibujo.strokePath();

  let x = 0;
  grupos.forEach((g, i) => {
    const r = (anchos[i] / 2) * escala;
    dibujo.setFillColor(new Color(colorDe(g)));
    dibujo.fillEllipse(new Rect(x, y - r, r * 2, r * 2));
    x += r * 2 + hueco;
  });
  if (queda > 0) {
    dibujo.setStrokeColor(tinta);
    dibujo.setLineWidth(1.3);
    dibujo.strokeEllipse(new Rect(ancho - rAnillo * 2 + 0.7, y - rAnillo + 0.7, rAnillo * 2 - 1.4, rAnillo * 2 - 1.4));
  }
  return dibujo.getImage();
}

// La otra forma de dibujarlo: una barra arriba (lo que entra) y unos pocos hilos finos que se abren
// hacia un punto por grupo, con el mayor en el centro.
function abanico(datos, ancho, alto) {
  const dibujo = lienzo(ancho, alto);
  const grupos = alCentro(datos.groups.slice(0, 5).map((g) => ({ peso: g.amount, color: colorDe(g), anillo: false })));
  if (grupos.length === 0) return dibujo.getImage();

  const n = grupos.length;
  const maximo = Math.max(...grupos.map((g) => g.peso));
  const rMax = Math.min(alto * 0.17, (ancho / n) * 0.3, 8);
  const rMin = Math.min(2.2, rMax);
  const centro = ancho / 2;
  const yPuntos = alto - rMax - 1;
  const yCintura = alto * 0.34;
  const barra = Math.max(16, Math.min(34, ancho * 0.24));
  const paso = n > 1 ? (ancho - 2 * rMax - 2) / (n - 1) : 0;
  // de uno a tres hilos por grupo, según lo que pese
  const hilos = grupos.map((g) => (g.anillo ? 1 : Math.max(1, Math.min(3, Math.round((g.peso / maximo) * 3)))));
  const total = hilos.reduce((a, b) => a + b, 0);

  let j = 0;
  grupos.forEach((g, i) => {
    const x = n > 1 ? rMax + 1 + i * paso : centro;
    const r = rMin + (rMax - rMin) * Math.sqrt(g.peso / maximo);
    const fin = yPuntos - r - 0.5;
    for (let k = 0; k < hilos[i]; k++, j++) {
      const arriba = centro - barra / 2 + (barra * (j + 0.5)) / total;
      const medio = centro + (j - (total - 1) / 2) * 1.3;
      const abajo = x + (k - (hilos[i] - 1) / 2) * 1.5;
      const hilo = new Path();
      hilo.move(new Point(arriba, 2.5));
      hilo.addCurve(new Point(medio, yCintura), new Point(arriba, yCintura * 0.62), new Point(medio, yCintura * 0.5));
      hilo.addCurve(new Point(abajo, fin), new Point(medio, yCintura + (fin - yCintura) * 0.58), new Point(abajo, yCintura + (fin - yCintura) * 0.42));
      dibujo.addPath(hilo);
      dibujo.setStrokeColor(new Color(g.color, g.anillo ? 0.4 : 0.85));
      dibujo.setLineWidth(0.75);
      dibujo.strokePath();
    }
    const caja = new Rect(x - r, yPuntos - r, r * 2, r * 2);
    if (g.anillo) {
      dibujo.setStrokeColor(tinta);
      dibujo.setLineWidth(1.2);
      dibujo.strokeEllipse(caja);
    } else {
      dibujo.setFillColor(new Color(g.color));
      dibujo.fillEllipse(caja);
    }
  });

  dibujo.setFillColor(tinta);
  const tapa = new Path();
  tapa.addRoundedRect(new Rect(centro - barra / 2 - 1.5, 1, barra + 3, 1.8), 0.9, 0.9);
  dibujo.addPath(tapa);
  dibujo.fillPath();
  return dibujo.getImage();
}

// El punto que acompaña a cada grupo en la lista: mismo color y tamaño relativo que en el dibujo.
function punto(color, peso, maximo) {
  const lado = 14;
  const dibujo = lienzo(lado, lado);
  const r = 2.4 + 3.6 * Math.sqrt(peso / maximo);
  dibujo.setFillColor(new Color(color));
  dibujo.fillEllipse(new Rect(lado / 2 - r, lado / 2 - r, r * 2, r * 2));
  return dibujo.getImage();
}

function texto(pila, contenido, fuente, color) {
  const t = pila.addText(contenido);
  t.font = fuente;
  t.textColor = color;
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.7;
  return t;
}
const etiqueta = (pila, contenido) => texto(pila, contenido.toUpperCase(), Font.mediumMonospacedSystemFont(9), tinta2);

// La columna de la cifra y el dibujo: es el widget pequeño entero, y la mitad izquierda del mediano.
function cifra(pila, datos, ancho, conHoy) {
  const mes = MESES[Number(datos.month.slice(5)) - 1];
  pila.layoutVertically();
  pila.size = new Size(ancho, ALTO);
  etiqueta(pila, "Gastado en " + mes);
  pila.addSpacer(2);
  texto(pila, euros(datos.spent, 0), Font.semiboldSystemFont(ALTO < 120 ? 24 : 27), tinta);
  if (conHoy) {
    pila.addSpacer(2);
    texto(pila, "Hoy " + euros(datos.today, 2), Font.systemFont(11), tinta2);
  }
  pila.addSpacer();
  if (datos.groups.length > 0) {
    const alto = Math.round(ALTO * (ESTILO === "fila" ? 0.25 : 0.4));
    const imagen = pila.addImage(ESTILO === "fila" ? fila(datos, ancho, alto) : abanico(datos, ancho, alto));
    imagen.imageSize = new Size(ancho, alto);
    if (ESTILO === "fila") pila.addSpacer(3);
  } else {
    texto(pila, "Aún sin gastos este mes", Font.systemFont(11), tinta2);
  }
}

// La mitad derecha del mediano: los tres grupos que más pesan y, debajo, lo que hay en la cuenta.
function desglose(pila, datos, ancho) {
  pila.layoutVertically();
  pila.size = new Size(ancho, ALTO);
  const grupos = datos.groups.slice(0, 3);
  const maximo = Math.max(1, ...grupos.map((g) => g.amount));
  pila.addSpacer(1);
  grupos.forEach((g, i) => {
    if (i > 0) pila.addSpacer(7);
    const fila = pila.addStack();
    fila.layoutHorizontally();
    fila.centerAlignContent();
    const marca = fila.addImage(punto(colorDe(g), g.amount, maximo));
    marca.imageSize = new Size(14, 14);
    fila.addSpacer(6);
    // el importe nunca se corta: si no cabe todo, se acorta el nombre
    const importe = euros(g.amount, 0);
    const caben = Math.max(6, Math.floor((ancho - 20 - importe.length * 7.2 - 8) / 6.4));
    const nombre = g.name.length > caben ? g.name.slice(0, caben - 1).trimEnd() + "…" : g.name;
    texto(fila, nombre, Font.systemFont(12), tinta);
    fila.addSpacer();
    const cifraFila = texto(fila, importe, Font.semiboldSystemFont(12), tinta);
    cifraFila.minimumScaleFactor = 1;
  });
  pila.addSpacer();
  const linea = pila.addStack();
  linea.size = new Size(ancho, 1);
  linea.backgroundColor = raya;
  pila.addSpacer(6);
  const pie = pila.addStack();
  pie.layoutHorizontally();
  pie.centerAlignContent();
  if (datos.balance) {
    etiqueta(pie, "En la cuenta");
    pie.addSpacer();
    texto(pie, euros(datos.balance.now, 0), Font.semiboldSystemFont(12), tinta);
  } else {
    etiqueta(pie, "Ingresado");
    pie.addSpacer();
    texto(pie, euros(datos.income, 0), Font.semiboldSystemFont(12), tinta);
  }
}

async function construir() {
  const widget = new ListWidget();
  widget.backgroundColor = fondo;
  widget.setPadding(MARGEN, MARGEN, MARGEN, MARGEN);
  widget.url = ABRIR;
  widget.refreshAfterDate = new Date(Date.now() + 20 * 60 * 1000);

  let datos;
  try {
    datos = await cargar();
  } catch (error) {
    datos = null;
  }
  if (!datos || !datos.ok) {
    texto(widget, datos && datos.error ? datos.error : "Sin conexión con Hucha", Font.systemFont(12), tinta2);
    return widget;
  }

  const mediano = config.widgetFamily === "medium" || config.widgetFamily === "large" || !config.runsInWidget;
  if (!mediano) {
    cifra(widget.addStack(), datos, ALTO, true);
    return widget;
  }
  const fila = widget.addStack();
  fila.layoutHorizontally();
  const hueco = 20;
  cifra(fila.addStack(), datos, ALTO, true);
  fila.addSpacer(hueco);
  desglose(fila.addStack(), datos, ANCHO_MEDIANO - ALTO - hueco);
  return widget;
}

const widget = await construir();
if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  await widget.presentMedium();
}
Script.complete();
