// Widget de Hucha para Scriptable. Rellena estas dos líneas:
const DIRECCION = "https://hucha.TU-CUENTA.workers.dev/api/summary";
const CLAVE = "hk_ver_PEGA_AQUI_TU_CLAVE";
// Opcional: la dirección de tu app, para abrirla al tocar el widget.
const ABRIR = DIRECCION.replace("/api/summary", "/");

const tinta = Color.dynamic(new Color("#14171c"), new Color("#eef0f3"));
const tinta2 = Color.dynamic(new Color("#57606c"), new Color("#a3aab5"));
const fondo = Color.dynamic(new Color("#f2f3f5"), new Color("#0e1013"));
const oscuro = Device.isUsingDarkAppearance();
const TINTA = oscuro ? "#eef0f3" : "#14171c";

// 187345 → «1.873 €» (con el punto de los miles también en cifras de cuatro dígitos)
const euros = (centimos, decimales) => {
  const [entero, resto] = Math.abs(centimos / 100).toFixed(decimales).split(".");
  const miles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return (centimos < 0 ? "−" : "") + miles + (resto ? "," + resto : "") + " €";
};
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

async function cargar() {
  const peticion = new Request(DIRECCION);
  peticion.headers = { Authorization: "Bearer " + CLAVE };
  peticion.timeoutInterval = 15;
  return await peticion.loadJSON();
}

// Reparte `total` hilos según lo que pesa cada grupo: al menos uno por grupo.
function repartir(pesos, total) {
  const suma = pesos.reduce((a, b) => a + b, 0) || 1;
  const hilos = pesos.map((p) => Math.max(1, Math.round((p / suma) * total)));
  let sobra = hilos.reduce((a, b) => a + b, 0) - total;
  while (sobra > 0) {
    const mayor = hilos.indexOf(Math.max(...hilos));
    if (hilos[mayor] <= 1) break;
    hilos[mayor]--;
    sobra--;
  }
  return hilos;
}

// El mayor en el centro y los demás alternando a los lados.
function alCentro(lista) {
  const orden = [];
  lista.forEach((cosa, i) => (i % 2 === 0 ? orden.push(cosa) : orden.unshift(cosa)));
  return orden;
}

// El dibujo del mes en pequeño: arriba la barra de lo que entra, los hilos se juntan y se abren
// hacia un punto por grupo (más grande cuanto más se ha ido ahí), y debajo, sus pagos como motas.
function hilos(datos, ancho, alto) {
  const dibujo = new DrawContext();
  dibujo.size = new Size(ancho, alto);
  dibujo.opaque = false;
  dibujo.respectScreenScale = true;

  const grupos = alCentro(datos.groups.slice(0, 6).map((g) => ({
    nombre: g.name, peso: g.amount, pagos: g.count || 0, color: oscuro ? g.colorDark : g.color, hueco: false,
  })));
  // lo que queda sin gastar es un anillo a la derecha, como el Ahorro de la app
  if (datos.income > datos.spent) grupos.push({ nombre: "Ahorro", peso: datos.income - datos.spent, pagos: 0, color: TINTA, hueco: true });
  if (grupos.length === 0) return dibujo.getImage();

  const total = Math.max(10, Math.min(34, Math.round(ancho / 5)));
  const cuantos = repartir(grupos.map((g) => g.peso), total);
  const todos = cuantos.reduce((a, b) => a + b, 0);
  const maximo = Math.max(...grupos.map((g) => g.peso));
  const hueco = ancho / grupos.length;
  const rMax = Math.min(10, hueco * 0.34);
  const conMotas = alto > 96;
  const yBarra = 3;
  const yCintura = alto * (conMotas ? 0.27 : 0.36);
  const yPuntos = alto * (conMotas ? 0.6 : 0.78);
  const centro = ancho / 2;
  const anchoBarra = Math.min(ancho * 0.62, todos * 3);
  const paso = 1.15;

  let n = 0;
  grupos.forEach((g, i) => {
    const x = hueco * (i + 0.5);
    const r = 2.6 + (rMax - 2.6) * Math.sqrt(g.peso / maximo);
    for (let k = 0; k < cuantos[i]; k++, n++) {
      const arriba = centro - anchoBarra / 2 + (anchoBarra * (n + 0.5)) / todos;
      const medio = centro + (n - (todos - 1) / 2) * paso;
      const abajo = x + (k - (cuantos[i] - 1) / 2) * Math.min(1.4, (r * 1.4) / cuantos[i]);
      const hilo = new Path();
      hilo.move(new Point(arriba, yBarra + 1));
      hilo.addCurve(new Point(medio, yCintura - 5), new Point(arriba, yCintura * 0.55), new Point(medio, yCintura * 0.5));
      hilo.addLine(new Point(medio, yCintura + 5));
      const mitad = (yCintura + 5 + yPuntos - r) / 2;
      hilo.addCurve(new Point(abajo, yPuntos - r), new Point(medio, mitad), new Point(abajo, mitad));
      dibujo.addPath(hilo);
      dibujo.setStrokeColor(new Color(g.color, 0.55));
      dibujo.setLineWidth(0.6);
      dibujo.strokePath();
    }
    if (g.hueco) {
      dibujo.setStrokeColor(new Color(g.color));
      dibujo.setLineWidth(1.4);
      dibujo.strokeEllipse(new Rect(x - r, yPuntos - r, r * 2, r * 2));
    } else {
      dibujo.setFillColor(new Color(g.color));
      dibujo.fillEllipse(new Rect(x - r, yPuntos - r, r * 2, r * 2));
    }
    // sus pagos: una mota por cada uno, en racimo bajo el punto
    if (conMotas && g.pagos > 0) {
      const motas = Math.min(g.pagos, 12);
      const porFila = Math.max(2, Math.min(4, Math.floor((hueco - 4) / 6)));
      for (let m = 0; m < motas; m++) {
        const fila = Math.floor(m / porFila);
        const enFila = Math.min(porFila, motas - fila * porFila);
        const mx = x + ((m % porFila) - (enFila - 1) / 2) * 6;
        const my = yPuntos + r + 9 + fila * 6;
        if (my > alto - 2) break;
        dibujo.setFillColor(new Color(g.color, 0.8));
        dibujo.fillEllipse(new Rect(mx - 1.8, my - 1.8, 3.6, 3.6));
      }
    }
  });

  const barra = new Path();
  barra.move(new Point(centro - anchoBarra / 2 - 2, yBarra));
  barra.addLine(new Point(centro + anchoBarra / 2 + 2, yBarra));
  dibujo.addPath(barra);
  dibujo.setStrokeColor(new Color(TINTA));
  dibujo.setLineWidth(2);
  dibujo.strokePath();
  return dibujo.getImage();
}

