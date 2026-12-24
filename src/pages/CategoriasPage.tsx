import React, { useEffect, useState } from 'react';
import { FolderKanban, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  createDocument,
  orderBy,
  removeDocument,
  subscribeCollection,
  updateDocument,
} from '../services/firestoreService';
import type { CategoriaAmbito, CategoriaDinamica } from '../types/domain';
import { EmptyState, Modal, PageHeader, StatusBadge } from '../components/ui';

const AMBITOS: { value: CategoriaAmbito; label: string }[] = [
  { value: 'socios', label: 'Socios' },
  { value: 'actividades', label: 'Actividades' },
  { value: 'ingresos', label: 'Ingresos' },
  { value: 'gastos', label: 'Gastos' },
  { value: 'documentacion', label: 'Documentación' },
];

export function CategoriasPage() {
  const { canWrite, canDelete, auditActor } = useAuth();
  const [categorias, setCategorias] = useState<CategoriaDinamica[]>([]);
  const [ambitoFilter, setAmbitoFilter] = useState<string>('todos');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Omit<CategoriaDinamica, 'id'>>({
    nombre: '',
    ambito: 'actividades',
    color: '#3b6448',
    descripcion: '',
    activa: true,
    orden: 1,
  });

  useEffect(() => {
    return subscribeCollection<CategoriaDinamica>('categorias', setCategorias, undefined, [
      orderBy('orden'),
    ]);
  }, []);

  const filtered = categorias.filter(
    (c) => ambitoFilter === 'todos' || c.ambito === ambitoFilter
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auditActor) return;
    await createDocument('categorias', form, {
      actor: auditActor,
      modulo: 'categorias',
      detalle: `Creada categoría "${form.nombre}" en ámbito ${form.ambito}`,
    });
    setModalOpen(false);
    setForm({ ...form, nombre: '', descripcion: '' });
  };

  const toggleActiva = async (cat: CategoriaDinamica) => {
    if (!auditActor || !canWrite('categorias')) return;
    await updateDocument(
      'categorias',
      cat.id,
      { activa: !cat.activa },
      {
        actor: auditActor,
        modulo: 'categorias',
        detalle: `${!cat.activa ? 'Activada' : 'Desactivada'} categoría ${cat.nombre}`,
      }
    );
  };

  const handleDelete = async (cat: CategoriaDinamica) => {
    if (!auditActor || !window.confirm(`¿Eliminar la categoría "${cat.nombre}"?`)) return;
    await removeDocument('categorias', cat.id, {
      actor: auditActor,
      modulo: 'categorias',
      detalle: `Eliminada categoría ${cat.nombre}`,
    });
  };

  return (
    <div>
      <PageHeader
        title="Categorías Dinámicas"
        subtitle="Clasificación transversal para socios, actividades, contabilidad y archivo"
        actions={
          canWrite('categorias') && (
            <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
              <Plus className="h-4 w-4" />
              Nueva categoría
            </button>
          )
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setAmbitoFilter('todos')}
          className={ambitoFilter === 'todos' ? 'btn-primary py-1.5 text-xs' : 'btn-secondary py-1.5 text-xs'}
        >
          Todas
        </button>
        {AMBITOS.map((a) => (
          <button
            key={a.value}
            type="button"
            onClick={() => setAmbitoFilter(a.value)}
            className={ambitoFilter === a.value ? 'btn-primary py-1.5 text-xs' : 'btn-secondary py-1.5 text-xs'}
          >
            {a.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Sin categorías definidas"
          description="Crea categorías para organizar socios, ingresos, gastos, actividades y documentos."
          icon={<FolderKanban className="h-6 w-6" />}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((cat) => (
            <div key={cat.id} className="card-elegant p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-4 w-4 rounded-full border border-black/10"
                    style={{ backgroundColor: cat.color }}
                  />
                  <h3 className="font-display text-xl font-semibold text-forest-950">
                    {cat.nombre}
                  </h3>
                </div>
                <StatusBadge
                  status={cat.activa ? 'activo' : 'inactivo'}
                  label={cat.activa ? 'Activa' : 'Inactiva'}
                />
              </div>
              <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-earth-700">
                Ámbito: {cat.ambito}
              </p>
              {cat.descripcion && (
                <p className="mt-2 text-sm text-earth-800">{cat.descripcion}</p>
              )}
              {(canWrite('categorias') || canDelete('categorias')) && (
                <div className="mt-4 flex items-center justify-between border-t border-earth-200 pt-3">
                  {canWrite('categorias') && (
                    <button
                      type="button"
                      onClick={() => toggleActiva(cat)}
                      className="text-xs font-semibold text-forest-700 hover:underline"
                    >
                      {cat.activa ? 'Desactivar' : 'Activar'}
                    </button>
                  )}
                  {canDelete('categorias') && (
                    <button
                      type="button"
                      onClick={() => handleDelete(cat)}
                      className="rounded-lg p-1 text-earth-700 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Nueva categoría">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="label-field">Nombre</label>
            <input
              required
              value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-field">Ámbito</label>
              <select
                value={form.ambito}
                onChange={(e) => setForm({ ...form, ambito: e.target.value as CategoriaAmbito })}
                className="input-field"
              >
                {AMBITOS.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-field">Color identificador</label>
              <input
                type="color"
                value={form.color}
                onChange={(e) => setForm({ ...form, color: e.target.value })}
                className="h-10 w-full cursor-pointer rounded-xl border border-earth-300 bg-white p-1"
              />
            </div>
          </div>
          <div>
            <label className="label-field">Descripción</label>
            <input
              value={form.descripcion || ''}
              onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" className="btn-primary">
              Guardar
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
