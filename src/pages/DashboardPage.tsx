import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Calendar, ExternalLink, Landmark, TrendingUp, UserPlus, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { canViewJuntaEvents } from '../lib/permissions';
import { subscribeCollection, where } from '../services/firestoreService';
import type {
  Actividad,
  EventoCalendario,
  Gasto,
  Ingreso,
  Socio,
  SolicitudAlta,
} from '../types/domain';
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

  useEffect(() => {
    const unsubs: Array<() => void> = [];
    const role = profile?.role;
    const uid = profile?.uid;

    if (canRead('socios')) {
      unsubs.push(subscribeCollection<Socio>('socios', setSocios));
    }
    if (canRead('solicitudes')) {
      const constraints = role === 'socio' && uid ? [where('solicitanteUid', '==', uid)] : [];
      unsubs.push(
        subscribeCollection<SolicitudAlta>('solicitudes', setSolicitudes, undefined, constraints)
      );
    }
    if (canRead('actividades')) {
      const constraints = role === 'socio' ? [where('estado', '==', 'publicada')] : [];
      unsubs.push(
        subscribeCollection<Actividad>('actividades', setActividades, undefined, constraints)
      );
    }
    if (canRead('calendario')) {
      const constraints = canViewJuntaEvents(role) ? [] : [where('visibilidad', '==', 'socios')];
      unsubs.push(
        subscribeCollection<EventoCalendario>('calendario', setEventos, undefined, constraints)
      );
    }
    if (canRead('ingresos')) {
      unsubs.push(subscribeCollection<Ingreso>('ingresos', setIngresos));
    }
    if (canRead('gastos')) {
      unsubs.push(subscribeCollection<Gasto>('gastos', setGastos));
    }

    return () => unsubs.forEach((u) => u());
  }, [canRead, profile?.role, profile?.uid]);

  const sociosActivos = socios.filter((s) => s.estado === 'activo').length;
  const solicitudesPendientes = solicitudes.filter((s) => s.estado === 'pendiente').length;
  const actividadesPublicadas = actividades.filter((a) => a.estado === 'publicada').length;
  const totalIngresos = ingresos.reduce((acc, i) => acc + (i.importe || 0), 0);
  const totalGastos = gastos.reduce((acc, g) => acc + (g.importe || 0), 0);
  const saldoNeto = totalIngresos - totalGastos;
  const proximosEventos = eventos
    .filter((ev) => isUpcomingOrOngoing(ev.fechaInicio, ev.fechaFin))
    .sort((a, b) => String(a.fechaInicio || '').localeCompare(String(b.fechaInicio || '')));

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
                <li key={ev.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-medium text-forest-950">{ev.titulo}</p>
                    <p className="text-xs text-earth-700">
                      {formatDateTime(ev.fechaInicio)} · {ev.ubicacion}
                    </p>
                  </div>
                  <StatusBadge status={ev.tipo} />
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
                <li key={act.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-medium text-forest-950">{act.titulo}</p>
                    <p className="text-xs text-earth-700">
                      {formatDateTime(act.fechaInicio)} · Aforo {act.aforoMaximo}
                    </p>
                  </div>
                  <StatusBadge status={act.estado} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
