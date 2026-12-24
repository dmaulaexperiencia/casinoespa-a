import React, { useEffect, useState } from 'react';
import { Award, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  createDocument,
  orderBy,
  removeDocument,
  subscribeCollection,
  updateDocument,
} from '../services/firestoreService';
import type { Subvencion } from '../types/domain';
import { EmptyState, formatCurrency, formatDate, Modal, PageHeader, StatusBadge } from '../components/ui';

export function SubvencionesPage() {
  const { canWrite, canDelete, auditActor } = useAuth();
  const [subvenciones, setSubvenciones] = useState<Subvencion[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Omit<Subvencion, 'id'>>({
    titulo: '',
    organismo: '',
    expediente: '',
    importeSolicitado: 0,
    importeConcedido: 0,
    estado: 'solicitada',
    fechaSolicitud: new Date().toISOString().slice(0, 10),
    fechaJustificacionLimite: '',
    notas: '',
  });

  useEffect(() => {
    return subscribeCollection<Subvencion>('subvenciones', setSubvenciones, undefined, [
      orderBy('fechaSolicitud', 'desc'),
    ]);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auditActor) return;
    await createDocument('subvenciones', form, {
      actor: auditActor,
      modulo: 'subvenciones',
      detalle: `Registrada subvención "${form.titulo}" (${form.organismo})`,
    });
    setModalOpen(false);
  };

  const handleStatusChange = async (sub: Subvencion, estado: Subvencion['estado']) => {
    if (!auditActor || !canWrite('subvenciones')) return;
    await updateDocument(
      'subvenciones',
      sub.id,
      { estado },
      {
        actor: auditActor,
        modulo: 'subvenciones',
        detalle: `Subvención "${sub.titulo}" actualizada a estado ${estado}`,
      }
    );
  };

  const handleDelete = async (sub: Subvencion) => {
    if (!auditActor || !window.confirm(`¿Eliminar la subvención "${sub.titulo}"?`)) return;
    await removeDocument('subvenciones', sub.id, {
      actor: auditActor,
      modulo: 'subvenciones',
      detalle: `Eliminada subvención "${sub.titulo}"`,
    });
  };

  return (
    <div>
      <PageHeader
        title="Subvenciones y Ayudas"
        subtitle="Seguimiento de convocatorias públicas, expedientes y plazos de justificación"
        actions={
          canWrite('subvenciones') && (
            <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
              <Plus className="h-4 w-4" />
              Nueva subvención
            </button>
          )
        }
      />

      {subvenciones.length === 0 ? (
        <EmptyState
          title="Sin subvenciones"
          description="Registra aquí las ayudas institucionales solicitadas o concedidas."
          icon={<Award className="h-6 w-6" />}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {subvenciones.map((s) => (
            <div key={s.id} className="card-elegant p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-2xl font-semibold text-forest-950">
                    {s.titulo}
                  </h3>
                  <p className="text-xs text-earth-700">
                    {s.organismo} · Exp. {s.expediente}
                  </p>
                </div>
                <StatusBadge status={s.estado} />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-earth-50 p-3 text-sm">
                <div>
                  <p className="text-xs text-earth-700">Solicitado</p>
                  <p className="font-semibold text-forest-950">
                    {formatCurrency(s.importeSolicitado)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-earth-700">Concedido</p>
                  <p className="font-semibold text-forest-700">
                    {formatCurrency(s.importeConcedido)}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-earth-200 pt-3 text-xs text-earth-700">
                <span>Solicitud: {formatDate(s.fechaSolicitud)}</span>
                <div className="flex items-center gap-2">
                  {canWrite('subvenciones') && (
                    <select
                      value={s.estado}
                      onChange={(e) => handleStatusChange(s, e.target.value as Subvencion['estado'])}
                      className="input-field py-1 text-xs"
                    >
                      <option value="en_estudio">En estudio</option>
                      <option value="solicitada">Solicitada</option>
                      <option value="concedida">Concedida</option>
                      <option value="justificada">Justificada</option>
                      <option value="denegada">Denegada</option>
                    </select>
                  )}
                  {canDelete('subvenciones') && (
                    <button
                      type="button"
                      onClick={() => handleDelete(s)}
                      className="rounded-lg p-1.5 text-earth-700 hover:bg-red-50 hover:text-red-700"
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Nueva subvención">
        <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label-field">Título de la convocatoria</label>
            <input
              required
              value={form.titulo}
              onChange={(e) => setForm({ ...form, titulo: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Organismo</label>
            <input
              required
              value={form.organismo}
              onChange={(e) => setForm({ ...form, organismo: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Nº Expediente</label>
            <input
              required
              value={form.expediente}
              onChange={(e) => setForm({ ...form, expediente: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Importe solicitado (€)</label>
            <input
              type="number"
              min={0}
              step="0.01"
              required
              value={form.importeSolicitado}
              onChange={(e) => setForm({ ...form, importeSolicitado: Number(e.target.value) })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Importe concedido (€)</label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={form.importeConcedido}
              onChange={(e) => setForm({ ...form, importeConcedido: Number(e.target.value) })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Fecha solicitud</label>
            <input
              type="date"
              required
              value={form.fechaSolicitud}
              onChange={(e) => setForm({ ...form, fechaSolicitud: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Límite justificación</label>
            <input
              type="date"
              value={form.fechaJustificacionLimite || ''}
              onChange={(e) => setForm({ ...form, fechaJustificacionLimite: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" className="btn-primary">
              Guardar subvención
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
