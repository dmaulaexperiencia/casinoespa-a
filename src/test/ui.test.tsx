import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { formatCurrency, formatDate, isUpcomingOrOngoing, StatCard, StatusBadge } from '../components/ui';

describe('Componentes UI y utilidades', () => {
  it('formatea importes en euros correctamente', () => {
    const formatted = formatCurrency(1250.5);
    expect(formatted).toContain('1250,50');
    expect(formatted).toContain('€');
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
});
