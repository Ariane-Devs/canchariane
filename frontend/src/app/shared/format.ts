/** Formatos del portal: horas "4:00 p. m.", precios "$65.000", fechas "Jueves 18 de diciembre". */

const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
];

/** "2026-12-18" → fecha local sin desfases de zona horaria. */
export function parseYmd(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const weekdayName = (ymd: string): string => WEEKDAYS[parseYmd(ymd).getDay()];

/** "Jueves 18 de diciembre" */
export function longDate(ymd: string): string {
  const d = parseYmd(ymd);
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
}

/** "Jue 18 dic" */
export function shortDate(ymd: string): string {
  const d = parseYmd(ymd);
  return `${WEEKDAYS[d.getDay()].slice(0, 3)} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + (m || 0);
}

export function fromMinutes(total: number): string {
  const m = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** "16:00" → { time: "4:00", meridiem: "p. m." }. El mediodía exacto es "12:00 m.". */
export function clock(hhmm: string): { time: string; meridiem: string } {
  const [h, m] = hhmm.split(':').map(Number);
  const minutes = String(m || 0).padStart(2, '0');
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  let meridiem = h >= 12 ? 'p. m.' : 'a. m.';
  if (h === 12 && (m || 0) === 0) meridiem = 'm.';
  return { time: `${hour12}:${minutes}`, meridiem };
}

/** "4:00 p. m." */
export function clockText(hhmm: string): string {
  const { time, meridiem } = clock(hhmm);
  return `${time} ${meridiem}`;
}

/** "4:00 a 5:00 p. m." */
export function timeRange(start: string, end: string): string {
  const a = clock(start);
  const b = clock(end);
  return a.meridiem === b.meridiem
    ? `${a.time} a ${b.time} ${b.meridiem}`
    : `${a.time} ${a.meridiem} a ${b.time} ${b.meridiem}`;
}

/** "$65.000" (los precios llegan en centavos). */
export function formatMoney(cents?: number | null): string {
  return '$' + Math.round((cents ?? 0) / 100).toLocaleString('es-CO');
}

/** 60 → "1 hora", 90 → "1 h 30", 120 → "2 horas", 30 → "30 min". */
export function durationLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (rest === 0) return hours === 1 ? '1 hora' : `${hours} horas`;
  return `${hours} h ${rest}`;
}

/** Instante ISO → fecha y hora locales del club. */
export function isoToLocal(iso: string, timeZone: string): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` };
}

/** "Cancha 1 (Pádel Panorámica)" → { title: "Cancha 1", detail: "Pádel Panorámica" }. */
export function courtParts(name: string): { title: string; detail: string } {
  const match = name.match(/^(.*?)\s*\((.+)\)\s*$/);
  return match ? { title: match[1], detail: match[2] } : { title: name, detail: '' };
}

/**
 * Ajusta el nombre de una cancha a su caja del plano: en una línea si cabe con letra legible;
 * si no, lo parte en dos por palabras y reduce la letra, para que nunca se salga ni se cruce con el vecino.
 */
export function fitCourtTitle(title: string, boxW: number, boxH: number, maxSize = 40): { lines: string[]; size: number } {
  const CHAR_EM = 0.5; // ancho medio de una letra mayúscula en Barlow Condensed bold, en em
  const usable = boxW * 0.86;
  const text = title.trim();
  const one = Math.min(maxSize, usable / Math.max(4, text.length * CHAR_EM));
  const words = text.split(/\s+/).filter(Boolean);
  if (one >= 22 || words.length < 2) return { lines: [text], size: Math.max(14, Math.round(Math.min(one, boxH * 0.26))) };

  // Reparte las palabras en dos líneas lo más parejas posible.
  let best = [text, ''];
  let bestMax = Infinity;
  for (let i = 1; i < words.length; i++) {
    const l1 = words.slice(0, i).join(' ');
    const l2 = words.slice(i).join(' ');
    const longest = Math.max(l1.length, l2.length);
    if (longest < bestMax) {
      bestMax = longest;
      best = [l1, l2];
    }
  }
  const two = Math.min(maxSize, usable / Math.max(4, bestMax * CHAR_EM), boxH * 0.2);
  return { lines: best, size: Math.max(12, Math.round(two)) };
}

export const courtLabel = (name: string): string => {
  const { title, detail } = courtParts(name);
  return detail ? `${title} · ${detail}` : title;
};

export function initials(name: string): string {
  const words = name.replace(/^\s*\[[^\]]*\]\s*/, '').trim().split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? 'K').slice(0, 2)).toUpperCase();
}

/** "4:00–5:00 p. m." (rango corto para bloques de la agenda). */
export function timeRangeShort(start: string, end: string): string {
  const a = clock(start);
  const b = clock(end);
  return a.meridiem === b.meridiem
    ? `${a.time}–${b.time} ${b.meridiem}`
    : `${a.time} ${a.meridiem}–${b.time} ${b.meridiem}`;
}
