import { describe, expect, it } from 'vitest';
import { fillWidget, shortcutUrl, widgetProgram } from './setup.ts';

describe('preparar el atajo y el widget', () => {
  it('la dirección del atajo lleva la clave dentro', () => {
    expect(shortcutUrl('https://hucha.ejemplo.workers.dev', 'hk_pago_abc123')).toBe('https://hucha.ejemplo.workers.dev/api/ingest?key=hk_pago_abc123');
  });
  it('el programa del widget sale con la dirección y la clave ya puestas', () => {
    const code = widgetProgram('https://hucha.ejemplo.workers.dev', 'hk_ver_xyz789');
    expect(code).toContain('const DIRECCION = "https://hucha.ejemplo.workers.dev/api/summary";');
    expect(code).toContain('const CLAVE = "hk_ver_xyz789";');
    expect(code).not.toMatch(/TU-CUENTA|PEGA_AQUI/);
    expect(code).toContain('Script.complete();'); // entero, no un trozo
  });
  it('si el programa cambia y ya no tiene esas dos líneas, avisa en vez de copiar algo roto', () => {
    expect(() => fillWidget('const OTRA = 1;', 'https://x', 'hk_ver_1')).toThrow();
  });
});
