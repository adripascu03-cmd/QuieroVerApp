import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { addMonths, currentMonth } from '../lib/dates.ts';
import { monthLabel } from '../lib/format.ts';
import { iconFor, onSeriesVar, seriesVar } from '../lib/icons.ts';

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'soft' | 'ghost' | 'danger';
  size?: 'md' | 'sm';
};

export function Button({ variant = 'soft', size = 'md', className = '', ...rest }: BtnProps) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-ctl font-medium transition-[background,opacity,transform] active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none select-none';
  const sizes = size === 'md' ? 'h-11 px-4 text-[15px]' : 'h-9 px-3 text-[13px]';
  const variants = {
    primary: 'bg-inverse text-on-inverse hover:opacity-90',
    soft: 'bg-well text-ink hover:bg-line',
    ghost: 'text-ink-2 hover:bg-well hover:text-ink',
    danger: 'bg-crit-wash text-crit-ink hover:opacity-85',
  }[variant];
  return <button type="button" className={`${base} ${sizes} ${variants} ${className}`} {...rest} />;
}

export function IconButton({
  label, className = '', children, ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-grid size-10 shrink-0 place-items-center rounded-full text-ink-2 transition-colors hover:bg-well hover:text-ink disabled:opacity-30 ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

/** Añadir un movimiento a mano: un anillo con un más, junto al título de la pantalla. */
export function AddButton({ onClick, className = '' }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button" onClick={onClick} aria-label="Añadir movimiento" title="Añadir movimiento"
      className={`inline-grid size-9 shrink-0 place-items-center rounded-full border-[1.5px] border-ink transition-[background,color,transform] hover:bg-inverse hover:text-on-inverse active:scale-95 ${className}`}
    >
      <Plus size={18} strokeWidth={1.8} aria-hidden="true" />
    </button>
  );
}

/** Una cifra que sube (o baja) hasta su valor en vez de aparecer de golpe. */
export function Counter({ value, format }: { value: number; format: (v: number) => string }) {
  const [shown, setShown] = useState(0);
  const last = useRef(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      last.current = value;
      setShown(value);
      return;
    }
    const from = last.current;
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / 650);
      const eased = 1 - Math.pow(1 - p, 3);
      const current = Math.round(from + (value - from) * eased);
      last.current = current;
      setShown(current);
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span aria-hidden="true">{format(shown)}</span>;
}

/** Icono de categoría sobre su color. */
export function CatChip({ icon, color, size = 36 }: { icon: string; color: number; size?: number }) {
  const Icon = iconFor(icon);
  return (
    <span
      aria-hidden="true"
      className="inline-grid shrink-0 place-items-center rounded-full"
      style={{ width: size, height: size, background: seriesVar(color), color: onSeriesVar(color) }}
    >
      <Icon size={Math.round(size * 0.5)} strokeWidth={2} />
    </span>
  );
}

export function Swatch({ color, className = '' }: { color: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block size-2.5 shrink-0 rounded-[3px] ${className}`}
      style={{ background: seriesVar(color) }}
    />
  );
}

export function MonthSwitcher({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const isNow = month >= currentMonth();
  return (
    <div className="flex items-center gap-1">
      <IconButton label="Mes anterior" onClick={() => onChange(addMonths(month, -1))}>
        <ChevronLeft size={20} />
      </IconButton>
      <button
        type="button"
        onClick={() => onChange(currentMonth())}
        title="Volver al mes actual"
        className="min-w-[9.5rem] rounded-ctl px-2 py-1.5 text-center text-[15px] font-semibold hover:bg-well"
      >
        {monthLabel(month)}
      </button>
      <IconButton label="Mes siguiente" disabled={isNow} onClick={() => onChange(addMonths(month, 1))}>
        <ChevronRight size={20} />
      </IconButton>
    </div>
  );
}

export function Segmented<T extends string>({
  value, onChange, options, label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex gap-6 border-b border-line">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`relative -mb-px h-10 border-b-[1.5px] text-[14.5px] transition-colors ${
            value === o.value ? 'border-ink font-semibold text-ink' : 'border-transparent font-medium text-ink-2 hover:text-ink'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Field({
  label, hint, children,
}: {
  label: string;
  hint?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="label">
        {label}
      </label>
      {children(id)}
      {hint && <p className="text-[13px] text-ink-2">{hint}</p>}
    </div>
  );
}

export const inputClass =
  'h-11 w-full min-w-0 rounded-ctl border border-line bg-surface px-3 text-ink placeholder:text-ink-3 focus:border-ink focus:outline-none';

/** Hoja modal: sube desde abajo en el móvil, centrada en pantallas grandes. */
export function Sheet({
  title, onClose, children, footer, wide = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  // Se pinta directamente en <body>: una pantalla que está entrando con animación convierte
  // «fixed» en relativo a ella, y la hoja saldría descolocada.
  return createPortal(
    <div className="fixed inset-0 z-[5000] flex items-end justify-center md:items-center md:p-6">
      <div className="fade-enter absolute inset-0 bg-[rgba(10,12,15,0.5)]" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`sheet-enter relative flex max-h-[min(92dvh,100%)] w-full flex-col rounded-t-[24px] bg-surface shadow-float outline-none md:rounded-[24px] ${
          wide ? 'md:max-w-2xl' : 'md:max-w-md'
        }`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="flex items-center justify-between gap-3 pl-5 pr-3 pt-4 pb-2">
          <h2 id={titleId} className="font-display text-[20px] font-semibold tracking-[-0.01em]">
            {title}
          </h2>
          <IconButton label="Cerrar" onClick={onClose}>
            <X size={20} />
          </IconButton>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-2">{children}</div>
        {footer && <div className="flex gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Card({
  title, subtitle, action, children, className = '',
}: {
  title?: string;
  subtitle?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card flex min-w-0 flex-col gap-4 p-5 ${className}`}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="label">{title}</h2>}
            {subtitle && <p className="mt-1.5 text-[14px] leading-snug text-ink-2">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-line-strong px-6 py-10 text-center">
      <p className="font-display text-[19px] font-semibold">{title}</p>
      {children && <p className="max-w-sm text-[14px] text-ink-2">{children}</p>}
      {action}
    </div>
  );
}
