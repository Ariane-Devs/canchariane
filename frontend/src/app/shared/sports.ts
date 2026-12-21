import { IconName } from './ui/icons';

export type SportCategory = 'futbol' | 'padel' | 'tenis' | 'pickleball' | 'baloncesto' | 'voleibol' | 'squash' | 'otro';

const normalize = (value: string): string =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Agrupa los deportes que llegan de la API (padel, tennis, football5…) en categorías del portal. */
export function sportCategory(slug: string): SportCategory {
  const s = normalize(slug);
  if (/pad/.test(s)) return 'padel';
  if (/ten/.test(s)) return 'tenis';
  if (/foot|futb|micro/.test(s)) return 'futbol';
  if (/pickle/.test(s)) return 'pickleball';
  if (/basket|balonc/.test(s)) return 'baloncesto';
  if (/volley|voley|volei/.test(s)) return 'voleibol';
  if (/squash/.test(s)) return 'squash';
  return 'otro';
}

const CATEGORY_LABEL: Record<SportCategory, string> = {
  futbol: 'Fútbol',
  padel: 'Pádel',
  tenis: 'Tenis',
  pickleball: 'Pickleball',
  baloncesto: 'Baloncesto',
  voleibol: 'Voleibol',
  squash: 'Squash',
  otro: 'Otro deporte'
};

const CATEGORY_ICON: Record<SportCategory, IconName> = {
  futbol: 'futbol',
  padel: 'padel',
  tenis: 'tenis',
  pickleball: 'circle-dot',
  baloncesto: 'circle-dot',
  voleibol: 'voleibol',
  squash: 'circle-dot',
  otro: 'circle-dot'
};

export const sportCategoryLabel = (category: SportCategory): string => CATEGORY_LABEL[category];
export const sportCategoryIcon = (category: SportCategory): IconName => CATEGORY_ICON[category];

/** "football5" → "Fútbol 5"; "padel" → "Pádel". */
export function sportLabel(slug: string): string {
  const category = sportCategory(slug);
  if (category === 'futbol') {
    const players = normalize(slug).match(/\d+/)?.[0];
    return players ? `Fútbol ${players}` : 'Fútbol';
  }
  if (category === 'otro') {
    const text = slug.trim().replace(/[_-]+/g, ' ');
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  return CATEGORY_LABEL[category];
}
