import { PublicBookingResponse } from '../features/public/models/public.models';
import { courtLabel, formatMoney, isoToLocal, longDate, timeRange } from './format';

/** Enlace de WhatsApp con el resumen de la reserva listo para enviar. */
export function bookingShareUrl(b: PublicBookingResponse, clubName: string, timeZone = 'America/Bogota'): string {
  const start = isoToLocal(b.start_time, timeZone);
  const end = isoToLocal(b.end_time, timeZone);
  const text = encodeURIComponent(
    `Reservé en *${clubName}*\n` +
      `Cancha: ${courtLabel(b.court_name)}\n` +
      `Día: ${longDate(start.date)}\n` +
      `Hora: ${timeRange(start.time, end.time)}\n` +
      `Código: ${b.code}\n` +
      `Total: ${formatMoney(b.price_cents)}, se paga en el club`
  );
  return `https://wa.me/?text=${text}`;
}

/** En iPhone, iPad y Mac no se ofrece la opción de calendario. */
export function canAddToCalendar(): boolean {
  return !/iPhone|iPad|iPod|Macintosh/i.test(navigator.userAgent);
}

/** Abre Google Calendar con el evento listo para guardar. */
export function addBookingToCalendar(b: PublicBookingResponse, clubName: string): void {
  const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Reserva ${courtLabel(b.court_name)} (${clubName})`,
    dates: `${stamp(b.start_time)}/${stamp(b.end_time)}`,
    details: `Código de reserva: ${b.code}`,
    location: clubName
  });
  window.open(`https://calendar.google.com/calendar/render?${params.toString()}`, '_blank', 'noopener');
}

/** Descarga la reserva como evento de calendario (.ics). */
export function downloadBookingIcs(b: PublicBookingResponse, clubName: string): void {
  const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Kancha//Reservas//ES',
    'BEGIN:VEVENT',
    `UID:${b.code}@kancha`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    `SUMMARY:Reserva ${courtLabel(b.court_name)} (${clubName})`,
    `DESCRIPTION:Código de reserva: ${b.code}`,
    `DTSTART:${stamp(b.start_time)}`,
    `DTEND:${stamp(b.end_time)}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const url = window.URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `reserva-${b.code}.ics`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}
