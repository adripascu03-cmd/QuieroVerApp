// Lo que hace falta para montar el atajo de Apple Pay y el widget, ya relleno con tu dirección y tu clave.
import widgetSource from '../../docs/widget-scriptable.js?raw';

/** La dirección que se pega en el atajo: lleva la clave dentro, así no hay que escribir cabeceras. */
export const shortcutUrl = (base: string, key: string) => `${base}/api/ingest?key=${encodeURIComponent(key)}`;

/** El programa del widget con la dirección y la clave ya puestas en sus dos primeras líneas. */
export function fillWidget(source: string, base: string, key: string): string {
  const withUrl = source.replace(/const DIRECCION = "[^"]*";/, `const DIRECCION = ${JSON.stringify(`${base}/api/summary`)};`);
  const out = withUrl.replace(/const CLAVE = "[^"]*";/, `const CLAVE = ${JSON.stringify(key)};`);
  if (withUrl === source || out === withUrl) throw new Error('El programa del widget no tiene dónde poner la dirección y la clave.');
  return out.replace('Rellena estas dos líneas:', 'La dirección y la clave ya están puestas:');
}

export const widgetProgram = (base: string, key: string) => fillWidget(widgetSource, base, key);
