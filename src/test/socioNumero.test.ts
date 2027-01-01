import { describe, expect, it } from 'vitest';
import {
  formatNumeroSocio,
  isValidNumeroSocio,
  MAX_NUMERO_SOCIO,
  maxNumeroSocioFromValues,
} from '../lib/socioNumero';

describe('Numeración de socios', () => {
  it('formatea números secuenciales con el prefijo CE y cuatro dígitos', () => {
    expect(formatNumeroSocio(1)).toBe('CE-0001');
    expect(formatNumeroSocio(42)).toBe('CE-0042');
    expect(formatNumeroSocio(9733)).toBe('CE-9733');
    expect(formatNumeroSocio(MAX_NUMERO_SOCIO)).toBe('CE-999999');
  });

  it('rechaza números fuera de rango o no enteros', () => {
    for (const invalido of [0, -1, 1.5, Number.NaN, MAX_NUMERO_SOCIO + 1]) {
      expect(() => formatNumeroSocio(invalido)).toThrow();
    }
  });

  it('valida el formato permitido por las reglas de Firestore', () => {
    expect(isValidNumeroSocio('CE-0001')).toBe(true);
    expect(isValidNumeroSocio('CE-9732')).toBe(true);
    expect(isValidNumeroSocio('001')).toBe(true);
    expect(isValidNumeroSocio('ce-0001')).toBe(false);
    expect(isValidNumeroSocio('CE 0001')).toBe(false);
    expect(isValidNumeroSocio('')).toBe(false);
    expect(isValidNumeroSocio(`CE-${'9'.repeat(30)}`)).toBe(false);
  });

  it('calcula el mayor número CE existente para inicializar el contador sin colisiones', () => {
    expect(maxNumeroSocioFromValues([])).toBe(0);
    expect(maxNumeroSocioFromValues(['001', 'CE-9732', undefined, 'otro'])).toBe(9732);
    expect(maxNumeroSocioFromValues(['CE-0002', 'CE-0010', 'CE-999999'])).toBe(999999);
    expect(maxNumeroSocioFromValues(['CE-abc', 'CE-1000000'])).toBe(0);
  });
});
