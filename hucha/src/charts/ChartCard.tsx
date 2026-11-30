import { ChartColumn, Table as TableIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { IconButton } from '../components/ui.tsx';

export interface TableData {
  headers: string[];
  rows: (string | number)[][];
}

/**
 * Un gráfico con su etiqueta y la frase que lo resume. Va abierto, sin caja, sobre la página.
 * Todo gráfico tiene su versión en tabla: los mismos datos, legibles sin color ni ratón.
 */
export function ChartCard({
  title, subtitle, table, children, className = '',
}: {
  title: string;
  subtitle?: ReactNode;
  table?: TableData;
  children: ReactNode;
  className?: string;
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section className={`flex min-w-0 flex-col gap-4 ${className}`}>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="label">{title}</h2>
          {subtitle && <p className="mt-1.5 text-[17px] leading-snug font-semibold text-balance">{subtitle}</p>}
        </div>
        {table && (
          <IconButton
            label={asTable ? 'Ver gráfico' : 'Ver como tabla'}
            aria-pressed={asTable}
            onClick={() => setAsTable((v) => !v)}
            className="-mt-2 -mr-2"
          >
            {asTable ? <ChartColumn size={17} strokeWidth={1.6} /> : <TableIcon size={17} strokeWidth={1.6} />}
          </IconButton>
        )}
      </header>
      {asTable && table ? <DataTable data={table} /> : children}
    </section>
  );
}

export function DataTable({ data }: { data: TableData }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr>
            {data.headers.map((h, i) => (
              <th
                key={h}
                scope="col"
                className={`label border-b border-line-strong py-2 font-normal ${i === 0 ? 'text-left' : 'pl-4 text-right'}`}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, i) => (
                <td
                  key={i}
                  className={`border-b border-line py-2 ${i === 0 ? 'text-left' : 'tnum pl-4 text-right whitespace-nowrap'}`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Caja flotante de datos. Se coloca dentro de un contenedor `relative`. */
export function Tip({
  x, y, width, children,
}: {
  /** posición del puntero dentro del contenedor */
  x: number;
  y: number;
  /** ancho del contenedor, para no salirse */
  width: number;
  children: ReactNode;
}) {
  const w = 190;
  const left = Math.max(0, Math.min(width - w, x + 14 > width - w ? x - w - 14 : x + 14));
  return (
    <div
      role="status"
      className="pointer-events-none absolute z-10 rounded-[12px] border border-line bg-surface px-3 py-2.5 text-[12.5px] shadow-float"
      style={{ left, top: Math.max(0, y), width: w }}
    >
      {children}
    </div>
  );
}

export function TipRow({
  swatch, label, value, line = false,
}: {
  swatch?: string;
  label: string;
  value: string;
  line?: boolean;
}) {
  return (
    <div className="flex items-center gap-2 py-px">
      {swatch && (
        <span
          aria-hidden="true"
          className={line ? 'h-0.5 w-3 shrink-0 rounded-full' : 'size-2 shrink-0 rounded-[2px]'}
          style={{ background: swatch }}
        />
      )}
      <span className="min-w-0 flex-1 truncate text-ink-2">{label}</span>
      <span className="tnum font-semibold text-ink">{value}</span>
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string; line?: boolean; dashed?: boolean }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-ink-2">
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-1.5">
          {it.line ? (
            <svg width="16" height="4" aria-hidden="true">
              <line
                x1="1" y1="2" x2="15" y2="2" stroke={it.color} strokeWidth="1.25" strokeLinecap="round"
                strokeDasharray={it.dashed ? '1 4' : undefined}
              />
            </svg>
          ) : (
            <span className="size-2.5 rounded-[3px]" style={{ background: it.color }} aria-hidden="true" />
          )}
          {it.label}
        </li>
      ))}
    </ul>
  );
}

/** Marcas redondas para un eje: 0, 500, 1.000… */
export function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0];
  const rough = max / count;
  const pow = Math.pow(10, Math.floor(Math.log10(rough)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= rough) ?? rough;
  const ticks: number[] = [];
  for (let v = 0; v <= max + step * 0.999; v += step) ticks.push(Math.round(v));
  return ticks;
}
