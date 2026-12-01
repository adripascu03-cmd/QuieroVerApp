import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Tx } from '../../shared/types.ts';
import { Meter } from '../charts/Bars.tsx';
import { FlowTree } from '../charts/FlowTree.tsx';
import { TriageSheet } from '../components/TriageSheet.tsx';
import { AddButton, Button, CatChip, Counter, EmptyState, MonthSwitcher, Swatch } from '../components/ui.tsx';
import { useApp } from '../lib/app.tsx';
import { useData } from '../lib/data.tsx';
import { monthOf, today } from '../lib/dates.ts';
import { loadDemo } from '../lib/demo.ts';
import { useMediaQuery } from '../lib/hooks.ts';
import { buildFlow, pathTo, type Flow, type FlowNode } from '../lib/flow.ts';
import { money, money0, moneySigned, monthName, pct } from '../lib/format.ts';
import { iconFor } from '../lib/icons.ts';
import { buildInsights, type Insight } from '../lib/insights.ts';
import { TxRow } from './Movimientos.tsx';

/** Alto del dibujo: en el móvil, lo que queda de pantalla bajo el balance; en grande, fijo. */
function useStageHeight(wide: boolean): number {
  const measure = () => (wide ? 540 : Math.max(400, Math.min(600, window.innerHeight - 330)));
  const [h, setH] = useState(measure);
  useEffect(() => {
    const on = () => setH(measure());
    on();
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wide]);
  return h;
}

