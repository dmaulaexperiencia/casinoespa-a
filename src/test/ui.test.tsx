import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { formatCurrency, formatDate, isUpcomingOrOngoing, StatCard, StatusBadge } from '../components/ui';
import { getNextActiveOccurrence } from '../lib/recurrence';
import { translateError } from '../lib/errorMessages';

describe('Componentes UI y utilidades', () => {
  it('formatea importes en euros correctamente', () => {
    const formatted = formatCurrency(1250.5);
    expect(formatted).toContain('1.250,50');
    expect(formatted).toContain('€');
    expect(formatCurrency(9000)).toContain('9.000,00');
  });

  it('formatea fechas ISO, Timestamp de Firestore y maneja valores vacíos', () => {
    expect(formatDate(undefined)).toBe('—');
    expect(formatDate('2026-05-15')).toContain('2026');
    expect(formatDate({ seconds: 1798045864, nanoseconds: 0 })).toContain('2026');
  });

  it('renderiza StatCard con título y valor', () => {
    render(<StatCard label="Socios Activos" value={142} hint="Último mes" />);
    expect(screen.getByText('Socios Activos')).toBeInTheDocument();
    expect(screen.getByText('142')).toBeInTheDocument();
    expect(screen.getByText('Último mes')).toBeInTheDocument();
  });

  it('renderiza StatusBadge con etiqueta personalizada o normalizada', () => {
    render(<StatusBadge status="lista_espera" />);
    expect(screen.getByText('lista espera')).toBeInTheDocument();
  });

  it('oculta actividades y eventos cuya fecha ya ha pasado', () => {
    const now = new Date('2026-12-25T19:00:00').getTime();
    expect(isUpcomingOrOngoing('2026-12-20T18:00', '2026-12-20T20:00', now)).toBe(false);
    expect(isUpcomingOrOngoing('2026-12-25T10:00', '2026-12-25T18:00', now)).toBe(false);
    expect(isUpcomingOrOngoing('2026-12-25T18:00', '2026-12-25T21:00', now)).toBe(true);
    expect(isUpcomingOrOngoing('2026-12-26', '2026-12-26', now)).toBe(true);
  });

  it('calcula la próxima sesión de actividades periódicas y salta días suspendidos', () => {
    // Viernes 25 dic 2026 a las 19:00 -> próximo jueves es 31 dic 2026
    const now = new Date('2026-12-25T19:00:00').getTime();
    const semanal = {
      fechaInicio: '2026-12-25T19:00',
      fechaFin: '2026-12-25T21:00',
      periodicidad: 'semanal' as const,
      diaSemana: 4, // Jueves
      horaInicio: '19:30',
      horaFin: '21:30',
      fechasSuspendidas: [],
    };
    const next1 = getNextActiveOccurrence(semanal, now);
    expect(next1?.fechaKey).toBe('2026-12-31');
    expect(next1?.fechaInicio).toBe('2026-12-31T19:30');

    // Si se suspende el jueves 31 dic 2026, salta automáticamente al 7 ene 2027
    const next2 = getNextActiveOccurrence(
      { ...semanal, fechasSuspendidas: ['2026-12-31'] },
      now
    );
    expect(next2?.fechaKey).toBe('2027-01-07');
  });

  it('traduce mensajes de error de Firebase a español', () => {
    expect(translateError(new Error('Missing or insufficient permissions.'))).toContain(
      'No tienes permisos suficientes'
    );
    expect(translateError({ code: 'auth/invalid-credential', message: 'auth/invalid-credential' })).toContain(
      'El correo o la contraseña no son correctos'
    );
  });
});
