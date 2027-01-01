export const MAX_NUMERO_SOCIO = 999999;

export function formatNumeroSocio(numero: number): string {
  if (!Number.isInteger(numero) || numero < 1 || numero > MAX_NUMERO_SOCIO) {
    throw new Error('Número de socio fuera de rango.');
  }
  return `CE-${String(numero).padStart(4, '0')}`;
}

export function isValidNumeroSocio(valor: string): boolean {
  return /^[A-Z0-9-]{1,30}$/.test(valor);
}

export function maxNumeroSocioFromValues(
  valores: Array<string | null | undefined>
): number {
  let max = 0;
  for (const valor of valores) {
    const match = /^CE-(\d+)$/.exec(valor ?? '');
    if (!match) continue;
    const numero = Number(match[1]);
    if (Number.isInteger(numero) && numero > max && numero <= MAX_NUMERO_SOCIO) {
      max = numero;
    }
  }
  return max;
}
