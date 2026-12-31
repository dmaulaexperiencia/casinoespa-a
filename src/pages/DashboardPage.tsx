import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Calendar,
  CalendarPlus,
  CreditCard,
  Download,
  ExternalLink,
  Landmark,
  Printer,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { buildGoogleCalendarUrl, downloadIcsEvent } from '../lib/calendarExport';
import { canViewJuntaEvents } from '../lib/permissions';
import { limit, orderBy, subscribeCollection, where } from '../services/firestoreService';
import type {
  Actividad,
  CuotaSocio,
  EventoCalendario,
  Gasto,
  Ingreso,
  Socio,
  SolicitudAlta,
} from '../types/domain';
import { ROLE_LABELS } from '../types/domain';
import {
  formatCurrency,
  formatDateTime,
  isUpcomingOrOngoing,
  PageHeader,
  StatCard,
  StatusBadge,
} from '../components/ui';

export function DashboardPage() {
  const { profile, canRead } = useAuth();
  const [socios, setSocios] = useState<Socio[]>([]);
  const [solicitudes, setSolicitudes] = useState<SolicitudAlta[]>([]);
  const [actividades, setActividades] = useState<Actividad[]>([]);
  const [eventos, setEventos] = useState<EventoCalendario[]>([]);
  const [ingresos, setIngresos] = useState<Ingreso[]>([]);
  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [cuotas, setCuotas] = useState<CuotaSocio[]>([]);

  useEffect(() => {
    const unsubs: Array<() => void> = [];
    const role = profile?.role;
    const uid = profile?.uid;

    if (canRead('socios')) {
      // Límite para mantener lecturas dentro del plan gratuito.
      unsubs.push(subscribeCollection<Socio>('socios', setSocios, undefined, [orderBy('apellidos'), limit(200)]));
      unsubs.push(subscribeCollection<CuotaSocio>('cuotas', setCuotas, undefined, [orderBy('periodo', 'desc'), limit(400)]));
    } else if (role === 'socio' && uid) {
      unsubs.push(
        subscribeCollection<Socio>('socios', setSocios, undefined, [
          where('uid', '==', uid),
          limit(1),
        ])
      );
      if (profile?.socioId) {
        unsubs.push(
          subscribeCollection<CuotaSocio>(
            'cuotas',
            (items) =>
              setCuotas([...items].sort((a, b) => (b.periodo || '').localeCompare(a.periodo || ''))),
            undefined,
            [where('socioId', '==', profile.socioId), limit(24)]
          )
        );
      }
    }
    if (canRead('solicitudes')) {
      const constraints =
        role === 'socio' && uid
          ? [where('solicitanteUid', '==', uid), orderBy('fechaSolicitud', 'desc'), limit(20)]
          : [orderBy('fechaSolicitud', 'desc'), limit(30)];
      unsubs.push(
        subscribeCollection<SolicitudAlta>('solicitudes', setSolicitudes, undefined, constraints)
      );
    }
    if (canRead('actividades')) {
      const constraints =
        role === 'socio'
          ? [where('estado', '==', 'publicada'), orderBy('fechaInicio', 'desc'), limit(40)]
          : [orderBy('fechaInicio', 'desc'), limit(60)];
      unsubs.push(
        subscribeCollection<Actividad>('actividades', setActividades, undefined, constraints)
      );
    }
    if (canRead('calendario')) {
      const constraints = canViewJuntaEvents(role)
        ? [orderBy('fechaInicio', 'asc'), limit(60)]
        : [where('visibilidad', '==', 'socios'), orderBy('fechaInicio', 'asc'), limit(40)];
      unsubs.push(
        subscribeCollection<EventoCalendario>('calendario', setEventos, undefined, constraints)
      );
    }
    if (canRead('ingresos')) {
      unsubs.push(subscribeCollection<Ingreso>('ingresos', setIngresos, undefined, [orderBy('fecha', 'desc'), limit(200)]));
    }
    if (canRead('gastos')) {
      unsubs.push(subscribeCollection<Gasto>('gastos', setGastos, undefined, [orderBy('fecha', 'desc'), limit(200)]));
    }

    return () => unsubs.forEach((u) => u());
  }, [canRead, profile?.role, profile?.uid, profile?.socioId]);

  const sociosActivos = socios.filter((s) => s.estado === 'activo').length;
  const solicitudesPendientes = solicitudes.filter((s) => s.estado === 'pendiente').length;
  const actividadesPublicadas = actividades.filter((a) => a.estado === 'publicada').length;
  const totalIngresos = ingresos.reduce((acc, i) => acc + (i.importe || 0), 0);
  const totalGastos = gastos.reduce((acc, g) => acc + (g.importe || 0), 0);
  const saldoNeto = totalIngresos - totalGastos;
  const proximosEventos = eventos
    .filter((ev) => isUpcomingOrOngoing(ev.fechaInicio, ev.fechaFin))
    .sort((a, b) => String(a.fechaInicio || '').localeCompare(String(b.fechaInicio || '')));

  const miFichaSocio = socios.find(
    (s) =>
      (profile?.uid && s.uid === profile.uid) ||
      (profile?.socioId && s.id === profile.socioId) ||
      (s.email && profile?.email && s.email.toLowerCase() === profile.email.toLowerCase())
  );
  const misCuotas = miFichaSocio ? cuotas.filter((c) => c.socioId === miFichaSocio.id) : [];
  const misPendientes = misCuotas.filter((c) => c.estado === 'pendiente');
  const miAdeudo = misPendientes.reduce((acc, c) => acc + (c.importe || 0), 0);
  const ultimaPagada = misCuotas.find((c) => c.estado === 'pagada');
  const carnetCodigo = miFichaSocio?.numeroSocio || (profile?.uid ? profile.uid.slice(0, 6).toUpperCase() : 'ACTIVO');

  return (
    <div>
      <PageHeader
        title={`Bienvenido, ${profile?.displayName || 'Usuario'}`}
        subtitle="Resumen institucional y actividad reciente de CasinoEspaña"
        actions={
          <Link to="/" className="btn-secondary">
            <ExternalLink className="h-4 w-4" />
            Ver web pública
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {canRead('socios') && (
          <StatCard
            label="Socios Activos"
            value={sociosActivos}
            hint={`${socios.length} registros totales`}
            icon={<Users className="h-5 w-5" />}
            tone="forest"
          />
        )}
        {canRead('solicitudes') && (
          <StatCard
            label="Solicitudes Pendientes"
            value={solicitudesPendientes}
            hint="Pendientes de revisión"
            icon={<UserPlus className="h-5 w-5" />}
            tone="earth"
          />
        )}
        <StatCard
          label="Actividades Abiertas"
          value={actividadesPublicadas}
          hint={`${actividades.length} actividades registradas`}
          icon={<Activity className="h-5 w-5" />}
          tone="forest"
        />
        {canRead('contabilidad') && (
          <StatCard
            label="Balance Neto"
            value={formatCurrency(saldoNeto)}
            hint={`Ingresos ${formatCurrency(totalIngresos)}`}
            icon={<Landmark className="h-5 w-5" />}
            tone="earth"
          />
        )}
      </div>

      {/* Carné Digital de Socio y Estado de Cuotas */}
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-forest-950 via-forest-900 to-earth-900 p-6 text-earth-50 shadow-md">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-earth-50 p-1 shadow-sm">
                <img
                  src="/images/logo-casino.png"
                  alt="Centro Cultural Casino España"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-earth-300">
                  Carné Digital
                </p>
                <p className="font-display text-2xl font-semibold text-earth-50">
                  Casino España
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-full border border-earth-300/30 bg-forest-950/40 p-2 text-earth-200 transition hover:bg-forest-950/70"
              title="Imprimir carné"
            >
              <Printer className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-t border-earth-300/20 pt-4">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-forest-300">Titular</p>
              <p className="font-display text-xl font-semibold text-white">
                {miFichaSocio
                  ? `${miFichaSocio.nombre} ${miFichaSocio.apellidos}`
                  : profile?.displayName || profile?.email}
              </p>
              <p className="text-xs text-earth-200">
                {profile ? ROLE_LABELS[profile.role] : ''}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] uppercase tracking-wider text-forest-300">N.º Socio / ID</p>
              <p className="font-mono text-lg font-bold tracking-wider text-earth-300">
                {carnetCodigo}
              </p>
              <span
                className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                  !miFichaSocio
                    ? 'bg-earth-300/20 text-earth-100'
                    : misPendientes.length > 0
                      ? 'bg-red-500/25 text-red-100'
                      : 'bg-emerald-500/20 text-emerald-200'
                }`}
              >
                {!miFichaSocio
                  ? 'Activo'
                  : misPendientes.length > 0
                    ? 'Cuota pendiente'
                    : 'Al corriente'}
              </span>
            </div>
          </div>
        </div>

        <div className="card-elegant flex flex-col justify-between p-6">
          <div>
            <div className="mb-3 flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-forest-700" />
              <h2 className="font-display text-2xl font-semibold text-forest-950">
                Mi estado de cuotas
              </h2>
            </div>
            {miFichaSocio ? (
              <div className="space-y-3 text-sm text-earth-800">
                <div className="flex items-center justify-between rounded-xl bg-earth-100/70 px-4 py-2.5">
                  <span>Cuota mensual asignada</span>
                  <strong className="text-forest-950">
                    {formatCurrency(miFichaSocio.cuotaMensual)}
                  </strong>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-earth-100/70 px-4 py-2.5">
                  <span>Estado actual</span>
                  {misPendientes.length > 0 ? (
                    <span className="font-semibold text-red-700">
                      {misPendientes.length} pendiente(s) · {formatCurrency(miAdeudo)}
                    </span>
                  ) : (
                    <span className="font-semibold text-forest-800">Al corriente de pago</span>
                  )}
                </div>
                {ultimaPagada && (
                  <p className="text-xs text-earth-700">
                    Último recibo pagado: <strong>{ultimaPagada.periodo}</strong> (
                    {formatCurrency(ultimaPagada.importe)}).
                  </p>
                )}
                {misCuotas.length > 0 && (
                  <ul className="mt-2 divide-y divide-earth-200/70 rounded-xl border border-earth-200 bg-white/80">
                    {misCuotas.slice(0, 4).map((c) => (
                      <li key={c.id} className="flex items-center justify-between px-3 py-2 text-xs">
                        <span className="font-medium text-forest-950">
                          {c.periodo} · {formatCurrency(c.importe)}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold ${
                            c.estado === 'pagada'
                              ? 'bg-emerald-50 text-emerald-800'
                              : 'bg-red-50 text-red-800'
                          }`}
                        >
                          {c.estado === 'pagada' ? 'Pagada' : 'Pendiente'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <p className="text-sm leading-relaxed text-earth-800">
                Tu carné digital está <strong>activo</strong>. Para consultar recibos detallados,
                domiciliaciones o resolver cualquier duda sobre tus cuotas, ponte en contacto con{' '}
                <strong>Tesorería o Secretaría</strong> en los salones del Casino.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="card-elegant p-6">
          <div className="mb-4 flex items-center gap-2">
            <Calendar className="h-5 w-5 text-forest-700" />
            <h2 className="font-display text-2xl font-semibold text-forest-950">
              Próximos eventos
            </h2>
          </div>
          {proximosEventos.length === 0 ? (
            <p className="text-sm text-earth-700">No hay eventos próximos programados en el calendario.</p>
          ) : (
            <ul className="divide-y divide-earth-200">
              {proximosEventos.slice(0, 5).map((ev) => (
                <li key={ev.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="font-medium text-forest-950">{ev.titulo}</p>
                    <p className="text-xs text-earth-700">
                      {formatDateTime(ev.fechaInicio)} · {ev.ubicacion}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={buildGoogleCalendarUrl({
                        title: ev.titulo,
                        description: ev.descripcion,
                        location: ev.ubicacion,
                        startIso: ev.fechaInicio,
                        endIso: ev.fechaFin,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg p-1.5 text-forest-700 hover:bg-forest-100"
                      title="Añadir a Google Calendar"
                    >
                      <CalendarPlus className="h-4 w-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        downloadIcsEvent({
                          title: ev.titulo,
                          description: ev.descripcion,
                          location: ev.ubicacion,
                          startIso: ev.fechaInicio,
                          endIso: ev.fechaFin,
                        })
                      }
                      className="rounded-lg p-1.5 text-earth-700 hover:bg-earth-100"
                      title="Descargar archivo .ics para móvil/Outlook"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    <StatusBadge status={ev.tipo} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card-elegant p-6">
          <div className="mb-4 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-earth-700" />
            <h2 className="font-display text-2xl font-semibold text-forest-950">
              Actividades destacadas
            </h2>
          </div>
          {actividades.length === 0 ? (
            <p className="text-sm text-earth-700">No hay actividades registradas todavía.</p>
          ) : (
            <ul className="divide-y divide-earth-200">
              {actividades.slice(0, 5).map((act) => (
                <li key={act.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="font-medium text-forest-950">{act.titulo}</p>
                    <p className="text-xs text-earth-700">
                      {formatDateTime(act.fechaInicio)} · Aforo {act.aforoMaximo}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={buildGoogleCalendarUrl({
                        title: act.titulo,
                        description: act.descripcion,
                        location: act.ubicacion,
                        startIso: act.fechaInicio,
                        endIso: act.fechaFin,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg p-1.5 text-forest-700 hover:bg-forest-100"
                      title="Añadir a Google Calendar"
                    >
                      <CalendarPlus className="h-4 w-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        downloadIcsEvent({
                          title: act.titulo,
                          description: act.descripcion,
                          location: act.ubicacion,
                          startIso: act.fechaInicio,
                          endIso: act.fechaFin,
                        })
                      }
                      className="rounded-lg p-1.5 text-earth-700 hover:bg-earth-100"
                      title="Descargar archivo .ics para móvil/Outlook"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    <StatusBadge status={act.estado} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
