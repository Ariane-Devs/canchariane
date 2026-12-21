import type { IconName } from './ui/icons';

export interface BlockKindInfo {
  id: string;
  /** Texto del selector al crear el bloqueo. */
  label: string;
  /** Nombre corto para la agenda. */
  short: string;
  icon: IconName;
}

export const BLOCK_KINDS: BlockKindInfo[] = [
  { id: 'maintenance', label: 'Reparación / Mantenimiento', short: 'Mantenimiento', icon: 'wrench' },
  { id: 'tournament', label: 'Campeonato / Torneo', short: 'Torneo', icon: 'trophy' },
  { id: 'event', label: 'Evento privado', short: 'Evento privado', icon: 'party' },
  { id: 'weather', label: 'Mal tiempo / Lluvia', short: 'Mal tiempo', icon: 'rain' },
  { id: 'closure', label: 'Cierre temporal', short: 'Cierre temporal', icon: 'ban' }
];

export function blockKindInfo(id: string | null | undefined): BlockKindInfo {
  return BLOCK_KINDS.find((k) => k.id === id) ?? { id: id ?? '', label: 'Bloqueo', short: 'Bloqueo', icon: 'lock' };
}
