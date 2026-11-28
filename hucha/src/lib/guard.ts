// Tiene que ser lo primero que se carga. En una ventana privada o en una vista incrustada, algunos
// navegadores lanzan un error con solo leer `window.indexedDB`, antes de que nadie pueda atraparlo.
// Aquí se comprueba y, si pasa, se deja como «no disponible» para que la app use su plan B en memoria.
try {
  void window.indexedDB;
} catch {
  try {
    Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true });
  } catch {
    /* ni siquiera se puede redefinir: no hay nada más que hacer aquí */
  }
}
export {};
