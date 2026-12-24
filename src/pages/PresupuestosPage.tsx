import React, { useEffect, useState } from 'react';
import { PieChart, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  createDocument,
  orderBy,
  removeDocument,
  subscribeCollection,
} from '../services/firestoreService';
import type { CategoriaDinamica, Gasto, Ingreso, Presupuesto } from '../types/domain';
import { EmptyState, formatCurrency, Modal, PageHeader } from '../components/ui';

export function PresupuestosPage() {
  const { canWrite, canDelete, auditActor } = useAuth();
  const [presupuestos, setPresupuestos] = useState<Presupuesto[]>([]);
  const [ingresos, setIngresos] = useState<Ingreso[]>([]);
  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [categorias, setCategorias] = useState<CategoriaDinamica[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState<Omit<Presupuesto, 'id'>>({
    ejercicio: new Date().getFullYear(),
    nombre: '',
    tipo: 'gasto',
    categoriaId: '',
    importeAsignado: 0,
    importeEjecutado: 0,
    notas: '',
  });

  useEffect(() => {
    const u1 = subscribeCollection<Presupuesto>('presupuestos', setPresupuestos, undefined, [
      orderBy('ejercicio', 'desc'),
    ]);
    const u2 = subscribeCollection<Ingreso>('ingresos', setIngresos);
    const u3 = subscribeCollection<Gasto>('gastos', setGastos);
    const u4 = subscribeCollection<CategoriaDinamica>('categorias', setCategorias);
    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, []);

  const calcularEjecutado = (p: Presupuesto): number => {
    if (!p.categoriaId) return p.importeEjecutado || 0;
    const source = p.tipo === 'ingreso' ? ingresos : gastos;
    const sum = source
      .filter((m) => m.categoriaId === p.categoriaId)
      .reduce((acc, m) => acc + (m.importe || 0), 0);
    return sum || p.importeEjecutado || 0;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auditActor) return;
    await createDocument('presupuestos', form, {
      actor: auditActor,
      modulo: 'presupuestos',
      detalle: `Creada partida presupuestaria "${form.nombre}" (${form.ejercicio})`,
    });
    setModalOpen(false);
  };

  const handleDelete = async (p: Presupuesto) => {
    if (!auditActor || !window.confirm(`¿Eliminar la partida "${p.nombre}"?`)) return;
    await removeDocument('presupuestos', p.id, {
      actor: auditActor,
      modulo: 'presupuestos',
      detalle: `Eliminada partida "${p.nombre}"`,
    });
  };

  return (
    <div>
      <PageHeader
        title="Presupuestos Anuales"
        subtitle="Planificación por ejercicio y control de desviación frente a ingresos y gastos reales"
        actions={
          canWrite('presupuestos') && (
            <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
              <Plus className="h-4 w-4" />
              Nueva partida
            </button>
          )
        }
      />

      {presupuestos.length === 0 ? (
        <EmptyState
          title="Sin partidas presupuestarias"
          description="Define las partidas de ingresos y gastos para controlar la ejecución anual."
          icon={<PieChart className="h-6 w-6" />}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {presupuestos.map((p) => {
            const ejecutado = calcularEjecutado(p);
            const pct = p.importeAsignado > 0 ? Math.min(100, (ejecutado / p.importeAsignado) * 100) : 0;
            const overBudget = ejecutado > p.importeAsignado;

            return (
              <div key={p.id} className="card-elegant p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-earth-700">
                      Ejercicio {p.ejercicio} · {p.tipo}
                    </span>
                    <h3 className="font-display text-2xl font-semibold text-forest-950">
                      {p.nombre}
                    </h3>
                  </div>
                  {canDelete('presupuestos') && (
                    <button
                      type="button"
                      onClick={() => handleDelete(p)}
                      className="rounded-lg p-1.5 text-earth-700 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="mt-4 flex justify-between text-sm">
                  <span className="text-earth-700">
                    Ejecutado: <strong className="text-forest-950">{formatCurrency(ejecutado)}</strong>
                  </span>
                  <span className="text-earth-700">
                    Asignado: <strong className="text-forest-950">{formatCurrency(p.importeAsignado)}</strong>
                  </span>
                </div>

                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-earth-200">
                  <div
                    className={`h-full rounded-full ${overBudget ? 'bg-red-600' : 'bg-forest-700'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="mt-1.5 text-right text-xs text-earth-700">
                  {pct.toFixed(1)}% ejecutado
                </p>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Nueva partida presupuestaria">
        <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-field">Ejercicio</label>
            <input
              type="number"
              required
              value={form.ejercicio}
              onChange={(e) => setForm({ ...form, ejercicio: Number(e.target.value) })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Tipo</label>
            <select
              value={form.tipo}
              onChange={(e) => setForm({ ...form, tipo: e.target.value as 'ingreso' | 'gasto' })}
              className="input-field"
            >
              <option value="gasto">Gasto</option>
              <option value="ingreso">Ingreso</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label-field">Nombre de la partida</label>
            <input
              required
              value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Categoría vinculada</label>
            <select
              value={form.categoriaId}
              onChange={(e) => setForm({ ...form, categoriaId: e.target.value })}
              className="input-field"
            >
              <option value="">Sin vincular</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre} ({c.ambito})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-field">Importe asignado (€)</label>
            <input
              type="number"
              min={0}
              step="0.01"
              required
              value={form.importeAsignado}
              onChange={(e) => setForm({ ...form, importeAsignado: Number(e.target.value) })}
              className="input-field"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" className="btn-primary">
              Guardar partida
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
