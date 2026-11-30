import { Pencil, Plus, Trash2, WandSparkles } from 'lucide-react';
import { useState } from 'react';
import { BUILTIN_RULES } from '../../shared/defaults.ts';
import { parseAmount } from '../../shared/text.ts';
import type { Category, Kind } from '../../shared/types.ts';
import { CategorySelect } from '../components/CategoryPicker.tsx';
import { Button, Card, CatChip, Field, IconButton, Segmented, Sheet, inputClass } from '../components/ui.tsx';
import { useApp } from '../lib/app.tsx';
import { useData } from '../lib/data.tsx';
import { money0, plainAmount } from '../lib/format.ts';
import { CATEGORY_ICONS, COLOR_NAMES, seriesVar } from '../lib/icons.ts';
import { deleteCategory, deleteRule, recategorize, saveCategory, saveRule } from '../lib/store.ts';

const BUILTIN_COUNT = Object.values(BUILTIN_RULES).reduce((a, l) => a + l.length, 0);

type Draft = Partial<Category> & { kind: Kind; parentId: string | null };

export function Categorias() {
  const { idx, rules } = useData();
  const { toast } = useApp();
  const [kind, setKind] = useState<Kind>('expense');
  const [editing, setEditing] = useState<Draft | null>(null);
  const [pattern, setPattern] = useState('');
  const [ruleCat, setRuleCat] = useState<string | null>(null);

  const groups = idx.groups.filter((g) => g.kind === kind);

  const addRule = async () => {
    if (!pattern.trim() || !ruleCat) return;
    await saveRule({ pattern, categoryId: ruleCat });
    const n = await recategorize();
    setPattern('');
    toast(n > 0 ? `Regla guardada. ${n} movimientos reclasificados.` : 'Regla guardada.');
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-[30px] leading-tight font-semibold tracking-[-0.02em]">Categorías</h1>
        <Button variant="primary" size="sm" onClick={() => setEditing({ kind, parentId: null, color: 1, icon: 'Receipt' })}>
          <Plus size={16} aria-hidden="true" /> Nuevo grupo
        </Button>
      </div>

      <div className="flex flex-col items-start gap-2">
        <Segmented
          label="Tipo de categoría" value={kind} onChange={setKind}
          options={[
            { value: 'expense', label: 'Gastos' },
            { value: 'income', label: 'Ingresos' },
            { value: 'neutral', label: 'No cuentan' },
          ]}
        />
        {kind === 'neutral' && (
          <p className="max-w-prose text-[13.5px] text-ink-2">
            Lo que pongas aquí no suma como gasto ni como ingreso: dinero que mandas a invertir o que mueves entre tus propias cuentas.
          </p>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {groups.map((g) => {
          const kids = idx.childrenOf.get(g.id) ?? [];
          return (
            <section key={g.id} className="card flex flex-col gap-1 p-4">
              <header className="flex items-center gap-3 pb-1">
                <CatChip icon={g.icon} color={g.color} size={40} />
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-[16px] font-semibold">{g.name}</h2>
                  <p className="text-[12.5px] text-ink-2">
                    {g.budget ? `Presupuesto ${money0(g.budget)} al mes` : 'Sin presupuesto'}
                  </p>
                </div>
                <IconButton label={`Editar ${g.name}`} onClick={() => setEditing(g)}>
                  <Pencil size={17} />
                </IconButton>
              </header>
              <ul className="flex flex-col">
                {kids.map((c) => {
                  const Icon = CATEGORY_ICONS[c.icon] ?? CATEGORY_ICONS.Receipt;
                  return (
                    <li key={c.id}>
                      <button type="button" onClick={() => setEditing(c)} className="flex w-full items-center gap-2.5 rounded-ctl px-2 py-2 text-left text-[14.5px] hover:bg-well">
                        <Icon size={16} className="shrink-0 text-ink-2" aria-hidden="true" />
                        <span className="min-w-0 flex-1 truncate">{c.name}</span>
                        {c.budget ? <span className="tnum text-[12.5px] text-ink-2">{money0(c.budget)}</span> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
              <button
                type="button"
                onClick={() => setEditing({ kind: g.kind, parentId: g.id, color: g.color, icon: g.icon })}
                className="mt-auto flex items-center gap-2 rounded-ctl px-2 py-2 text-left text-[13.5px] font-medium text-ink-2 hover:bg-well hover:text-ink"
              >
                <Plus size={15} aria-hidden="true" /> Añadir subcategoría
              </button>
            </section>
          );
        })}
      </div>

      <Card
        title="Reglas de clasificación"
        subtitle={`La app ya reconoce ${BUILTIN_COUNT} comercios habituales. Añade aquí los tuyos: si el nombre del movimiento contiene el texto, va a esa categoría. Tus reglas mandan sobre las de serie.`}
      >
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => { e.preventDefault(); void addRule(); }}
        >
          <input
            id="rule-pattern" value={pattern} onChange={(e) => setPattern(e.target.value)}
            placeholder="Texto del comercio, p. ej. «tot bo»" aria-label="Texto del comercio" className={`${inputClass} sm:flex-1`}
          />
          <CategorySelect id="rule-category" value={ruleCat} onChange={setRuleCat} className="sm:w-56" />
          <Button variant="primary" disabled={!pattern.trim() || !ruleCat} onClick={addRule}>Añadir</Button>
        </form>

        {rules.length > 0 && (
          <ul className="flex flex-col divide-y divide-line">
            {rules
              .slice()
              .sort((a, b) => a.pattern.localeCompare(b.pattern))
              .map((r) => (
                <li key={r.id} className="flex items-center gap-2 py-1.5">
                  <span className="min-w-0 flex-1 truncate font-mono text-[13.5px]">«{r.pattern}»</span>
                  <CategorySelect
                    value={r.categoryId} className="h-9 w-40 text-[13.5px] sm:w-56"
                    onChange={async (id) => { if (id) { await saveRule({ ...r, categoryId: id }); await recategorize(); } }}
                  />
                  <IconButton label={`Borrar la regla ${r.pattern}`} onClick={() => deleteRule(r.id)}>
                    <Trash2 size={16} />
                  </IconButton>
                </li>
              ))}
          </ul>
        )}

        <div>
          <Button
            size="sm"
            onClick={async () => {
              const n = await recategorize();
              toast(n > 0 ? `${n} movimientos reclasificados.` : 'Todo estaba ya en su sitio.');
            }}
          >
            <WandSparkles size={15} aria-hidden="true" /> Volver a clasificar todo
          </Button>
          <p className="mt-2 text-[12.5px] text-ink-2">No toca los movimientos a los que pusiste categoría a mano.</p>
        </div>
      </Card>

      {editing && <CategorySheet draft={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function CategorySheet({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const { idx } = useData();
  const { toast } = useApp();
  const isGroup = !draft.parentId;
  const isNew = !draft.id;
  const [name, setName] = useState(draft.name ?? '');
  const [color, setColor] = useState(draft.color ?? 1);
  const [icon, setIcon] = useState(draft.icon ?? 'Receipt');
  const [budget, setBudget] = useState(draft.budget ? plainAmount(draft.budget) : '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const parent = draft.parentId ? idx.byId.get(draft.parentId) : undefined;
  const sameColor = isGroup && color !== 0
    ? idx.groups.find((g) => g.kind === draft.kind && g.color === color && g.id !== draft.id)
    : undefined;

  const save = async () => {
    if (!name.trim()) return;
    const cents = budget.trim() ? parseAmount(budget) : null;
    await saveCategory({
      id: draft.id, name, kind: draft.kind, parentId: draft.parentId,
      color: isGroup ? color : (parent?.color ?? 0), icon,
      budget: cents && cents > 0 ? cents : null,
    });
    onClose();
  };

  const remove = async () => {
    if (!draft.id) return;
    await deleteCategory(draft.id);
    toast(isGroup ? 'Grupo borrado. Sus movimientos quedan sin clasificar.' : `Subcategoría borrada. Sus movimientos pasan a ${parent?.name ?? 'su grupo'}.`);
    onClose();
  };

  return (
    <Sheet
      title={isNew ? (isGroup ? 'Nuevo grupo' : `Nueva subcategoría de ${parent?.name}`) : `Editar ${draft.name}`}
      onClose={onClose}
      footer={
        confirmDelete ? (
          <>
            <Button className="flex-1" onClick={() => setConfirmDelete(false)}>Cancelar</Button>
            <Button variant="danger" className="flex-1" onClick={remove}>Sí, borrar</Button>
          </>
        ) : (
          <>
            {!isNew && (
              <Button variant="danger" onClick={() => setConfirmDelete(true)} aria-label="Borrar">
                <Trash2 size={18} />
              </Button>
            )}
            <Button variant="primary" className="flex-1" disabled={!name.trim()} onClick={save}>Guardar</Button>
          </>
        )
      }
    >
      <div className="flex flex-col gap-5">
        <Field label="Nombre">
          {(id) => <input id={id} value={name} onChange={(e) => setName(e.target.value)} autoFocus={isNew} placeholder={isGroup ? 'Mascotas, estudios…' : 'Veterinario, pienso…'} className={inputClass} />}
        </Field>

        {isGroup && draft.kind === 'expense' && (
          <div className="flex flex-col gap-2">
            <span className="label">Color en los gráficos</span>
            <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label="Color">
              {[1, 2, 3, 4, 5, 6, 7, 8, 0].map((c) => (
                <button
                  key={c} type="button" role="radio" aria-checked={color === c} aria-label={COLOR_NAMES[c]} title={COLOR_NAMES[c]}
                  onClick={() => setColor(c)}
                  className="size-9 rounded-full transition-transform hover:scale-110"
                  style={{
                    background: seriesVar(c),
                    boxShadow: color === c ? '0 0 0 3px var(--surface), 0 0 0 5px var(--ink)' : undefined,
                  }}
                />
              ))}
            </div>
            {sameColor && (
              <p className="text-[12.5px] text-ink-2">
                {COLOR_NAMES[color]} ya lo usa «{sameColor.name}». Puedes repetirlo, pero en los gráficos se distinguirán peor.
              </p>
            )}
          </div>
        )}

        <div className="flex flex-col gap-2">
          <span className="label">Icono</span>
          <div className="grid max-h-44 grid-cols-8 gap-1 overflow-y-auto rounded-ctl bg-well p-2" role="radiogroup" aria-label="Icono">
            {Object.entries(CATEGORY_ICONS).map(([key, Icon]) => (
              <button
                key={key} type="button" role="radio" aria-checked={icon === key} aria-label={key}
                onClick={() => setIcon(key)}
                className={`grid aspect-square place-items-center rounded-[9px] ${icon === key ? 'bg-inverse text-on-inverse' : 'text-ink-2 hover:bg-surface hover:text-ink'}`}
              >
                <Icon size={18} />
              </button>
            ))}
          </div>
        </div>

        {draft.kind === 'expense' && (
          <Field label="Presupuesto al mes (€)" hint="Opcional. Verás cuánto llevas frente a este tope en el mapa, en Análisis y en Ahorro.">
            {(id) => <input id={id} inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="Sin tope" className={inputClass} />}
          </Field>
        )}

        {confirmDelete && (
          <p role="alert" className="rounded-ctl bg-crit-wash px-3 py-2.5 text-[13.5px] text-crit-ink">
            {isGroup
              ? 'Se borrará el grupo con sus subcategorías y reglas. Los movimientos no se borran: quedan sin clasificar.'
              : `Los movimientos de esta subcategoría pasarán a «${parent?.name}».`}
          </p>
        )}
      </div>
    </Sheet>
  );
}
