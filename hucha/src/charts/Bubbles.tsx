import { forceCollide, forceSimulation, forceX, forceY, type Simulation, type SimulationNodeDatum } from 'd3-force';
import { ChevronLeft } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { money, money0, pct } from '../lib/format.ts';
import { useWidth } from '../lib/hooks.ts';
import { iconFor, onSeriesVar, seriesVar } from '../lib/icons.ts';

export interface BubbleItem {
  id: string;
  name: string;
  icon: string;
  color: number;
  amount: number;
  share: number;
  children?: BubbleItem[];
}

interface Node extends SimulationNodeDatum {
  id: string;
  /** radio dibujado ahora mismo */
  r: number;
  /** radio al que tiende (cambia al cambiar de mes) */
  target: number;
  /** desfase propio, para que cada burbuja flote a su aire */
  phase: number;
}

const HEIGHT = 300;
const GAP = 3;

/** Radio de cada burbuja: el área es proporcional al importe y entre todas llenan algo más de la mitad del lienzo. */
function radii(items: BubbleItem[], width: number, height: number): Map<string, number> {
  const total = items.reduce((a, i) => a + Math.max(0, i.amount), 0);
  const out = new Map<string, number>();
  if (total <= 0 || width <= 0) return out;
  const cap = Math.min(width, height) * 0.4;
  const k = Math.sqrt((0.5 * width * height) / (Math.PI * total));
  for (const i of items) out.set(i.id, Math.max(17, Math.min(cap, k * Math.sqrt(Math.max(0, i.amount)))));
  return out;
}

/**
 * Categorías como burbujas que flotan: el tamaño es el gasto. Se pueden arrastrar,
 * y al tocar un grupo se abre en sus subcategorías.
 */
