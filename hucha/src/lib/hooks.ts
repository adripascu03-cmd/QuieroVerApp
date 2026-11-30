import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

/** Ancho real del contenedor, para dibujar los gráficos a su tamaño y no escalados. */
export function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) setWidth(Math.round(e.contentRect.width));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

const ROUTES = ['inicio', 'movimientos', 'analisis', 'ahorro', 'categorias', 'ajustes'] as const;
export type Route = (typeof ROUTES)[number];

function readRoute(): Route {
  const h = window.location.hash.replace('#', '');
  return (ROUTES as readonly string[]).includes(h) ? (h as Route) : 'inicio';
}

export function useRoute(): [Route, (r: Route) => void] {
  const [route, setRoute] = useState<Route>(readRoute);
  useEffect(() => {
    const onHash = () => setRoute(readRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const go = useCallback((r: Route) => {
    if (readRoute() !== r) window.location.hash = r;
    setRoute(r);
    window.scrollTo({ top: 0 });
  }, []);
  return [route, go];
}

export function useMediaQuery(query: string): boolean {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}
