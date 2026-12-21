import type { IconName } from './ui/icons';

const norm = (v: string): string => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Ícono que acompaña el nombre de un área del plano (parqueadero, vestuarios…). Sin coincidencia, no lleva ícono. */
export function areaIcon(label: string | null | undefined): IconName | null {
  const s = norm(label ?? '');
  if (/parquead|parking|estacion/.test(s)) return 'parking';
  if (/vestuari|ducha|locker/.test(s)) return 'shower';
  if (/bano|sanitari|wc/.test(s)) return 'toilet';
  if (/cafe|restaur|terraza|bar\b|comida/.test(s)) return 'coffee';
  if (/tienda|shop|store/.test(s)) return 'store';
  if (/recepci|entrada|portería|porteria|acceso/.test(s)) return 'bell-service';
  if (/grada|tribuna|asiento/.test(s)) return 'armchair';
  if (/verde|jardin|zona v|parque|arbol/.test(s)) return 'trees';
  return null;
}