export function Bubbles({
  items, focus, onFocus,
}: {
  items: BubbleItem[];
  /** grupo abierto en subcategorías, o null */
  focus: string | null;
  onFocus: (id: string | null) => void;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const nodesRef = useRef<Map<string, Node>>(new Map());
  const simRef = useRef<Simulation<Node, undefined> | null>(null);
  const els = useRef<Map<string, SVGGElement>>(new Map());
  const dragged = useRef(false);

  const focused = focus ? items.find((i) => i.id === focus) : undefined;
  // un grupo solo se «abre» si tiene subcategorías con gasto; si no, se queda la vista general
  const { shown, level } = useMemo(() => {
    const kids = focused?.children?.filter((c) => c.amount > 0) ?? [];
    if (focused && kids.length > 0) {
      return { shown: kids.map((k) => ({ ...k, color: focused.color })), level: focused.id };
    }
    return { shown: items.filter((i) => i.amount > 0), level: 'root' };
  }, [items, focused]);
  const sizes = useMemo(() => radii(shown, width, HEIGHT), [shown, width]);
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);

  useEffect(() => {
    if (width <= 0) return;
    const cx = width / 2;
    const cy = HEIGHT / 2;
    const prev = nodesRef.current;
    const next = new Map<string, Node>();
    shown.forEach((item, i) => {
      const target = sizes.get(item.id) ?? 20;
      const old = prev.get(item.id);
      // las nuevas nacen cerca del centro, pequeñas, y crecen
      const angle = (i / Math.max(1, shown.length)) * Math.PI * 2;
      next.set(item.id, old
        ? { ...old, target }
        : { id: item.id, r: reduced ? target : 4, target, phase: i * 1.7, x: cx + Math.cos(angle) * 40, y: cy + Math.sin(angle) * 30 });
    });
    nodesRef.current = next;
    const nodes = [...next.values()];

    const paint = () => {
      for (const n of nodes) {
        const g = els.current.get(n.id);
        if (!g) continue;
        // sin salirse del lienzo
        n.x = Math.max(n.r, Math.min(width - n.r, n.x ?? cx));
        n.y = Math.max(n.r, Math.min(HEIGHT - n.r, n.y ?? cy));
        g.setAttribute('transform', `translate(${n.x.toFixed(1)},${n.y.toFixed(1)}) scale(${(n.r / n.target).toFixed(3)})`);
      }
    };

    simRef.current?.stop();
    const collide = forceCollide<Node>((d) => d.r + GAP).strength(0.9).iterations(2);
    const sim = forceSimulation(nodes)
      .velocityDecay(0.3)
      .force('x', forceX<Node>(cx).strength(0.035))
      .force('y', forceY<Node>(cy).strength(0.06))
      .force('collide', collide);
    simRef.current = sim;

    if (reduced) {
      sim.stop();
      for (const n of nodes) n.r = n.target;
      collide.radius((d) => d.r + GAP);
      for (let i = 0; i < 260; i++) sim.tick();
      paint();
      return;
    }

    let t = 0;
    sim.alphaDecay(0).alpha(0.22).on('tick', () => {
      t += 1;
      let growing = false;
      for (const n of nodes) {
        if (Math.abs(n.target - n.r) > 0.2) {
          n.r += (n.target - n.r) * 0.12;
          growing = true;
        } else {
          n.r = n.target;
        }
        // deriva suave: cada burbuja sube y baja un poco a su ritmo
        n.vx = (n.vx ?? 0) + Math.cos(t * 0.012 + n.phase) * 0.012;
        n.vy = (n.vy ?? 0) + Math.sin(t * 0.016 + n.phase * 1.3) * 0.016;
      }
      if (growing) collide.radius((d) => d.r + GAP);
      // al principio se recolocan rápido; después solo flotan
      if (sim.alpha() > 0.035) sim.alpha(sim.alpha() * 0.985);
      paint();
    });
    return () => {
      sim.stop();
    };
  }, [shown, sizes, width, reduced]);

  // arrastrar una burbuja con el dedo o el ratón
  const startDrag = (e: React.PointerEvent<SVGGElement>, id: string) => {
    const node = nodesRef.current.get(id);
    const svg = svgRef.current;
    if (!node || !svg) return;
    const rect = svg.getBoundingClientRect();
    const start = { x: e.clientX, y: e.clientY };
    dragged.current = false;
    const move = (ev: PointerEvent) => {
      if (!dragged.current && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return;
      dragged.current = true;
      node.fx = ev.clientX - rect.left;
      node.fy = ev.clientY - rect.top;
      simRef.current?.alpha(0.25);
    };
    const up = () => {
      node.fx = null;
      node.fy = null;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const activate = (item: BubbleItem) => {
    if (dragged.current) return;
    if (level === 'root') onFocus(item.id);
  };

  const told = shown.find((i) => i.id === hover);
  const total = shown.reduce((a, i) => a + i.amount, 0);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-9 items-center justify-between gap-3">
        {level !== 'root' && focused ? (
          <button
            type="button" onClick={() => onFocus(null)}
            className="inline-flex h-9 items-center gap-1 rounded-full bg-well pr-3.5 pl-2 text-[13.5px] font-medium hover:bg-line"
          >
            <ChevronLeft size={16} aria-hidden="true" /> Todos los grupos
          </button>
        ) : (
          <span className="text-[12.5px] text-ink-2">Toca un grupo para abrirlo. Puedes arrastrarlos.</span>
        )}
        <p className="tnum min-w-0 truncate text-right text-[13px] text-ink-2" aria-live="polite">
          {told
            ? <><span className="font-semibold text-ink">{told.name}</span> · {money(told.amount)} · {pct(total > 0 ? told.amount / total : 0)}</>
            : level !== 'root' && focused
              ? <><span className="font-semibold text-ink">{focused.name}</span> · {money(focused.amount)}</>
              : null}
        </p>
      </div>
      <div ref={ref} className="relative overflow-hidden rounded-ctl bg-well" style={{ height: HEIGHT }}>
        {width > 0 && (
          <svg ref={svgRef} width={width} height={HEIGHT} className="block touch-pan-y select-none" role="group" aria-label="Gasto por categorías, en burbujas">
            {shown.map((item) => {
              const r = sizes.get(item.id) ?? 20;
              const Icon = iconFor(item.icon);
              const big = r >= 44;
              const mid = r >= 27;
              const chars = Math.max(4, Math.floor((r * 2 - 14) / 6.6));
              const name = item.name.length > chars ? `${item.name.slice(0, chars - 1)}…` : item.name;
              return (
                <g
                  key={`${level}:${item.id}`}
                  ref={(el) => { if (el) els.current.set(item.id, el); else els.current.delete(item.id); }}
                  role="button" tabIndex={0}
                  aria-label={`${item.name}: ${money(item.amount)}, ${pct(total > 0 ? item.amount / total : 0)}`}
                  onPointerDown={(e) => startDrag(e, item.id)}
                  onClick={() => activate(item)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dragged.current = false; activate(item); } }}
                  onPointerEnter={() => setHover(item.id)} onPointerLeave={() => setHover(null)}
                  onFocus={() => setHover(item.id)} onBlur={() => setHover(null)}
                  className="bubble cursor-grab outline-none active:cursor-grabbing"
                  style={{ color: onSeriesVar(item.color) }}
                >
                  <circle r={r} fill={seriesVar(item.color)} className="bubble-fill" />
                  <circle r={r + 3} fill="none" stroke="var(--ink)" strokeWidth="2" className="bubble-ring" />
                  {big ? (
                    <>
                      <Icon x={-9} y={-r * 0.46 - 9} width={18} height={18} strokeWidth={2} aria-hidden="true" />
                      <text textAnchor="middle" y={4} fontSize="12.5" fontWeight="600" fill="currentColor">{name}</text>
                      <text textAnchor="middle" y={21} fontSize="12" fill="currentColor" opacity="0.9" className="tnum">{money0(item.amount)}</text>
                    </>
                  ) : mid ? (
                    <>
                      <Icon x={-8} y={-15} width={16} height={16} strokeWidth={2} aria-hidden="true" />
                      <text textAnchor="middle" y={13} fontSize="10.5" fontWeight="600" fill="currentColor" className="tnum">{money0(item.amount)}</text>
                    </>
                  ) : (
                    <Icon x={-7} y={-7} width={14} height={14} strokeWidth={2.2} aria-hidden="true" />
                  )}
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
}
