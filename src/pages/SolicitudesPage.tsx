import React, { useEffect, useState } from 'react';
import { BellRing, CheckCircle2, Mail, Plus, Settings, Trash2, UserPlus, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  createDocument,
  orderBy,
  removeDocument,
  subscribeCollection,
  updateDocument,
  where,
} from '../services/firestoreService';
import {
  buildMailtoSolicitud,
  DEFAULT_NOTIFICACIONES_CONFIG,
  loadNotificacionesConfig,
  saveNotificacionesConfig,
  sendSolicitudEmailNotification,
  type NotificacionesConfig,
} from '../services/notificationService';
import type { CategoriaDinamica, Socio, SolicitudAlta } from '../types/domain';
import { EmptyState, formatDate, Modal, PageHeader, StatusBadge } from '../components/ui';

export function SolicitudesPage() {
  const { profile, canWrite, canDelete, auditActor } = useAuth();
  const isStaff = profile?.role === 'admin' || profile?.role === 'secretario';

  const [solicitudes, setSolicitudes] = useState<SolicitudAlta[]>([]);
  const [categorias, setCategorias] = useState<CategoriaDinamica[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [notifConfig, setNotifConfig] = useState<NotificacionesConfig>(DEFAULT_NOTIFICACIONES_CONFIG);
  const [destinatariosText, setDestinatariosText] = useState('');
  const [savingNotif, setSavingNotif] = useState(false);

  const [form, setForm] = useState({
    nombre: '',
    apellidos: '',
    dni: '',
    email: profile?.email || '',
    telefono: '',
    direccion: '',
    categoriaId: '',
    motivo: '',
  });

  useEffect(() => {
    if (!profile) return;
    const constraints = isStaff
      ? [orderBy('fechaSolicitud', 'desc')]
      : [where('solicitanteUid', '==', profile.uid)];

    const u1 = subscribeCollection<SolicitudAlta>('solicitudes', setSolicitudes, undefined, constraints);
    const u2 = subscribeCollection<CategoriaDinamica>('categorias', (cats) =>
      setCategorias(cats.filter((c) => c.ambito === 'socios' && c.activa))
    );
    if (isStaff) {
      loadNotificacionesConfig().then((cfg) => {
        setNotifConfig(cfg);
        setDestinatariosText(cfg.destinatarios.join(', '));
      });
    }
    return () => {
      u1();
      u2();
    };
  }, [profile, isStaff]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !auditActor) return;
    const nueva = {
      ...form,
      solicitanteUid: profile.uid,
      estado: 'pendiente' as const,
      fechaSolicitud: new Date().toISOString(),
    };
    await createDocument('solicitudes', nueva, {
      actor: auditActor,
      modulo: 'solicitudes',
      detalle: `Nueva solicitud de alta de ${form.nombre} ${form.apellidos}`,
    });
    await sendSolicitudEmailNotification(nueva);
    setModalOpen(false);
  };

  const handleMarkAvisado = async (sol: SolicitudAlta) => {
    if (!auditActor || !isStaff) return;
    await updateDocument(
      'solicitudes',
      sol.id,
      {
        estado: 'avisado',
        revisadoPorUid: auditActor.uid,
        fechaRevision: new Date().toISOString(),
      },
      {
        actor: auditActor,
        modulo: 'solicitudes',
        detalle: `Marcada como avisada solicitud de ${sol.nombre} ${sol.apellidos}`,
      }
    );
  };

  const handleApprove = async (sol: SolicitudAlta) => {
    if (!auditActor || !isStaff) return;
    const numeroSocio = `CE-${Math.floor(1000 + Math.random() * 9000)}`;
    const socioData: Omit<Socio, 'id'> = {
      numeroSocio,
      ...(sol.solicitanteUid && sol.solicitanteUid !== 'publico'
        ? { uid: sol.solicitanteUid }
        : {}),
      nombre: sol.nombre,
      apellidos: sol.apellidos,
      dni: sol.dni,
      email: sol.email,
      telefono: sol.telefono,
      direccion: sol.direccion,
      categoriaId: sol.categoriaId,
      cuotaMensual: 10,
      estado: 'activo',
      fechaAlta: new Date().toISOString().slice(0, 10),
    };
    await createDocument('socios', socioData, {
      actor: auditActor,
      modulo: 'socios',
      detalle: `Alta automática desde solicitud de ${sol.nombre} ${sol.apellidos}`,
    });
    await updateDocument(
      'solicitudes',
      sol.id,
      {
        estado: 'aprobada',
        revisadoPorUid: auditActor.uid,
        fechaRevision: new Date().toISOString(),
      },
      {
        actor: auditActor,
        modulo: 'solicitudes',
        accion: 'aprobar',
        detalle: `Aprobada solicitud de ${sol.nombre} ${sol.apellidos}`,
      }
    );
  };

  const handleReject = async (sol: SolicitudAlta) => {
    if (!auditActor || !isStaff) return;
    const obs = window.prompt('Motivo del rechazo (opcional):') || '';
    await updateDocument(
      'solicitudes',
      sol.id,
      {
        estado: 'rechazada',
        revisadoPorUid: auditActor.uid,
        fechaRevision: new Date().toISOString(),
        observacionesRevision: obs,
      },
      {
        actor: auditActor,
        modulo: 'solicitudes',
        accion: 'rechazar',
        detalle: `Rechazada solicitud de ${sol.nombre} ${sol.apellidos}`,
      }
    );
  };

  const handleDelete = async (sol: SolicitudAlta) => {
    if (
      !auditActor ||
      !window.confirm(`¿Eliminar definitivamente la solicitud de ${sol.nombre} ${sol.apellidos}?`)
    ) {
      return;
    }
    await removeDocument('solicitudes', sol.id, {
      actor: auditActor,
      modulo: 'solicitudes',
      detalle: `Eliminada solicitud de ${sol.nombre} ${sol.apellidos}`,
    });
  };

  const handleSaveNotif = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isStaff) return;
    setSavingNotif(true);
    try {
      const destinatarios = destinatariosText
        .split(/[,;\n]+/)
        .map((s) => s.trim())
        .filter((s) => s.includes('@'));
      const updated: NotificacionesConfig = {
        ...notifConfig,
        destinatarios,
      };
      await saveNotificacionesConfig(updated);
      setNotifConfig(updated);
      setNotifModalOpen(false);
    } finally {
      setSavingNotif(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Solicitudes de Alta"
        subtitle="Tramitación (Pendiente → Avisado → Aprobada) y avisos por correo"
        actions={
          <div className="flex flex-wrap gap-2">
            {isStaff && (
              <button
                type="button"
                onClick={() => setNotifModalOpen(true)}
                className="btn-secondary"
              >
                <Settings className="h-4 w-4" />
                Avisos por email ({notifConfig.destinatarios.length})
              </button>
            )}
            {canWrite('solicitudes') && (
              <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
                <Plus className="h-4 w-4" />
                Nueva solicitud
              </button>
            )}
          </div>
        }
      />

      {solicitudes.length === 0 ? (
        <EmptyState
          title="No hay solicitudes"
          description="Cuando se registren solicitudes de alta aparecerán aquí para su tramitación."
          icon={<UserPlus className="h-6 w-6" />}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {solicitudes.map((sol) => (
            <div key={sol.id} className="card-elegant p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-semibold text-forest-950">
                    {sol.nombre} {sol.apellidos}
                  </h3>
                  <p className="text-xs text-earth-700">
                    DNI {sol.dni} · {sol.email} · {sol.telefono}
                  </p>
                </div>
                <StatusBadge status={sol.estado} />
              </div>

              {sol.motivo && (
                <p className="mt-3 rounded-xl bg-earth-50 p-3 text-xs text-forest-900">
                  {sol.motivo}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-earth-200 pt-3 text-xs text-earth-700">
                <span>Solicitado el {formatDate(sol.fechaSolicitud)}</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {isStaff && (sol.estado === 'pendiente' || sol.estado === 'avisado') && (
                    <>
                      <a
                        href={buildMailtoSolicitud(notifConfig.destinatarios, sol)}
                        onClick={() => {
                          if (sol.estado === 'pendiente') {
                            handleMarkAvisado(sol);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-earth-300 bg-earth-50 px-2.5 py-1.5 font-semibold text-forest-900 hover:bg-earth-100"
                        title="Enviar aviso por correo y marcar como avisado"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        Enviar email
                      </a>
                      {sol.estado === 'pendiente' && (
                        <button
                          type="button"
                          onClick={() => handleMarkAvisado(sol)}
                          className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1.5 font-semibold text-white hover:bg-amber-700"
                        >
                          <BellRing className="h-3.5 w-3.5" />
                          Marcar avisado
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleApprove(sol)}
                        className="inline-flex items-center gap-1 rounded-lg bg-forest-700 px-2.5 py-1.5 font-semibold text-white hover:bg-forest-800"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Aprobar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReject(sol)}
                        className="inline-flex items-center gap-1 rounded-lg bg-earth-700 px-2.5 py-1.5 font-semibold text-white hover:bg-earth-800"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Rechazar
                      </button>
                    </>
                  )}
                  {canDelete('solicitudes') && (
                    <button
                      type="button"
                      onClick={() => handleDelete(sol)}
                      className="rounded-lg p-1.5 text-earth-700 hover:bg-red-50 hover:text-red-700"
                      title="Eliminar solicitud"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal nueva solicitud */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Nueva solicitud de alta">
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-field">Nombre</label>
            <input
              required
              value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Apellidos</label>
            <input
              required
              value={form.apellidos}
              onChange={(e) => setForm({ ...form, apellidos: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">DNI / NIE</label>
            <input
              required
              value={form.dni}
              onChange={(e) => setForm({ ...form, dni: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Correo</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Teléfono</label>
            <input
              required
              value={form.telefono}
              onChange={(e) => setForm({ ...form, telefono: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Categoría solicitada</label>
            <select
              value={form.categoriaId}
              onChange={(e) => setForm({ ...form, categoriaId: e.target.value })}
              className="input-field"
            >
              <option value="">General</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label-field">Dirección</label>
            <input
              required
              value={form.direccion}
              onChange={(e) => setForm({ ...form, direccion: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label-field">Observaciones / Presentación</label>
            <textarea
              rows={3}
              value={form.motivo}
              onChange={(e) => setForm({ ...form, motivo: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" className="btn-primary">
              Enviar solicitud
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal configuración de avisos por email */}
      <Modal
        open={notifModalOpen}
        onClose={() => setNotifModalOpen(false)}
        title="Configurar avisos por correo"
      >
        <form onSubmit={handleSaveNotif} className="space-y-4">
          <div>
            <label className="label-field">
              Correos destinatarios (separados por comas)
            </label>
            <textarea
              rows={2}
              value={destinatariosText}
              onChange={(e) => setDestinatariosText(e.target.value)}
              placeholder="secretaria@casinoespana.es, junta@casinoespana.es"
              className="input-field"
            />
            <p className="mt-1 text-xs text-earth-700">
              Se usarán tanto para el envío automático como para el botón «Enviar email» de cada solicitud.
            </p>
          </div>

          <div className="rounded-2xl border border-earth-200 bg-earth-50 p-4 space-y-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-forest-950">
              <input
                type="checkbox"
                checked={notifConfig.activo}
                onChange={(e) =>
                  setNotifConfig({ ...notifConfig, activo: e.target.checked })
                }
                className="h-4 w-4 rounded border-earth-300 text-forest-700"
              />
              Activar envío automático inmediato con EmailJS (gratuito en plan Spark)
            </label>
            <p className="text-xs text-earth-700">
              Si activas esta opción, al enviarse una solicitud desde la web pública se mandará el correo automáticamente sin intervención manual.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="label-field">Service ID</label>
                <input
                  value={notifConfig.emailjsServiceId || ''}
                  onChange={(e) =>
                    setNotifConfig({ ...notifConfig, emailjsServiceId: e.target.value })
                  }
                  placeholder="service_..."
                  className="input-field text-xs"
                />
              </div>
              <div>
                <label className="label-field">Template ID</label>
                <input
                  value={notifConfig.emailjsTemplateId || ''}
                  onChange={(e) =>
                    setNotifConfig({ ...notifConfig, emailjsTemplateId: e.target.value })
                  }
                  placeholder="template_..."
                  className="input-field text-xs"
                />
              </div>
              <div>
                <label className="label-field">Public Key</label>
                <input
                  value={notifConfig.emailjsPublicKey || ''}
                  onChange={(e) =>
                    setNotifConfig({ ...notifConfig, emailjsPublicKey: e.target.value })
                  }
                  placeholder="public_..."
                  className="input-field text-xs"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNotifModalOpen(false)}
              className="btn-secondary"
            >
              Cancelar
            </button>
            <button type="submit" disabled={savingNotif} className="btn-primary">
              {savingNotif ? 'Guardando...' : 'Guardar configuración'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
