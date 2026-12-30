export interface CalendarEventData {
  title: string;
  description?: string;
  location?: string;
  startIso: string;
  endIso?: string;
}

function toIcsDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  }
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function getEndIso(startIso: string, endIso?: string): string {
  if (endIso) {
    const end = new Date(endIso);
    const start = new Date(startIso);
    if (!Number.isNaN(end.getTime()) && end.getTime() > start.getTime()) {
      return endIso;
    }
  }
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) return new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
  return new Date(start.getTime() + 2 * 60 * 60 * 1000).toISOString();
}

function escapeIcs(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

export function buildGoogleCalendarUrl(event: CalendarEventData): string {
  const start = toIcsDate(event.startIso);
  const end = toIcsDate(getEndIso(event.startIso, event.endIso));
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${start}/${end}`,
    details: event.description || 'Evento de Centro Cultural Casino España',
    location: event.location || 'Centro Cultural Casino España, Ayamonte',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadIcsEvent(event: CalendarEventData): void {
  const start = toIcsDate(event.startIso);
  const end = toIcsDate(getEndIso(event.startIso, event.endIso));
  const uid = `${Date.now()}-${Math.random().toString(36).slice(2)}@casinoespana.web.app`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Centro Cultural Casino Espana//Agenda//ES',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${toIcsDate(new Date().toISOString())}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${escapeIcs(event.title)}`,
    `DESCRIPTION:${escapeIcs(event.description || 'Centro Cultural Casino España')}`,
    `LOCATION:${escapeIcs(event.location || 'Centro Cultural Casino España, Ayamonte')}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'evento'}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildWhatsAppPhoneUrl(phone: string, text: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  const normalized = digits.length === 9 ? `34${digits}` : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export function downloadCsvFile(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>
): void {
  const escape = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
