import React, { useEffect, useState } from 'react';
import { Landmark, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  createDocument,
  orderBy,
  removeDocument,
  subscribeCollection,
} from '../services/firestoreService';
import type { AsientoContable } from '../types/domain';
import { EmptyState, formatCurrency, formatDate, Modal, PageHeader, StatCard, StatusBadge } from '../components/ui';

export function ContabilidadPage() {
  const { canWrite, canDelete, auditActor } = useAuth();
  const [asientos, setAsientos] = useState<AsientoContable[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Omit<AsientoContable, 'id'>>({
    fecha: new Date().toISOString().slice(0, 10),
    concepto: '',
    tipo: 'haber',
    cuenta: '572 - Bancos',
    importe: 0,
    referenciaModulo: 'manual',
    notas: '',
  });

  useEffect(() => {
    return subscribeCollection<AsientoContable>('contabilidad', setAsientos, undefined, [
      orderBy('fecha', 'desc'),
    ]);
  }, []);

  const totalHaber = asientos
    .filter((a) => a.tipo === 'haber')
    .reduce((acc, a) => acc + (a.importe || 0), 0);
  const totalDebe = asientos
    .filter((a) => a.tipo === 'debe')
    .reduce((acc, a) => acc + (a.importe || 0), 0);
  const saldo = totalHaber - totalDebe;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auditActor) return;
    await createDocument('contabilidad', form, {
      actor: auditActor,
      modulo: 'contabilidad',
      detalle: `Asiento contable (${form.tipo}): ${form.concepto} (${formatCurrency(form.importe)})`,
    });
    setModalOpen(false);
    setForm({ ...form, concepto: '', importe: 0, notas: '' });
  };

  const handleDelete = async (asiento: AsientoContable) => {
    if (!auditActor || !window.confirm(`¿Eliminar el asiento "${asiento.concepto}"?`)) return;
    await removeDocument('contabilidad', asiento.id, {
      actor: auditActor,
      modulo: 'contabilidad',
      detalle: `Eliminado asiento "${asiento.concepto}"`,
    });
  };

  return (
    <div>
      <PageHeader
        title="Contabilidad General"
        subtitle="Libro diario de movimientos económicos (Debe y Haber)"
        actions={
          canWrite('contabilidad') ? (
            <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
              <Plus className="h-4 w-4" />
              Nuevo asiento
            </button>
          ) : (
            <span className="rounded-full border border-earth-300 bg-earth-100 px-3 py-1 text-xs font-semibold text-earth-800">
              Solo lectura
            </span>
          )
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Total Haber (Entradas)" value={formatCurrency(totalHaber)} tone="forest" />
        <StatCard label="Total Debe (Salidas)" value={formatCurrency(totalDebe)} tone="earth" />
        <StatCard label="Saldo Contable" value={formatCurrency(saldo)} tone="forest" />
      </div>

      {asientos.length === 0 ? (
        <EmptyState
          title="Sin asientos contables"
          description="Los ingresos, gastos o asientos manuales aparecerán registrados aquí."
          icon={<Landmark className="h-6 w-6" />}
        />
      ) : (
        <div className="card-elegant overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-earth-200 bg-earth-100/60 text-xs uppercase tracking-wider text-forest-800">
                <tr>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Cuenta</th>
                  <th className="px-4 py-3">Concepto</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3 text-right">Importe</th>
                  {canDelete('contabilidad') && <th className="px-4 py-3 text-right">Acciones</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-earth-200/70">
                {asientos.map((a) => (
                  <tr key={a.id} className="hover:bg-earth-50/70">
                    <td className="px-4 py-3 text-earth-700">{formatDate(a.fecha)}</td>
                    <td className="px-4 py-3 font-medium text-forest-900">{a.cuenta}</td>
                    <td className="px-4 py-3 text-forest-950">{a.concepto}</td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        status={a.tipo === 'haber' ? 'cobrado' : 'pendiente'}
                        label={a.tipo === 'haber' ? 'Haber' : 'Debe'}
                      />
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-forest-950">
                      {formatCurrency(a.importe)}
                    </td>
                    {canDelete('contabilidad') && (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(a)}
                          className="rounded-lg p-1.5 text-earth-700 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Nuevo asiento contable">
        <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-field">Fecha</label>
            <input
              type="date"
              required
              value={form.fecha}
              onChange={(e) => setForm({ ...form, fecha: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Tipo</label>
            <select
              value={form.tipo}
              onChange={(e) => setForm({ ...form, tipo: e.target.value as 'debe' | 'haber' })}
              className="input-field"
            >
              <option value="haber">Haber (Entrada)</option>
              <option value="debe">Debe (Salida)</option>
            </select>
          </div>
          <div>
            <label className="label-field">Cuenta contable</label>
            <input
              required
              value={form.cuenta}
              onChange={(e) => setForm({ ...form, cuenta: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Importe (€)</label>
            <input
              type="number"
              min={0}
              step="0.01"
              required
              value={form.importe}
              onChange={(e) => setForm({ ...form, importe: Number(e.target.value) })}
              className="input-field"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label-field">Concepto</label>
            <input
              required
              value={form.concepto}
              onChange={(e) => setForm({ ...form, concepto: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" className="btn-primary">
              Registrar asiento
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
