import type { Actividad } from '../types/domain';
import { isUpcomingOrOngoing } from '../components/ui';

export const DIAS_SEMANA = [
  { value: 1, label: 'Lunes' },
  { value: 2, label: 'Martes' },
  { value: 3, label: 'Miércoles' },
  { value: 4, label: 'Jueves' },
  { value: 5, label: 'Viernes' },
  { value: 6, label: 'Sábado' },
  { value: 0, label: 'Domingo' },
];

export function formatDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function buildDateTime(dateKey: string, time: string): Date {
  const cleanTime = /^\d{2}:\d{2}$/.test(time) ? time : '19:00';
  return new Date(`${dateKey}T${cleanTime}:00`);
}

export interface ProximaOcurrencia {
  fechaKey: string;
  fechaInicio: string;
  fechaFin: string;
}

/**
 * Calcula la próxima fecha activa (no suspendida) para una actividad única o periódica.
 * Devuelve null si es única y ya ha pasado.
 */
export function getNextActiveOccurrence(
  act: Pick<
    Actividad,
    'fechaInicio' | 'fechaFin' | 'periodicidad' | 'diaSemana' | 'horaInicio' | 'horaFin' | 'fechasSuspendidas'
  >,
  nowMs: number = Date.now()
): ProximaOcurrencia | null {
  const periodicidad = act.periodicidad || 'unica';
  const suspendidas = new Set(act.fechasSuspendidas || []);

  if (periodicidad === 'unica') {
    if (!isUpcomingOrOngoing(act.fechaInicio, act.fechaFin, nowMs)) return null;
    return {
      fechaKey: (act.fechaInicio || '').slice(0, 10),
      fechaInicio: act.fechaInicio,
      fechaFin: act.fechaFin || act.fechaInicio,
    };
  }

  const horaIni = act.horaInicio || (act.fechaInicio?.includes('T') ? act.fechaInicio.slice(11, 16) : '19:00');
  const horaFin = act.horaFin || (act.fechaFin?.includes('T') ? act.fechaFin.slice(11, 16) : '21:00');
  const now = new Date(nowMs);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (periodicidad === 'semanal') {
    const targetDay = typeof act.diaSemana === 'number' ? act.diaSemana : 4; // Jueves por defecto
    const diffToTarget = (targetDay - startOfToday.getDay() + 7) % 7;

    for (let week = 0; week < 26; week++) {
      const candidate = new Date(startOfToday);
      candidate.setDate(startOfToday.getDate() + diffToTarget + week * 7);
      const key = formatDateKey(candidate);
      const endDt = buildDateTime(key, horaFin);

      if (endDt.getTime() < nowMs) continue;
      if (suspendidas.has(key)) continue;

      return {
        fechaKey: key,
        fechaInicio: `${key}T${horaIni}`,
        fechaFin: `${key}T${horaFin}`,
      };
    }
    return null;
  }

  // Mensual: mismo día del mes que fechaInicio
  const baseDate = act.fechaInicio ? new Date(act.fechaInicio) : startOfToday;
  const targetDayOfMonth = Number.isNaN(baseDate.getTime()) ? startOfToday.getDate() : baseDate.getDate();

  for (let m = 0; m < 12; m++) {
    const candidate = new Date(now.getFullYear(), now.getMonth() + m, 1);
    const maxDays = new Date(candidate.getFullYear(), candidate.getMonth() + 1, 0).getDate();
    candidate.setDate(Math.min(targetDayOfMonth, maxDays));
    const key = formatDateKey(candidate);
    const endDt = buildDateTime(key, horaFin);

    if (endDt.getTime() < nowMs) continue;
    if (suspendidas.has(key)) continue;

    return {
      fechaKey: key,
      fechaInicio: `${key}T${horaIni}`,
      fechaFin: `${key}T${horaFin}`,
    };
  }
  return null;
}

export function getPeriodicidadLabel(
  act: Pick<Actividad, 'periodicidad' | 'diaSemana' | 'horaInicio'>
): string | null {
  if (!act.periodicidad || act.periodicidad === 'unica') return null;
  if (act.periodicidad === 'semanal') {
    const dia = DIAS_SEMANA.find((d) => d.value === act.diaSemana)?.label || 'Jueves';
    return `Todos los ${dia.toLowerCase()} · ${act.horaInicio || '19:00'}`;
  }
  return `Mensual · ${act.horaInicio || '19:00'}`;
}
