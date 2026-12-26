import React from 'react';
import { X } from 'lucide-react';

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    useGrouping: 'always' as unknown as boolean,
  }).format(amount || 0);
}

function parseDateValue(value?: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'object' && value !== null) {
    const maybeTs = value as { toDate?: () => Date; seconds?: number };
    if (typeof maybeTs.toDate === 'function') {
      const d = maybeTs.toDate();
      return Number.isNaN(d.getTime()) ? null : d;
    }
    if (typeof maybeTs.seconds === 'number') {
      const d = new Date(maybeTs.seconds * 1000);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    return null;
  }
  const d = new Date(String(value));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDate(value?: unknown): string {
  const d = parseDateValue(value);
  if (!d) return typeof value === 'string' && value ? value : '—';
  return new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function isUpcomingOrOngoing(
  fechaInicio?: unknown,
  fechaFin?: unknown,
  nowMs: number = Date.now()
): boolean {
  const ref = fechaFin || fechaInicio;
  if (!ref) return true;
  const isDateOnly = typeof ref === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ref.trim());
  const d = isDateOnly ? new Date(`${String(ref).trim()}T23:59:59`) : parseDateValue(ref);
  if (!d) return true;
  return d.getTime() >= nowMs;
}

export function formatDateTime(value?: unknown): string {
  const d = parseDateValue(value);
  if (!d) return typeof value === 'string' && value ? value : '—';
  return new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-forest-950">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-earth-700">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'forest',
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
  tone?: 'forest' | 'earth';
}) {
  const iconBg =
    tone === 'forest'
      ? 'bg-forest-100 text-forest-700'
      : 'bg-earth-100 text-earth-700';

  return (
    <div className="card-elegant p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-earth-700">
            {label}
          </p>
          <p className="mt-2 font-display text-3xl font-semibold text-forest-950">
            {value}
          </p>
          {hint && <p className="mt-1 text-xs text-forest-700">{hint}</p>}
        </div>
        {icon && (
          <div className={`rounded-xl p-2.5 ${iconBg}`}>{icon}</div>
        )}
      </div>
    </div>
  );
}

const BADGE_STYLES: Record<string, string> = {
  activo: 'bg-forest-100 text-forest-800 border-forest-200',
  aprobada: 'bg-forest-100 text-forest-800 border-forest-200',
  publicada: 'bg-forest-100 text-forest-800 border-forest-200',
  confirmada: 'bg-forest-100 text-forest-800 border-forest-200',
  cobrado: 'bg-forest-100 text-forest-800 border-forest-200',
  pagado: 'bg-forest-100 text-forest-800 border-forest-200',
  concedida: 'bg-forest-100 text-forest-800 border-forest-200',
  justificada: 'bg-forest-200 text-forest-900 border-forest-300',
  pendiente: 'bg-earth-100 text-earth-800 border-earth-300',
  avisado: 'bg-amber-50 text-amber-800 border-amber-200',
  en_estudio: 'bg-earth-100 text-earth-800 border-earth-300',
  solicitada: 'bg-earth-200 text-earth-900 border-earth-300',
  lista_espera: 'bg-earth-100 text-earth-800 border-earth-300',
  borrador: 'bg-earth-100 text-earth-700 border-earth-200',
  inactivo: 'bg-stone-100 text-stone-700 border-stone-200',
  cerrada: 'bg-stone-100 text-stone-700 border-stone-200',
  baja: 'bg-red-50 text-red-800 border-red-200',
  rechazada: 'bg-red-50 text-red-800 border-red-200',
  denegada: 'bg-red-50 text-red-800 border-red-200',
  cancelada: 'bg-red-50 text-red-800 border-red-200',
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const style = BADGE_STYLES[status] ?? 'bg-earth-100 text-earth-800 border-earth-200';
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${style}`}
    >
      {label ?? status.replace('_', ' ')}
    </span>
  );
}

export function EmptyState({
  title,
  description,
  icon,
}: {
  title: string;
  description: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="card-elegant flex flex-col items-center justify-center px-6 py-12 text-center">
      {icon && <div className="mb-3 rounded-2xl bg-earth-100 p-3 text-forest-700">{icon}</div>}
      <h3 className="font-display text-xl font-semibold text-forest-950">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-earth-700">{description}</p>
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-forest-950/50 p-4 backdrop-blur-sm">
      <div className="card-elegant max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between border-b border-earth-200 pb-3">
          <h2 className="font-display text-2xl font-semibold text-forest-950">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-earth-700 transition hover:bg-earth-100 hover:text-forest-950"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
