// La marca de Hucha: tres puntos en fila, de menor a mayor. Nada más.
// Aquí vive la geometría; la usan la app, los iconos y la pantalla de carga.

/** En un lienzo de 64 × 64, centrados. `tone` es el tono de la paleta de la app. */
export const MARK_DOTS = [
  { x: 13.5, y: 32, r: 4, tone: 2 },
  { x: 26.5, y: 32, r: 6.5, tone: 1 },
  { x: 45, y: 32, r: 9.5, tone: 3 },
];
/** Los tonos de la paleta, para donde no llegan las variables de la app (iconos, pantalla de carga). */
export const MARK_HEX = ['#b4bac3', '#338ced', '#f47230', '#00b894'];

/** El dibujo como SVG suelto, sobre fondo oscuro. `scale` deja margen para iconos que el sistema recorta. */
export function markSvg(opts: { radius?: number; scale?: number } = {}): string {
  const { radius = 15, scale = 1 } = opts;
  const o = (64 - 64 * scale) / 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` +
    `<rect width="64" height="64" rx="${radius}" fill="#14171c"/>` +
    `<g transform="translate(${o} ${o}) scale(${scale})">` +
    MARK_DOTS.map((d) => `<circle cx="${d.x}" cy="${d.y}" r="${d.r}" fill="${MARK_HEX[d.tone]}"/>`).join('') +
    `</g></svg>`
  );
}
