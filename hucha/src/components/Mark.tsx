import { MARK_DOTS } from '../../shared/mark.ts';
import { seriesVar } from '../lib/icons.ts';

/** La marca dentro de la app: los tres puntos con los colores de tus grupos, sin caja. */
export function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={Math.round(size * 0.5)} viewBox="8 21 48 22" aria-hidden="true">
      {MARK_DOTS.map((d) => <circle key={d.x} cx={d.x} cy={d.y} r={d.r} fill={seriesVar(d.tone)} />)}
    </svg>
  );
}
