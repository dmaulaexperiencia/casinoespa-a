import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  createDocument,
  limit,
  orderBy,
  removeDocument,
  subscribeCollection,
} from '../services/firestoreService';
import type { CategoriaDinamica, Gasto, Ingreso } from '../types/domain';
import { EmptyState, formatCurrency, formatDate, Modal, PageHeader, StatCard, StatusBadge } from '../components/ui';

type Movimiento = Ingreso | Gasto;

export function MovimientosPage({ kind }: { kind: 'ingreso' | 'gasto' }) {
  const isIngreso = kind === 'ingreso';
  const collectionName = isIngreso ? 'ingresos' : 'gastos';
  const moduleKey = isIngreso ? 'ingresos' : 'gastos';

  const { canWrite, canDelete, auditActor } = useAuth();
  const [items, setItems] = useState<Movimiento[]>([]);
  const [categorias, setCategorias] = useState<CategoriaDinamica[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const [search, setSearch] = useState('');
  const [yearFilter, setYearFilter] = useState('todos');
  const [periodoFilter, setPeriodoFilter] = useState('todos');
  const [estadoFilter, setEstadoFilter] = useState('todos');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');

  const [fecha, setFecha] = useState(new Date().toISOString().slice(0, 10));
  const [concepto, setConcepto] = useState('');
  const [proveedor, setProveedor] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [importe, setImporte] = useState(0);
  const [metodoPago, setMetodoPago] = useState<Ingreso['metodoPago']>('transferencia');
  const [estado, setEstado] = useState<'cobrado' | 'pagado' | 'pendiente'>(
    isIngreso ? 'cobrado' : 'pagado'
  );

  useEffect(() => {
    const u1 = subscribeCollection<Movimiento>(collectionName, setItems, undefined, [
      orderBy('fecha', 'desc'),
      limit(300),
    ]);
    const u2 = subscribeCollection<CategoriaDinamica>('categorias', (cats) =>
      setCategorias(cats.filter((c) => c.ambito === collectionName && c.activa))
    );
    return () => {
      u1();
      u2();
    };
  }, [collectionName]);

  const yearsDisponibles = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => {
      if (i.fecha && i.fecha.length >= 4) set.add(i.fecha.slice(0, 4));
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [items]);

  const periodosDisponibles = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => {
      if (
        i.fecha &&
        i.fecha.length >= 7 &&
        (yearFilter === 'todos' || i.fecha.startsWith(yearFilter))
      ) {
        set.add(i.fecha.slice(0, 7));
      }
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [items, yearFilter]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const f = String(item.fecha || '').slice(0, 10);
      if (yearFilter !== 'todos' && !f.startsWith(yearFilter)) {
        return false;
      }
      if (periodoFilter !== 'todos' && !f.startsWith(periodoFilter)) {
        return false;
      }
      if (fechaDesde && f < fechaDesde) {
        return false;
      }
      if (fechaHasta && f > fechaHasta) {
        return false;
      }
      if (estadoFilter !== 'todos' && item.estado !== estadoFilter) {
        return false;
      }
      if (q) {
        const prov = !isIngreso ? (item as Gasto).proveedor || '' : '';
        if (!`${item.concepto} ${prov} ${item.metodoPago}`.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [items, search, yearFilter, periodoFilter, fechaDesde, fechaHasta, estadoFilter, isIngreso]);

  const hasFilters = Boolean(
    search || yearFilter !== 'todos' || periodoFilter !== 'todos' || estadoFilter !== 'todos' || fechaDesde || fechaHasta
  );

  const clearFilters = () => {
    setSearch('');
    setYearFilter('todos');
    setPeriodoFilter('todos');
    setEstadoFilter('todos');
    setFechaDesde('');
    setFechaHasta('');
  };

  const total = filteredItems.reduce((acc, i) => acc + (i.importe || 0), 0);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auditActor) return;

    const payload = isIngreso
      ? {
          fecha,
          concepto,
          categoriaId,
          importe,
          metodoPago,
          estado: estado === 'pendiente' ? 'pendiente' : 'cobrado',
        }
      : {
          fecha,
          concepto,
          proveedor,
          categoriaId,
          importe,
          metodoPago,
          estado: estado === 'pendiente' ? 'pendiente' : 'pagado',
        };

    const docId = await createDocument(collectionName, payload, {
      actor: auditActor,
      modulo: moduleKey,
      detalle: `Registrado ${kind}: ${concepto} (${formatCurrency(importe)})`,
    });

    // Sincronizar asiento en contabilidad
    await createDocument('contabilidad', {
      fecha,
      concepto: `${isIngreso ? 'Ingreso' : 'Gasto'}: ${concepto}`,
      tipo: isIngreso ? 'haber' : 'debe',
      cuenta: isIngreso ? '705 - Cuotas y Servicios' : '629 - Gastos Generales',
      importe,
      referenciaModulo: collectionName,
      referenciaId: docId,
    });

    setModalOpen(false);
    setConcepto('');
    setProveedor('');
    setImporte(0);
  };

  const handleDelete = async (item: Movimiento) => {
    if (!auditActor || !window.confirm(`¿Eliminar "${item.concepto}"?`)) return;
    await removeDocument(collectionName, item.id, {
      actor: auditActor,
      modulo: moduleKey,
      detalle: `Eliminado ${kind}: ${item.concepto}`,
    });
  };

  return (
    <div>
      <PageHeader
        title={isIngreso ? 'Gestión de Ingresos' : 'Gestión de Gastos'}
        subtitle={
          isIngreso
            ? 'Cuotas de socios, alquileres de salones, inscripciones y otros cobros'
            : 'Proveedores, suministros, mantenimiento y gastos operativos'
        }
        actions={
          canWrite(moduleKey) && (
            <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
              <Plus className="h-4 w-4" />
              {isIngreso ? 'Nuevo ingreso' : 'Nuevo gasto'}
            </button>
          )
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={isIngreso ? 'Total Ingresos' : 'Total Gastos'}
          value={formatCurrency(total)}
          hint={`${filteredItems.length} de ${items.length} movimientos`}
          icon={isIngreso ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />}
          tone={isIngreso ? 'forest' : 'earth'}
        />
      </div>

      <div className="mb-5 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-earth-600" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isIngreso ? 'Buscar concepto o método...' : 'Buscar concepto, proveedor...'}
              className="input-field pl-9"
            />
          </div>
          <select
            value={yearFilter}
            onChange={(e) => {
              setYearFilter(e.target.value);
              setPeriodoFilter('todos');
            }}
            className="input-field"
          >
            <option value="todos">Todos los años</option>
            {yearsDisponibles.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <select
            value={periodoFilter}
            onChange={(e) => setPeriodoFilter(e.target.value)}
            className="input-field"
          >
            <option value="todos">Todos los meses</option>
            {periodosDisponibles.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            value={estadoFilter}
            onChange={(e) => setEstadoFilter(e.target.value)}
            className="input-field"
          >
            <option value="todos">Todos los estados</option>
            <option value={isIngreso ? 'cobrado' : 'pagado'}>
              {isIngreso ? 'Cobrado' : 'Pagado'}
            </option>
            <option value="pendiente">Pendiente</option>
          </select>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-earth-700">
              Desde
            </label>
            <input
              type="date"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
              className="input-field w-44 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-earth-700">
              Hasta
            </label>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
              className="input-field w-44 py-2 text-xs"
            />
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="btn-secondary py-2 text-xs"
            >
              Limpiar filtros
            </button>
          )}
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <EmptyState
          title={`Sin ${collectionName}`}
          description={`Aún no hay ${collectionName} registrados.`}
          icon={isIngreso ? <TrendingUp className="h-6 w-6" /> : <TrendingDown className="h-6 w-6" />}
        />
      ) : (
        <div className="card-elegant overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-earth-200 bg-earth-100/60 text-xs uppercase tracking-wider text-forest-800">
                <tr>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Concepto</th>
                  {!isIngreso && <th className="px-4 py-3">Proveedor</th>}
                  <th className="px-4 py-3">Método</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Importe</th>
                  {canDelete(moduleKey) && <th className="px-4 py-3 text-right">Acciones</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-earth-200/70">
                {filteredItems.map((item) => (
                  <tr key={item.id} className="hover:bg-earth-50/70">
                    <td className="px-4 py-3 text-earth-700">{formatDate(item.fecha)}</td>
                    <td className="px-4 py-3 font-medium text-forest-950">{item.concepto}</td>
                    {!isIngreso && (
                      <td className="px-4 py-3 text-earth-800">
                        {(item as Gasto).proveedor || '—'}
                      </td>
                    )}
                    <td className="px-4 py-3 capitalize text-earth-700">{item.metodoPago}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={item.estado} />
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-forest-950">
                      {formatCurrency(item.importe)}
                    </td>
                    {canDelete(moduleKey) && (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={isIngreso ? 'Registrar ingreso' : 'Registrar gasto'}
      >
        <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-field">Fecha</label>
            <input
              type="date"
              required
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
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
              value={importe}
              onChange={(e) => setImporte(Number(e.target.value))}
              className="input-field"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label-field">Concepto</label>
            <input
              required
              value={concepto}
              onChange={(e) => setConcepto(e.target.value)}
              className="input-field"
            />
          </div>
          {!isIngreso && (
            <div className="sm:col-span-2">
              <label className="label-field">Proveedor</label>
              <input
                required
                value={proveedor}
                onChange={(e) => setProveedor(e.target.value)}
                className="input-field"
              />
            </div>
          )}
          <div>
            <label className="label-field">Categoría</label>
            <select
              value={categoriaId}
              onChange={(e) => setCategoriaId(e.target.value)}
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
            <label className="label-field">Método de pago</label>
            <select
              value={metodoPago}
              onChange={(e) => setMetodoPago(e.target.value as Ingreso['metodoPago'])}
              className="input-field"
            >
              <option value="transferencia">Transferencia</option>
              <option value="domiciliacion">Domiciliación</option>
              <option value="tarjeta">Tarjeta</option>
              <option value="efectivo">Efectivo</option>
            </select>
          </div>
          <div>
            <label className="label-field">Estado</label>
            <select
              value={estado}
              onChange={(e) => setEstado(e.target.value as 'cobrado' | 'pagado' | 'pendiente')}
              className="input-field"
            >
              <option value={isIngreso ? 'cobrado' : 'pagado'}>
                {isIngreso ? 'Cobrado' : 'Pagado'}
              </option>
              <option value="pendiente">Pendiente</option>
            </select>
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2">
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
