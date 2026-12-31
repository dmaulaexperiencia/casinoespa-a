import React, { useEffect, useMemo, useState } from 'react';
import { Calendar as CalendarIcon, Edit3, MapPin, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  createDocument,
  limit,
  orderBy,
  removeDocument,
  subscribeCollection,
  updateDocument,
  where,
} from '../services/firestoreService';
import type { EventoCalendario } from '../types/domain';
import {
  EmptyState,
  formatDateTime,
  isUpcomingOrOngoing,
  Modal,
  PageHeader,
  StatusBadge,
} from '../components/ui';

function toDateTimeInput(val?: unknown): string {
  if (!val) return new Date().toISOString().slice(0, 16);
  if (typeof val === 'string') {
    return val.length === 10 ? `${val}T19:00` : val.slice(0, 16);
  }
  return new Date().toISOString().slice(0, 16);
}

const DEFAULT_FORM: Omit<EventoCalendario, 'id'> = {
  titulo: '',
  descripcion: '',
  fechaInicio: new Date().toISOString().slice(0, 16),
  fechaFin: new Date().toISOString().slice(0, 16),
  ubicacion: 'Salón Noble — Casino España',
  tipo: 'social',
  visibilidad: 'socios',
};

export function CalendarioPage() {
  const { profile, canWrite, canDelete, auditActor } = useAuth();
  const canSeeJunta =
    profile?.role === 'admin' || profile?.role === 'secretario' || profile?.role === 'tesorero';

  const [eventos, setEventos] = useState<EventoCalendario[]>([]);
  const [mostrarPasados, setMostrarPasados] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<EventoCalendario, 'id'>>(DEFAULT_FORM);

  useEffect(() => {
    const constraints = canSeeJunta
      ? [orderBy('fechaInicio', 'asc'), limit(200)]
      : [where('visibilidad', '==', 'socios'), orderBy('fechaInicio', 'asc'), limit(120)];
    return subscribeCollection<EventoCalendario>('calendario', setEventos, undefined, constraints);
  }, [canSeeJunta]);

  const visibleEventos = useMemo(() => {
    const byRole = canSeeJunta
      ? eventos
      : eventos.filter((e) => e.visibilidad === 'socios');
    if (mostrarPasados) return byRole;
    return byRole.filter((e) => isUpcomingOrOngoing(e.fechaInicio, e.fechaFin));
  }, [eventos, canSeeJunta, mostrarPasados]);

  const openCreate = () => {
    setEditingId(null);
    setForm(DEFAULT_FORM);
    setModalOpen(true);
  };

  const openEdit = (ev: EventoCalendario) => {
    setEditingId(ev.id);
    setForm({
      titulo: ev.titulo,
      descripcion: ev.descripcion,
      fechaInicio: toDateTimeInput(ev.fechaInicio),
      fechaFin: toDateTimeInput(ev.fechaFin || ev.fechaInicio),
      ubicacion: ev.ubicacion,
      tipo: ev.tipo,
      visibilidad: ev.visibilidad,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auditActor) return;
    if (editingId) {
      await updateDocument('calendario', editingId, form, {
        actor: auditActor,
        modulo: 'calendario',
        detalle: `Actualizado evento "${form.titulo}"`,
      });
    } else {
      await createDocument('calendario', form, {
        actor: auditActor,
        modulo: 'calendario',
        detalle: `Programado evento "${form.titulo}"`,
      });
    }
    setModalOpen(false);
    setForm(DEFAULT_FORM);
  };

  const handleDelete = async (ev: EventoCalendario) => {
    if (!auditActor || !window.confirm(`¿Eliminar el evento "${ev.titulo}"?`)) return;
    await removeDocument('calendario', ev.id, {
      actor: auditActor,
      modulo: 'calendario',
      detalle: `Eliminado evento "${ev.titulo}"`,
    });
  };

  return (
    <div>
      <PageHeader
        title="Calendario Institucional"
        subtitle="Agenda de actos sociales, culturales y convocatorias de Junta"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMostrarPasados((v) => !v)}
              className="btn-secondary text-xs"
            >
              {mostrarPasados ? 'Ocultar pasados' : 'Ver historial pasado'}
            </button>
            {canWrite('calendario') && (
              <button type="button" onClick={openCreate} className="btn-primary">
                <Plus className="h-4 w-4" />
                Nuevo evento
              </button>
            )}
          </div>
        }
      />

      {visibleEventos.length === 0 ? (
        <EmptyState
          title="Sin eventos próximos"
          description="No hay eventos próximos programados por el momento."
          icon={<CalendarIcon className="h-6 w-6" />}
        />
      ) : (
        <div className="space-y-4">
          {visibleEventos.map((ev) => (
            <div
              key={ev.id}
              className="card-elegant flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={ev.tipo} />
                  {ev.visibilidad === 'junta' && (
                    <span className="rounded-full bg-forest-900 px-2.5 py-0.5 text-[11px] font-semibold text-earth-100">
                      Solo Junta
                    </span>
                  )}
                  <span className="text-xs font-medium text-earth-700">
                    {formatDateTime(ev.fechaInicio)}
                    {ev.fechaFin && ev.fechaFin !== ev.fechaInicio
                      ? ` – ${formatDateTime(ev.fechaFin)}`
                      : ''}
                  </span>
                </div>
                <h3 className="font-display text-2xl font-semibold text-forest-950">
                  {ev.titulo}
                </h3>
                <p className="text-sm text-earth-800">{ev.descripcion}</p>
                <p className="flex items-center gap-1.5 text-xs text-forest-700">
                  <MapPin className="h-3.5 w-3.5" />
                  {ev.ubicacion}
                </p>
              </div>
              <div className="flex items-center gap-1 self-start sm:self-center">
                {canWrite('calendario') && (
                  <button
                    type="button"
                    onClick={() => openEdit(ev)}
                    className="rounded-xl p-2 text-forest-700 hover:bg-forest-100"
                    title="Editar evento"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                )}
                {canDelete('calendario') && (
                  <button
                    type="button"
                    onClick={() => handleDelete(ev)}
                    className="rounded-xl p-2 text-earth-700 hover:bg-red-50 hover:text-red-700"
                    title="Eliminar evento"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Editar evento' : 'Programar evento'}
      >
        <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label-field">Título del evento</label>
            <input
              required
              value={form.titulo}
              onChange={(e) => setForm({ ...form, titulo: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Inicio</label>
            <input
              type="datetime-local"
              required
              value={form.fechaInicio}
              onChange={(e) => setForm({ ...form, fechaInicio: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Fin</label>
            <input
              type="datetime-local"
              required
              value={form.fechaFin}
              onChange={(e) => setForm({ ...form, fechaFin: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Tipo</label>
            <select
              value={form.tipo}
              onChange={(e) =>
                setForm({ ...form, tipo: e.target.value as EventoCalendario['tipo'] })
              }
              className="input-field"
            >
              <option value="social">Social</option>
              <option value="cultural">Cultural</option>
              <option value="institucional">Institucional</option>
              <option value="junta">Junta Directiva</option>
            </select>
          </div>
          <div>
            <label className="label-field">Visibilidad</label>
            <select
              value={form.visibilidad}
              onChange={(e) =>
                setForm({
                  ...form,
                  visibilidad: e.target.value as EventoCalendario['visibilidad'],
                })
              }
              className="input-field"
            >
              <option value="socios">Todos los socios</option>
              <option value="junta">Solo Junta</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label-field">Ubicación</label>
            <input
              required
              value={form.ubicacion}
              onChange={(e) => setForm({ ...form, ubicacion: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label-field">Descripción</label>
            <textarea
              rows={3}
              required
              value={form.descripcion}
              onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" className="btn-primary">
              {editingId ? 'Guardar cambios' : 'Guardar evento'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