function etiqueta(pila, texto) {
  const t = pila.addText(texto.toUpperCase());
  t.font = Font.mediumMonospacedSystemFont(9);
  t.textColor = tinta2;
  t.lineLimit = 1;
  return t;
}

function linea(pila, texto, fuerte) {
  const t = pila.addText(texto);
  t.font = fuerte ? Font.semiboldSystemFont(12) : Font.systemFont(12);
  t.textColor = fuerte ? tinta : tinta2;
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.75;
  return t;
}

async function construir() {
  const widget = new ListWidget();
  widget.backgroundColor = fondo;
  widget.setPadding(14, 14, 12, 14);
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
  const hayGasto = datos.groups.length > 0;

  if (!mediano) {
    // pequeño: la cifra arriba y el dibujo debajo
    etiqueta(widget, "Gastado en " + mes);
    widget.addSpacer(2);
    const total = widget.addText(euros(datos.spent, 0));
    total.font = Font.semiboldSystemFont(26);
    total.textColor = tinta;
    total.minimumScaleFactor = 0.6;
    total.lineLimit = 1;
    widget.addSpacer();
    if (hayGasto) {
      const imagen = widget.addImage(hilos(datos, 128, 70));
      imagen.imageSize = new Size(128, 70);
    } else {
      linea(widget, "Aún sin gastos este mes");
    }
    return widget;
  }

  // mediano: a la izquierda las cifras, a la derecha el dibujo con sus motas
  const fila = widget.addStack();
  fila.layoutHorizontally();
  const cifras = fila.addStack();
  cifras.layoutVertically();
  cifras.size = new Size(138, 128);
  etiqueta(cifras, "Gastado en " + mes);
  cifras.addSpacer(2);
  const total = cifras.addText(euros(datos.spent, 0));
  total.font = Font.semiboldSystemFont(28);
  total.textColor = tinta;
  total.minimumScaleFactor = 0.6;
  total.lineLimit = 1;
  cifras.addSpacer(3);
  linea(cifras, "Hoy " + euros(datos.today, 2));
  cifras.addSpacer();
  if (datos.balance) {
    etiqueta(cifras, "En la cuenta");
    cifras.addSpacer(1);
    linea(cifras, euros(datos.balance.now, 0), true);
  } else if (hayGasto) {
    const primero = datos.groups[0];
    etiqueta(cifras, "Lo que más");
    cifras.addSpacer(1);
    linea(cifras, primero.name + " " + euros(primero.amount, 0), true);
  }
  fila.addSpacer();
  if (hayGasto) {
    const imagen = fila.addImage(hilos(datos, 150, 126));
    imagen.imageSize = new Size(150, 126);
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
