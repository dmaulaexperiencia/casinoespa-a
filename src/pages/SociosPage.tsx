import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Trash2, Edit3, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  createDocument,
  orderBy,
  removeDocument,
  subscribeCollection,
  updateDocument,
} from '../services/firestoreService';
import type { CategoriaDinamica, Socio } from '../types/domain';
import { EmptyState, formatCurrency, formatDate, Modal, PageHeader, StatusBadge } from '../components/ui';

const EMPTY_FORM: Omit<Socio, 'id'> = {
  numeroSocio: '',
  nombre: '',
  apellidos: '',
  dni: '',
  email: '',
  telefono: '',
  direccion: '',
  categoriaId: '',
  cuotaMensual: 25,
  estado: 'activo',
  fechaAlta: new Date().toISOString().slice(0, 10),
  iban: '',
  notas: '',
};

export function SociosPage() {
  const { canWrite, canDelete, auditActor } = useAuth();
  const [socios, setSocios] = useState<Socio[]>([]);
  const [categorias, setCategorias] = useState<CategoriaDinamica[]>([]);
  const [search, setSearch] = useState('');
  const [estadoFilter, setEstadoFilter] = useState<string>('todos');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Socio, 'id'>>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const u1 = subscribeCollection<Socio>('socios', setSocios, undefined, [orderBy('apellidos')]);
    const u2 = subscribeCollection<CategoriaDinamica>('categorias', (cats) =>
      setCategorias(cats.filter((c) => c.ambito === 'socios' && c.activa))
    );
    return () => {
      u1();
      u2();
    };
  }, []);

  const catMap = useMemo(() => {
    const map = new Map<string, string>();
    categorias.forEach((c) => map.set(c.id, c.nombre));
    return map;
  }, [categorias]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return socios.filter((s) => {
      const matchesEstado = estadoFilter === 'todos' || s.estado === estadoFilter;
      const matchesQuery =
        !q ||
        `${s.nombre} ${s.apellidos}`.toLowerCase().includes(q) ||
        s.dni.toLowerCase().includes(q) ||
        s.numeroSocio.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q);
      return matchesEstado && matchesQuery;
    });
  }, [socios, search, estadoFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, categoriaId: categorias[0]?.id ?? '' });
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (socio: Socio) => {
    setEditingId(socio.id);
    const { id: _id, ...rest } = socio;
    setForm(rest);
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auditActor) return;
    setError(null);
    try {
      if (editingId) {
        await updateDocument('socios', editingId, form, {
          actor: auditActor,
          modulo: 'socios',
          detalle: `Actualizado socio ${form.nombre} ${form.apellidos} (${form.numeroSocio})`,
        });
      } else {
        await createDocument('socios', form, {
          actor: auditActor,
          modulo: 'socios',
          detalle: `Alta de socio ${form.nombre} ${form.apellidos} (${form.numeroSocio})`,
        });
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar el socio.');
    }
  };

  const handleDelete = async (socio: Socio) => {
    if (!auditActor || !window.confirm(`¿Eliminar al socio ${socio.nombre} ${socio.apellidos}?`)) return;
    await removeDocument('socios', socio.id, {
      actor: auditActor,
      modulo: 'socios',
      detalle: `Eliminado socio ${socio.nombre} ${socio.apellidos} (${socio.numeroSocio})`,
    });
  };

  return (
    <div>
      <PageHeader
        title="Gestión de Socios"
        subtitle="Directorio oficial, categorías, cuotas y estado de membresía"
        actions={
          canWrite('socios') && (
            <button type="button" onClick={openCreate} className="btn-primary">
              <Plus className="h-4 w-4" />
              Nuevo socio
            </button>
          )
        }
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-earth-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, DNI, número de socio o correo..."
            className="input-field pl-10"
          />
        </div>
        <select
          value={estadoFilter}
          onChange={(e) => setEstadoFilter(e.target.value)}
          className="input-field sm:w-48"
        >
          <option value="todos">Todos los estados</option>
          <option value="activo">Activos</option>
          <option value="inactivo">Inactivos</option>
          <option value="baja">Baja</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Sin socios registrados"
          description="No hay socios que coincidan con el filtro actual o aún no se han dado de alta."
          icon={<Users className="h-6 w-6" />}
        />
      ) : (
        <div className="card-elegant overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-earth-200 bg-earth-100/60 text-xs uppercase tracking-wider text-forest-800">
                <tr>
                  <th className="px-4 py-3">Nº Socio</th>
                  <th className="px-4 py-3">Nombre completo</th>
                  <th className="px-4 py-3">DNI</th>
                  <th className="px-4 py-3">Categoría</th>
                  <th className="px-4 py-3">Cuota</th>
                  <th className="px-4 py-3">Alta</th>
                  <th className="px-4 py-3">Estado</th>
                  {(canWrite('socios') || canDelete('socios')) && (
                    <th className="px-4 py-3 text-right">Acciones</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-earth-200/70">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-earth-50/70">
                    <td className="px-4 py-3 font-semibold text-forest-900">{s.numeroSocio}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-forest-950">
                        {s.apellidos}, {s.nombre}
                      </p>
                      <p className="text-xs text-earth-700">{s.email}</p>
                    </td>
                    <td className="px-4 py-3 text-earth-800">{s.dni}</td>
                    <td className="px-4 py-3 text-earth-800">
                      {catMap.get(s.categoriaId) || 'General'}
                    </td>
                    <td className="px-4 py-3 font-medium text-forest-900">
                      {formatCurrency(s.cuotaMensual)}
                    </td>
                    <td className="px-4 py-3 text-earth-700">{formatDate(s.fechaAlta)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={s.estado} />
                    </td>
                    {(canWrite('socios') || canDelete('socios')) && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {canWrite('socios') && (
                            <button
                              type="button"
                              onClick={() => openEdit(s)}
                              className="rounded-lg p-1.5 text-forest-700 hover:bg-forest-100"
                              title="Editar"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                          )}
                          {canDelete('socios') && (
                            <button
                              type="button"
                              onClick={() => handleDelete(s)}
                              className="rounded-lg p-1.5 text-earth-700 hover:bg-red-50 hover:text-red-700"
                              title="Eliminar"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Editar socio' : 'Nuevo socio'}
      >
        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {error}
          </div>
        )}
        <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-field">Nº Socio</label>
            <input
              required
              value={form.numeroSocio}
              onChange={(e) => setForm({ ...form, numeroSocio: e.target.value })}
              className="input-field"
              placeholder="CE-001"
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
            <label className="label-field">Correo electrónico</label>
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
              value={form.telefono}
              onChange={(e) => setForm({ ...form, telefono: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label-field">Dirección</label>
            <input
              value={form.direccion}
              onChange={(e) => setForm({ ...form, direccion: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Categoría</label>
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
          <div>
            <label className="label-field">Cuota mensual (€)</label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={form.cuotaMensual}
              onChange={(e) => setForm({ ...form, cuotaMensual: Number(e.target.value) })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Fecha de alta</label>
            <input
              type="date"
              value={form.fechaAlta}
              onChange={(e) => setForm({ ...form, fechaAlta: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Estado</label>
            <select
              value={form.estado}
              onChange={(e) => setForm({ ...form, estado: e.target.value as Socio['estado'] })}
              className="input-field"
            >
              <option value="activo">Activo</option>
              <option value="inactivo">Inactivo</option>
              <option value="baja">Baja</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label-field">IBAN (opcional)</label>
            <input
              value={form.iban || ''}
              onChange={(e) => setForm({ ...form, iban: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" className="btn-primary">
              Guardar socio
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
