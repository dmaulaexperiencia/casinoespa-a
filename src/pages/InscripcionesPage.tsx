import { useEffect, useMemo, useState } from 'react';
import { CalendarPlus, ClipboardCheck, Download, Trash2, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { buildGoogleCalendarUrl, downloadIcsEvent } from '../lib/calendarExport';
import { canManageInscripciones, isStaffRole } from '../lib/permissions';
import {
  limit,
  orderBy,
  removeDocument,
  subscribeCollection,
  updateDocument,
  where,
} from '../services/firestoreService';
import type { Actividad, Inscripcion } from '../types/domain';
import { EmptyState, formatCurrency, formatDate, PageHeader, StatusBadge } from '../components/ui';

export function InscripcionesPage() {
  const { profile, canDelete, auditActor } = useAuth();
  const isStaff = canManageInscripciones(profile?.role);
  const canViewAll = isStaffRole(profile?.role);
  const isSocio = profile?.role === 'socio';
  const [inscripciones, setInscripciones] = useState<Inscripcion[]>([]);
  const [actividades, setActividades] = useState<Actividad[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    const constraints = canViewAll
      ? [orderBy('fechaInscripcion', 'desc')]
      : [where('socioUid', '==', profile.uid)];
    const actConstraints = isSocio
      ? [where('estado', '==', 'publicada'), orderBy('fechaInicio', 'desc'), limit(100)]
      : [orderBy('fechaInicio', 'desc'), limit(200)];
    const u1 = subscribeCollection<Inscripcion>('inscripciones', setInscripciones, undefined, constraints);
    const u2 = subscribeCollection<Actividad>('actividades', setActividades, undefined, actConstraints);
    return () => {
      u1();
      u2();
    };
  }, [profile, canViewAll, isSocio]);

  const actividadMap = useMemo(() => {
    const map = new Map<string, Actividad>();
    actividades.forEach((a) => map.set(a.id, a));
    return map;
  }, [actividades]);

  const handleCancel = async (ins: Inscripcion) => {
    if (!auditActor) return;
    if (!isStaff && ins.socioUid !== profile?.uid) return;
    setActionError(null);
    try {
      await updateDocument(
        'inscripciones',
        ins.id,
        { estado: 'cancelada' },
        {
          actor: auditActor,
          modulo: 'inscripciones',
          detalle: `Cancelada inscripción de ${ins.socioNombre} en "${ins.actividadTitulo}"`,
        }
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'No se pudo cancelar la inscripción.');
    }
  };

  const handleTogglePago = async (ins: Inscripcion) => {
    if (!auditActor || !isStaff) return;
    setActionError(null);
    try {
      await updateDocument(
        'inscripciones',
        ins.id,
        { pagado: !ins.pagado },
        {
          actor: auditActor,
          modulo: 'inscripciones',
          detalle: `Marcado pago=${!ins.pagado} para ${ins.socioNombre} en "${ins.actividadTitulo}"`,
        }
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'No se pudo actualizar el estado de pago.');
    }
  };

  const handleDelete = async (ins: Inscripcion) => {
    if (
      !auditActor ||
      !canDelete('inscripciones') ||
      !window.confirm(`¿Eliminar definitivamente la inscripción de ${ins.socioNombre}?`)
    ) {
      return;
    }
    setActionError(null);
    try {
      await removeDocument('inscripciones', ins.id, {
        actor: auditActor,
        modulo: 'inscripciones',
        detalle: `Eliminada inscripción de ${ins.socioNombre} en "${ins.actividadTitulo}"`,
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'No se pudo eliminar la inscripción.');
    }
  };

  return (
    <div>
      <PageHeader
        title="Inscripciones a Actividades"
        subtitle={
          isStaff
            ? 'Control de plazas, lista de espera, pagos y cancelaciones'
            : canViewAll
              ? 'Consulta de todas las inscripciones (solo lectura)'
              : 'Consulta y cancelación de tus inscripciones'
        }
      />

      {actionError && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {actionError}
        </div>
      )}

      {inscripciones.length === 0 ? (
        <EmptyState
          title="Sin inscripciones"
          description="No existen inscripciones registradas todavía."
          icon={<ClipboardCheck className="h-6 w-6" />}
        />
      ) : (
        <div className="card-elegant overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-earth-200 bg-earth-100/60 text-xs uppercase tracking-wider text-forest-800">
                <tr>
                  <th className="px-4 py-3">Actividad</th>
                  <th className="px-4 py-3">Socio</th>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Importe</th>
                  <th className="px-4 py-3">Pago</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-earth-200/70">
                {inscripciones.map((ins) => (
                  <tr key={ins.id} className="hover:bg-earth-50/70">
                    <td className="px-4 py-3 font-medium text-forest-950">{ins.actividadTitulo}</td>
                    <td className="px-4 py-3 text-earth-800">{ins.socioNombre}</td>
                    <td className="px-4 py-3 text-earth-700">{formatDate(ins.fechaInscripcion)}</td>
                    <td className="px-4 py-3 font-medium text-forest-900">
                      {formatCurrency(ins.importe)}
                    </td>
                    <td className="px-4 py-3">
                      {isStaff ? (
                        <button
                          type="button"
                          onClick={() => handleTogglePago(ins)}
                          className="text-xs font-semibold text-forest-700 hover:underline"
                        >
                          {ins.pagado ? 'Pagado' : 'Pendiente (marcar)'}
                        </button>
                      ) : (
                        <span className="text-xs text-earth-700">
                          {ins.pagado ? 'Pagado' : 'Pendiente'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={ins.estado} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {actividadMap.get(ins.actividadId) && ins.estado !== 'cancelada' && (
                          <>
                            <a
                              href={buildGoogleCalendarUrl({
                                title: ins.actividadTitulo,
                                description: actividadMap.get(ins.actividadId)?.descripcion,
                                location: actividadMap.get(ins.actividadId)?.ubicacion,
                                startIso: actividadMap.get(ins.actividadId)!.fechaInicio,
                                endIso: actividadMap.get(ins.actividadId)?.fechaFin,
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
                              onClick={() => {
                                const act = actividadMap.get(ins.actividadId)!;
                                downloadIcsEvent({
                                  title: ins.actividadTitulo,
                                  description: act.descripcion,
                                  location: act.ubicacion,
                                  startIso: act.fechaInicio,
                                  endIso: act.fechaFin,
                                });
                              }}
                              className="rounded-lg p-1.5 text-earth-700 hover:bg-earth-100"
                              title="Descargar archivo .ics para móvil/Outlook"
                            >
                              <Download className="h-4 w-4" />
                            </button>
                          </>
                        )}
                        {(isStaff || (isSocio && ins.socioUid === profile?.uid)) &&
                          ins.estado !== 'cancelada' && (
                            <button
                              type="button"
                              onClick={() => handleCancel(ins)}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-earth-700 hover:bg-red-50 hover:text-red-700"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Cancelar
                            </button>
                          )}
                        {canDelete('inscripciones') && (
                          <button
                            type="button"
                            onClick={() => handleDelete(ins)}
                            className="rounded-lg p-1.5 text-earth-700 hover:bg-red-50 hover:text-red-700"
                            title="Eliminar inscripción"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