export function Inicio() {
  const { txs, idx, ready } = useData();
  const { month, setMonth, showTxs, openTx, go } = useApp();
  const now = today();
  const flow = useMemo(() => buildFlow(txs, idx, month), [txs, idx, month]);
  const insights = useMemo(() => buildInsights(txs, idx, month, now), [txs, idx, month, now]);
  const [rawPath, setPath] = useState<string[]>(['root']);
  const [triage, setTriage] = useState(false);
  // el movimiento señalado al tocar su punto: se marca en el dibujo y en la lista
  const [picked, setPicked] = useState<string | null>(null);
  const wide = useMediaQuery('(min-width: 1024px)');
  const stageHeight = useStageHeight(wide);

  useEffect(() => {
    setPath(['root']);
    setPicked(null);
  }, [month]);
  // si un nodo abierto desaparece (lo acabas de reclasificar), el mapa vuelve hasta donde siga existiendo
  const path = useMemo(() => {
    const ok: string[] = [];
    for (const id of rawPath) {
      if (!flow.byId.has(id)) break;
      ok.push(id);
    }
    return ok.length ? ok : ['root'];
  }, [rawPath, flow]);
  const selected = flow.byId.get(path[path.length - 1]) ?? flow.root;

  const select = (id: string) => {
    const next = pathTo(flow, id);
    // tocar otra vez el nodo abierto lo cierra
    setPath(id === path[path.length - 1] && next.length > 1 ? next.slice(0, -1) : next);
    setPicked(null);
  };
  // tocar un punto lo busca en la lista; desde la vista general, antes abre su grupo. Tocarlo otra vez lo abre.
  const pick = (tx: Tx, nodeId: string) => {
    if (picked === tx.id && selected.level >= 2) {
      openTx(tx);
      return;
    }
    if (selected.level < 2) setPath(pathTo(flow, nodeId));
    setPicked(tx.id);
  };

  if (ready && txs.length === 0) {
    return (
      <div className="flex flex-col gap-5">
        <div className="-mx-2 self-start"><MonthSwitcher month={month} onChange={setMonth} /></div>
        <EmptyState
          title="Aún no hay movimientos"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="primary" onClick={() => openTx()}>Añadir el primero</Button>
              <Button onClick={() => go('ajustes')}>Importar de Trade Republic</Button>
              <Button variant="ghost" onClick={() => void loadDemo()}>Ver con datos de ejemplo</Button>
            </div>
          }
        >
          Apunta un gasto a mano, importa el extracto de tu banco o conecta Apple Pay para que se apunten solos.
        </EmptyState>
      </div>
    );
  }

  const empty = flow.root.children.length === 0;
  // «abierto» = hay un grupo (o algo más hondo) seleccionado; si no, se ve el mes entero
  const opened = selected.level >= 2;
  const spentRatio = flow.income > 0 ? flow.expense / flow.income : flow.expense > 0 ? 1 : 0;
  const latest = txs.filter((t) => monthOf(t.date) === month).slice(0, 4);

  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-12 lg:items-start lg:gap-8">
      <h1 className="sr-only">Inicio</h1>
      {/* ---- el balance: una sola cifra */}
      <div key={month} className="screen-enter flex flex-col gap-5 lg:col-span-5">
        <div className="flex items-center justify-between">
          <div className="-mx-2"><MonthSwitcher month={month} onChange={setMonth} /></div>
          <AddButton onClick={() => openTx()} className="lg:hidden" />
        </div>
        <section className="flex flex-col gap-3" aria-label={`Balance de ${monthName(month)}`}>
          <span className="label">Balance de {monthName(month)}</span>
          <p className="text-[58px] leading-[0.95] font-semibold tracking-[-0.035em] sm:text-[66px]" aria-label={moneySigned(flow.net)}>
            <Counter value={flow.net} format={moneySigned} />
          </p>
          <div className="mt-1 flex flex-col gap-2">
            <div className="h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
              <div
                className="grow-x h-full rounded-full"
                style={{ width: `${Math.min(100, spentRatio * 100)}%`, background: spentRatio > 1 ? 'var(--crit)' : 'var(--ink)' }}
              />
            </div>
            <p className="text-[14px] text-ink-2">
              {flow.income > 0
                ? <>Has gastado <strong className="font-semibold text-ink">{money0(flow.expense)}</strong> de <strong className="font-semibold text-ink">{money0(flow.income)}</strong> ingresados.</>
                : <>Has gastado <strong className="font-semibold text-ink">{money0(flow.expense)}</strong>. Todavía no hay ingresos este mes.</>}
            </p>
          </div>
        </section>

        <div className="hidden lg:flex lg:flex-col lg:gap-6">
          {!empty && opened && <Detail node={selected} flow={flow} onOpen={select} />}
          <Insights items={insights} onTriage={() => setTriage(true)} />
          <Latest txs={latest} />
        </div>
      </div>

      {/* ---- el dibujo del mes */}
      <section className="flex flex-col gap-3 lg:col-span-7" aria-label="El dinero del mes">
        <div className="map-stage relative -mx-4 lg:mx-0">
          {empty ? (
            <p className="grid place-items-center px-8 text-center text-[14px] text-ink-2" style={{ height: 200 }}>
              Sin movimientos en {monthName(month)}.
            </p>
          ) : (
            <FlowTree flow={flow} path={path} onSelect={select} onPickTx={pick} picked={picked} monthLabel={monthName(month)} height={stageHeight} />
          )}
          {!empty && opened && (
            <button
              type="button" onClick={() => { setPath(path.slice(0, -1)); setPicked(null); }}
              className="glass absolute top-2 left-4 inline-flex h-9 items-center gap-1 rounded-full border border-line pr-3.5 pl-2 text-[13px] font-medium lg:left-0"
            >
              <ChevronLeft size={16} aria-hidden="true" /> {path.length <= 3 ? 'Todo el mes' : (flow.byId.get(path[path.length - 2])?.name ?? 'Volver')}
            </button>
          )}
        </div>

        {!empty && !opened && (
          <>
            <p className="text-[12.5px] text-ink-2">Cada punto es un movimiento. Toca un grupo para abrirlo, o un punto para verlo.</p>
            <ul className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0" aria-label="Grupos de gasto">
              {(flow.byId.get('out')?.children ?? []).map((g) => (
                <li key={g.id} className="shrink-0">
                  <button
                    type="button" onClick={() => select(g.id)}
                    className="inline-flex h-9 items-center gap-2 rounded-full border border-line px-3 text-[13px] font-medium whitespace-nowrap transition-colors hover:border-ink-3"
                  >
                    <Swatch color={g.color} className="rounded-full" /> {g.name} <span className="tnum text-ink-2">{money0(g.amount)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {!empty && opened && (
          <>
            <p className="text-[12.5px] text-ink-2">
              {!wide && <><span className="font-semibold text-ink">{shareText(selected, flow)}</span> · </>}
              Toca un punto para encontrarlo en la lista.
            </p>
            {!wide && selected.budget ? <Meter value={selected.amount} limit={selected.budget} /> : null}
            <Moves key={selected.id} node={selected} picked={picked} onOpen={select} onShowAll={() => showTxs(selected.filter)} />
          </>
        )}
      </section>

      <div className="flex flex-col gap-6 lg:hidden">
        <Insights items={insights} onTriage={() => setTriage(true)} />
        <Latest txs={latest} />
      </div>

      {triage && <TriageSheet month={month} onClose={() => setTriage(false)} />}
    </div>
  );
}

/** «27 % de tus gastos»: qué parte supone un nodo dentro de lo que lo contiene. */
function shareText(node: FlowNode, flow: Flow): string {
  const parent = flow.byId.get(flow.parentOf.get(node.id) ?? '');
  const of = node.level === 2 ? (node.side === 'in' ? 'de tus ingresos' : 'de tus gastos') : parent ? `de ${parent.name}` : '';
  return `${pct(node.share)} ${of}`.trim();
}

/** La ficha del nodo abierto (pantallas grandes): cuánto es, qué parte supone y a dónde seguir. */
function Detail({ node, flow, onOpen }: { node: FlowNode; flow: Flow; onOpen: (id: string) => void }) {
  const biggest = node.children[0];
  return (
    <div key={node.id} className="sheet-enter card flex flex-col gap-3 p-4">
      <div className="flex items-center gap-3">
        <CatChip icon={node.icon} color={node.color < 0 ? 0 : node.color} size={38} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[16px] font-semibold">{node.name}</p>
          <p className="truncate text-[12.5px] text-ink-2">
            {node.kind === 'hub' ? `${node.count} movimientos` : `${shareText(node, flow)} · ${node.count} ${node.count === 1 ? 'movimiento' : 'movimientos'}`}
          </p>
        </div>
        <p className="tnum shrink-0 text-[19px] font-semibold">{money(node.amount)}</p>
      </div>
      {node.budget ? <Meter value={node.amount} limit={node.budget} /> : null}
      {biggest && (
        <Button size="sm" className="self-start" onClick={() => onOpen(biggest.id)}>
          Lo que más: {biggest.name} <ChevronRight size={14} aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}

/**
 * Los movimientos del nodo abierto, del mayor al menor. Es la misma gente que los puntos del dibujo:
 * tocar un punto señala aquí su fila, y al entrar en una parte (un comercio) la lista se queda con lo suyo.
 */
function Moves({ node, picked, onOpen, onShowAll }: { node: FlowNode; picked: string | null; onOpen: (id: string) => void; onShowAll: () => void }) {
  const { idx } = useData();
  const { openTx } = useApp();
  const [all, setAll] = useState(false);
  const sorted = useMemo(() => {
    const value = (t: Tx) => (node.side === 'in' ? t.amount : -t.amount);
    return node.txs.map((t) => ({ t, v: value(t) })).sort((a, b) => b.v - a.v);
  }, [node]);
  const FIRST = 8;
  const pickedAt = picked ? sorted.findIndex((x) => x.t.id === picked) : -1;
  const open = all || pickedAt >= FIRST;
  const shown = open ? sorted : sorted.slice(0, FIRST);
  const max = Math.max(1, sorted[0]?.v ?? 1);

  useEffect(() => {
    if (!picked) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const id = requestAnimationFrame(() => {
      document.getElementById(`mv-${picked}`)?.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
    });
    return () => cancelAnimationFrame(id);
  }, [picked, open]);

  if (sorted.length === 0) return null;
  const parts = node.children.filter((c) => c.amount > 0);
  return (
    <section aria-label={`Movimientos de ${node.name}, de mayor a menor`} className="mt-2 flex flex-col gap-3">
      <header className="flex items-center gap-3">
        <h2 className="label min-w-0 truncate">{node.name} · de mayor a menor</h2>
        <span className="h-px flex-1 bg-line" aria-hidden="true" />
        <span className="label tnum shrink-0">{sorted.length}</span>
      </header>
      {parts.length > 1 && (
        <ul className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 lg:mx-0 lg:flex-wrap lg:px-0" aria-label={`Partes de ${node.name}`}>
          {parts.map((c) => (
            <li key={c.id} className="shrink-0">
              <button
                type="button" onClick={() => onOpen(c.id)}
                className="inline-flex h-9 items-center gap-2 rounded-full border border-line px-3 text-[13px] font-medium whitespace-nowrap transition-colors hover:border-ink-3"
              >
                {c.name} <span className="tnum text-ink-2">{money0(c.amount)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <ul className="divide-y divide-line">
        {shown.map(({ t, v }) => (
          <TxRow key={t.id} id={`mv-${t.id}`} t={t} idx={idx} onOpen={() => openTx(t)} showDate bar={v / max} active={t.id === picked} />
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {!open && sorted.length > FIRST ? (
          <button type="button" onClick={() => setAll(true)} className="text-[13px] font-semibold underline underline-offset-2">
            Ver los {sorted.length - FIRST} que faltan
          </button>
        ) : <span />}
        {Object.keys(node.filter).length > 0 && (
          <button type="button" onClick={onShowAll} className="text-[13px] font-medium text-ink-2 underline underline-offset-2 hover:text-ink">
            Abrir en Movimientos
          </button>
        )}
      </div>
    </section>
  );
}

const TONE: Record<Insight['tone'], string> = {
  good: 'bg-good-wash text-good-ink',
  warn: 'bg-warn-wash text-warn-ink',
  info: 'bg-well text-ink',
};

function Insights({ items, onTriage }: { items: Insight[]; onTriage: () => void }) {
  const { showTxs, go } = useApp();
  if (items.length === 0) return null;
  const run = (i: Insight) => {
    if (i.action?.triage) onTriage();
    else if (i.action?.filter) showTxs(i.action.filter);
    else if (i.action?.route) go(i.action.route);
  };
  return (
    <section aria-label="Para ti" className="flex flex-col gap-3">
      <h2 className="label">Para ti</h2>
      <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:grid-cols-2 lg:overflow-visible lg:px-0">
        {items.map((i) => {
          const Icon = iconFor(i.icon);
          return (
            <button
              key={i.id} type="button" onClick={() => run(i)} disabled={!i.action}
              className="card flex w-[78%] shrink-0 snap-start flex-col gap-2.5 p-4 text-left transition-transform enabled:hover:-translate-y-0.5 enabled:active:scale-[0.99] sm:w-[46%] lg:w-auto"
            >
              <span className={`grid size-9 place-items-center rounded-full ${TONE[i.tone]}`}><Icon size={18} aria-hidden="true" /></span>
              <span className="text-[16px] leading-snug font-semibold">{i.title}</span>
              <span className="text-[13.5px] leading-snug text-ink-2">{i.body}</span>
              {i.action && (
                <span className="mt-auto inline-flex items-center gap-0.5 pt-1 text-[13px] font-semibold">
                  {i.action.label} <ChevronRight size={14} aria-hidden="true" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function Latest({ txs }: { txs: ReturnType<typeof useData>['txs'] }) {
  const { idx } = useData();
  const { openTx, go } = useApp();
  if (txs.length === 0) return null;
  return (
    <section aria-label="Últimos movimientos" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 className="label">Lo último</h2>
        <button type="button" onClick={() => go('movimientos')} className="text-[13px] font-semibold underline underline-offset-2">Ver todo</button>
      </div>
      <ul className="divide-y divide-line">
        {txs.map((t) => <TxRow key={t.id} t={t} idx={idx} onOpen={() => openTx(t)} />)}
      </ul>
    </section>
  );
}
