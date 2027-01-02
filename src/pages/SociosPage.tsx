import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Download,
  Edit3,
  MessageCircle,
  Plus,
  Receipt,
  Search,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { translateError } from '../lib/errorMessages';
import { buildWhatsAppPhoneUrl, downloadCsvFile } from '../lib/calendarExport';
import {
  createDocument,
  limit,
  orderBy,
  recordAudit,
  removeDocument,
  subscribeCollection,
  updateDocument,
} from '../services/firestoreService';
import { createSocio } from '../services/sociosService';
import type { CategoriaDinamica, CuotaSocio, Socio, TarifaCuota } from '../types/domain';
import {
  EmptyState,
  formatCurrency,
  formatDate,
  Modal,
  PageHeader,
  StatCard,
  StatusBadge,
} from '../components/ui';

const EMPTY_FORM: Omit<Socio, 'id'> = {
  numeroSocio: '',
  nombre: '',
  apellidos: '',
  dni: '',
  email: '',
  telefono: '',
  direccion: '',
  categoriaId: '',
  cuotaMensual: 10,
  tarifaId: '',
  tarifaNombre: 'Cuota General',
  estado: 'activo',
  fechaAlta: new Date().toISOString().slice(0, 10),
  iban: '',
  notas: '',
};

const CURRENT_MONTH = new Date().toISOString().slice(0, 7);

export function SociosPage() {
  const { profile, canWrite, canDelete, auditActor } = useAuth();
  const canManageCuotas =
    profile?.role === 'admin' || profile?.role === 'tesorero' || profile?.role === 'secretario';
  const canSyncAccounting = profile?.role === 'admin' || profile?.role === 'tesorero';

  const [socios, setSocios] = useState<Socio[]>([]);
  const [categorias, setCategorias] = useState<CategoriaDinamica[]>([]);
  const [tarifas, setTarifas] = useState<TarifaCuota[]>([]);
  const [cuotas, setCuotas] = useState<CuotaSocio[]>([]);

  const [search, setSearch] = useState('');
  const [estadoFilter, setEstadoFilter] = useState<string>('todos');
  const [cuotaFilter, setCuotaFilter] = useState<'todos' | 'al_corriente' | 'con_adeudos'>('todos');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Socio, 'id'>>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);

  // Modal Tarifas y Ofertas
  const [tarifasModalOpen, setTarifasModalOpen] = useState(false);
  const [tarifaForm, setTarifaForm] = useState<Omit<TarifaCuota, 'id'>>({
    nombre: '',
    tipo: 'bienvenida',
    importeMensual: 10,
    descripcion: '',
    activa: true,
  });

  // Modal Generación masiva del mes
  const [generarMesOpen, setGenerarMesOpen] = useState(false);
  const [periodoMasivo, setPeriodoMasivo] = useState(CURRENT_MONTH);
  const [generando, setGenerando] = useState(false);

  // Modal Cuotas y Pagos de un socio
  const [cuotasSocio, setCuotasSocio] = useState<Socio | null>(null);
  const [nuevoPeriodo, setNuevoPeriodo] = useState(CURRENT_MONTH);
  const [nuevoImporte, setNuevoImporte] = useState(10);
  const [metodoCobro, setMetodoCobro] =
    useState<NonNullable<CuotaSocio['metodoPago']>>('transferencia');

  useEffect(() => {
    const u1 = subscribeCollection<Socio>('socios', setSocios, undefined, [orderBy('apellidos'), limit(500)]);
    const u2 = subscribeCollection<CategoriaDinamica>('categorias', (cats) =>
      setCategorias(cats.filter((c) => c.ambito === 'socios' && c.activa))
    );
    const u3 = subscribeCollection<TarifaCuota>('tarifas_cuota', setTarifas);
    const u4 = subscribeCollection<CuotaSocio>('cuotas', setCuotas, undefined, [
      orderBy('periodo', 'desc'),
      limit(400),
    ]);
    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, []);

  const catMap = useMemo(() => {
    const map = new Map<string, string>();
    categorias.forEach((c) => map.set(c.id, c.nombre));
    return map;
  }, [categorias]);

  const resumenPorSocio = useMemo(() => {
    const map = new Map<
      string,
      { pagado: number; adeudado: number; pendientesCount: number; pagadasCount: number }
    >();
    for (const c of cuotas) {
      const entry = map.get(c.socioId) ?? {
        pagado: 0,
        adeudado: 0,
        pendientesCount: 0,
        pagadasCount: 0,
      };
      if (c.estado === 'pagada') {
        entry.pagado += c.importe || 0;
        entry.pagadasCount += 1;
      } else {
        entry.adeudado += c.importe || 0;
        entry.pendientesCount += 1;
      }
      map.set(c.socioId, entry);
    }
    return map;
  }, [cuotas]);

  const kpis = useMemo(() => {
    let alCorriente = 0;
    let conAdeudos = 0;
    let totalAdeudado = 0;
    let totalPagado = 0;
    for (const s of socios) {
      const r = resumenPorSocio.get(s.id);
      if (!r || r.pendientesCount === 0) {
        if (s.estado === 'activo') alCorriente += 1;
      } else {
        conAdeudos += 1;
      }
    }
    for (const c of cuotas) {
      if (c.estado === 'pagada') totalPagado += c.importe || 0;
      else totalAdeudado += c.importe || 0;
    }
    return { alCorriente, conAdeudos, totalAdeudado, totalPagado };
  }, [socios, cuotas, resumenPorSocio]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return socios.filter((s) => {
      const matchesEstado = estadoFilter === 'todos' || s.estado === estadoFilter;
      const r = resumenPorSocio.get(s.id);
      const tieneAdeudos = Boolean(r && r.pendientesCount > 0);
      const matchesCuota =
        cuotaFilter === 'todos' ||
        (cuotaFilter === 'con_adeudos' && tieneAdeudos) ||
        (cuotaFilter === 'al_corriente' && !tieneAdeudos);

      const matchesQuery =
        !q ||
        `${s.nombre} ${s.apellidos}`.toLowerCase().includes(q) ||
        s.dni.toLowerCase().includes(q) ||
        s.numeroSocio.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q);
      return matchesEstado && matchesCuota && matchesQuery;
    });
  }, [socios, search, estadoFilter, cuotaFilter, resumenPorSocio]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, categoriaId: categorias[0]?.id ?? '' });
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (socio: Socio) => {
    setEditingId(socio.id);
    const { id: _id, ...rest } = socio;
    setForm({
      ...EMPTY_FORM,
      ...rest,
      cuotaMensual: typeof rest.cuotaMensual === 'number' ? rest.cuotaMensual : 10,
    });
    setError(null);
    setModalOpen(true);
  };

  const handleSelectTarifa = (tarifaId: string) => {
    if (!tarifaId) {
      setForm((prev) => ({ ...prev, tarifaId: '', tarifaNombre: 'Personalizada' }));
      return;
    }
    const found = tarifas.find((t) => t.id === tarifaId);
    if (found) {
      setForm((prev) => ({
        ...prev,
        tarifaId: found.id,
        tarifaNombre: found.nombre,
        cuotaMensual: found.importeMensual,
      }));
    }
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
        const { numeroSocio: _numeroSocio, ...datosSocio } = form;
        const nuevo = await createSocio(datosSocio);
        await recordAudit(
          auditActor,
          'socios',
          'crear',
          `Alta de socio ${form.nombre} ${form.apellidos} (${nuevo.numeroSocio})`,
          nuevo.id
        );
      }
      setModalOpen(false);
    } catch (err) {
      setError(translateError(err, 'No se pudo guardar el socio.'));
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

  const handleCreateTarifa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auditActor || !canManageCuotas) return;
    await createDocument('tarifas_cuota', tarifaForm, {
      actor: auditActor,
      modulo: 'socios',
      detalle: `Creada tarifa/oferta "${tarifaForm.nombre}" (${formatCurrency(tarifaForm.importeMensual)}/mes)`,
    });
    setTarifaForm({
      nombre: '',
      tipo: 'bienvenida',
      importeMensual: 10,
      descripcion: '',
      activa: true,
    });
  };

  const handleToggleTarifa = async (t: TarifaCuota) => {
    if (!auditActor || !canManageCuotas) return;
    await updateDocument(
      'tarifas_cuota',
      t.id,
      { activa: !t.activa },
      {
        actor: auditActor,
        modulo: 'socios',
        detalle: `${!t.activa ? 'Activada' : 'Desactivada'} tarifa "${t.nombre}"`,
      }
    );
  };

  const handleDeleteTarifa = async (t: TarifaCuota) => {
    if (!auditActor || profile?.role !== 'admin') return;
    if (!window.confirm(`¿Eliminar la tarifa "${t.nombre}"?`)) return;
    await removeDocument('tarifas_cuota', t.id, {
      actor: auditActor,
      modulo: 'socios',
      detalle: `Eliminada tarifa "${t.nombre}"`,
    });
  };

  const handleSeedTarifasBase = async () => {
    if (!auditActor || !canManageCuotas) return;
    const base: Array<Omit<TarifaCuota, 'id'>> = [
      {
        nombre: 'Cuota General',
        tipo: 'general',
        importeMensual: 10,
        descripcion: 'Cuota ordinaria mensual estándar',
        activa: true,
      },
      {
        nombre: 'Oferta Bienvenida',
        tipo: 'bienvenida',
        importeMensual: 5,
        descripcion: 'Tarifa promocional de bienvenida para nuevos socios',
        activa: true,
      },
      {
        nombre: 'Tarifa Grupo / Familiar',
        tipo: 'grupo',
        importeMensual: 8,
        descripcion: 'Descuento mensual para grupos o unidades familiares',
        activa: true,
      },
    ];
    for (const item of base) {
      await createDocument('tarifas_cuota', item, {
        actor: auditActor,
        modulo: 'socios',
        detalle: `Creada tarifa base "${item.nombre}" (${formatCurrency(item.importeMensual)}/mes)`,
      });
    }
  };

  const handleGenerarCuotasMes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auditActor || !canManageCuotas) return;
    setGenerando(true);
    try {
      const existentes = new Set(
        cuotas.filter((c) => c.periodo === periodoMasivo).map((c) => c.socioId)
      );
      const activos = socios.filter((s) => s.estado === 'activo' && !existentes.has(s.id));

      for (const s of activos) {
        const importe = typeof s.cuotaMensual === 'number' ? s.cuotaMensual : 10;
        await createDocument('cuotas', {
          socioId: s.id,
          socioNombre: `${s.nombre} ${s.apellidos}`,
          numeroSocio: s.numeroSocio || '',
          periodo: periodoMasivo,
          importe,
          tarifaNombre: s.tarifaNombre || 'Cuota General',
          estado: importe === 0 ? 'pagada' : 'pendiente',
          fechaEmision: new Date().toISOString().slice(0, 10),
          ...(importe === 0 ? { fechaPago: new Date().toISOString().slice(0, 10) } : {}),
        });
      }

      await updateDocument(
        'socios',
        activos[0]?.id || socios[0]?.id || '',
        {},
        undefined
      ).catch(() => undefined);

      if (activos.length > 0) {
        await createDocument('auditoria', {
          fecha: new Date().toISOString(),
          actorUid: auditActor.uid,
          actorEmail: auditActor.email,
          actorRole: auditActor.role,
          modulo: 'socios',
          accion: 'crear',
          entidadId: null,
          detalle: `Generadas ${activos.length} cuotas mensuales para el periodo ${periodoMasivo}`,
        });
      }
      setGenerarMesOpen(false);
    } finally {
      setGenerando(false);
    }
  };

  const handleExportAdeudos = () => {
    const conAdeudos = socios.filter((s) => (resumenPorSocio.get(s.id)?.pendientesCount ?? 0) > 0);
    downloadCsvFile(
      'casino-espana-adeudos.csv',
      ['Numero Socio', 'Nombre', 'Apellidos', 'Telefono', 'Email', 'Cuotas Pendientes', 'Total Adeudado'],
      conAdeudos.map((s) => {
        const res = resumenPorSocio.get(s.id) ?? { adeudado: 0, pendientesCount: 0 };
        return [s.numeroSocio, s.nombre, s.apellidos, s.telefono, s.email, res.pendientesCount, res.adeudado];
      })
    );
  };

  const openCuotasSocio = (socio: Socio) => {
    setCuotasSocio(socio);
    setNuevoPeriodo(CURRENT_MONTH);
    setNuevoImporte(typeof socio.cuotaMensual === 'number' ? socio.cuotaMensual : 10);
  };

  const handleEmitirCuotaIndividual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cuotasSocio || !auditActor || !canManageCuotas) return;
    await createDocument(
      'cuotas',
      {
        socioId: cuotasSocio.id,
        socioNombre: `${cuotasSocio.nombre} ${cuotasSocio.apellidos}`,
        numeroSocio: cuotasSocio.numeroSocio || '',
        periodo: nuevoPeriodo,
        importe: nuevoImporte,
        tarifaNombre: cuotasSocio.tarifaNombre || 'Cuota General',
        estado: nuevoImporte === 0 ? 'pagada' : 'pendiente',
        fechaEmision: new Date().toISOString().slice(0, 10),
        ...(nuevoImporte === 0 ? { fechaPago: new Date().toISOString().slice(0, 10) } : {}),
      },
      {
        actor: auditActor,
        modulo: 'socios',
        detalle: `Emitida cuota ${nuevoPeriodo} (${formatCurrency(nuevoImporte)}) a ${cuotasSocio.nombre} ${cuotasSocio.apellidos}`,
      }
    );
  };

  const handleCobrarCuota = async (cuota: CuotaSocio) => {
    if (!auditActor || !canManageCuotas) return;
    const hoy = new Date().toISOString().slice(0, 10);
    await updateDocument(
      'cuotas',
      cuota.id,
      {
        estado: 'pagada',
        fechaPago: hoy,
        metodoPago: metodoCobro,
      },
      {
        actor: auditActor,
        modulo: 'socios',
        detalle: `Cobrada cuota ${cuota.periodo} (${formatCurrency(cuota.importe)}) de ${cuota.socioNombre}`,
      }
    );

    if (canSyncAccounting && cuota.importe > 0) {
      const ingresoId = await createDocument('ingresos', {
        fecha: hoy,
        concepto: `Cuota ${cuota.periodo} — ${cuota.socioNombre}`,
        categoriaId: '',
        importe: cuota.importe,
        metodoPago: metodoCobro,
        socioId: cuota.socioId,
        estado: 'cobrado',
      });
      await createDocument('contabilidad', {
        fecha: hoy,
        concepto: `Ingreso: Cuota ${cuota.periodo} — ${cuota.socioNombre}`,
        tipo: 'haber',
        cuenta: '705 - Cuotas y Servicios',
        importe: cuota.importe,
        referenciaModulo: 'ingresos',
        referenciaId: ingresoId,
      });
    }
  };

  const handleMarcarPendiente = async (cuota: CuotaSocio) => {
    if (!auditActor || !canManageCuotas) return;
    await updateDocument(
      'cuotas',
      cuota.id,
      {
        estado: 'pendiente',
        fechaPago: '',
      },
      {
        actor: auditActor,
        modulo: 'socios',
        detalle: `Marcada como pendiente cuota ${cuota.periodo} de ${cuota.socioNombre}`,
      }
    );
  };

  const handleDeleteCuota = async (cuota: CuotaSocio) => {
    if (!auditActor || !canSyncAccounting) return;
    if (!window.confirm(`¿Eliminar el recibo del periodo ${cuota.periodo}?`)) return;
    await removeDocument('cuotas', cuota.id, {
      actor: auditActor,
      modulo: 'socios',
      detalle: `Eliminada cuota ${cuota.periodo} de ${cuota.socioNombre}`,
    });
  };

  const cuotasDelSocioSeleccionado = useMemo(
    () => (cuotasSocio ? cuotas.filter((c) => c.socioId === cuotasSocio.id) : []),
    [cuotas, cuotasSocio]
  );

  return (
    <div>
      <PageHeader
        title="Gestión de Socios y Cuotas"
        subtitle="Padrón oficial, tarifas/ofertas, pagos y adeudos mensuales"
        actions={
          <div className="flex flex-wrap gap-2">
            {canManageCuotas && (
              <>
                <button
                  type="button"
                  onClick={() => setTarifasModalOpen(true)}
                  className="btn-secondary"
                >
                  <Tag className="h-4 w-4" />
                  Tarifas y ofertas
                </button>
                <button
                  type="button"
                  onClick={handleExportAdeudos}
                  className="btn-secondary"
                >
                  <Download className="h-4 w-4" />
                  Exportar adeudos CSV
                </button>
                <button
                  type="button"
                  onClick={() => setGenerarMesOpen(true)}
                  className="btn-secondary"
                >
                  <Receipt className="h-4 w-4" />
                  Generar cuotas del mes
                </button>
              </>
            )}
            {canWrite('socios') && (
              <button type="button" onClick={openCreate} className="btn-primary">
                <Plus className="h-4 w-4" />
                Nuevo socio
              </button>
            )}
          </div>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Al corriente"
          value={kpis.alCorriente}
          hint="Socios activos sin adeudos"
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="forest"
        />
        <StatCard
          label="Con adeudos"
          value={kpis.conAdeudos}
          hint="Socios con cuotas pendientes"
          icon={<AlertCircle className="h-5 w-5" />}
          tone="earth"
        />
        <StatCard
          label="Total Adeudado"
          value={formatCurrency(kpis.totalAdeudado)}
          hint="Pendiente de cobro"
          icon={<CreditCard className="h-5 w-5" />}
          tone="earth"
        />
        <StatCard
          label="Cuotas Cobradas"
          value={formatCurrency(kpis.totalPagado)}
          hint="Acumulado en cuotas"
          icon={<Receipt className="h-5 w-5" />}
          tone="forest"
        />
      </div>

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
          className="input-field sm:w-44"
        >
          <option value="todos">Todos los estados</option>
          <option value="activo">Activos</option>
          <option value="inactivo">Inactivos</option>
          <option value="baja">Baja</option>
        </select>
        <select
          value={cuotaFilter}
          onChange={(e) =>
            setCuotaFilter(e.target.value as 'todos' | 'al_corriente' | 'con_adeudos')
          }
          className="input-field sm:w-48"
        >
          <option value="todos">Todas las cuotas</option>
          <option value="al_corriente">Al corriente</option>
          <option value="con_adeudos">Con adeudos</option>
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
                  <th className="px-4 py-3">Categoría</th>
                  <th className="px-4 py-3">Cuota / Tarifa</th>
                  <th className="px-4 py-3">Pagos y Adeudos</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-earth-200/70">
                {filtered.map((s) => {
                  const res = resumenPorSocio.get(s.id) ?? {
                    pagado: 0,
                    adeudado: 0,
                    pendientesCount: 0,
                    pagadasCount: 0,
                  };
                  return (
                    <tr key={s.id} className="hover:bg-earth-50/70">
                      <td className="px-4 py-3 font-semibold text-forest-900">{s.numeroSocio}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-forest-950">
                          {s.apellidos}, {s.nombre}
                        </p>
                        <p className="text-xs text-earth-700">
                          {s.dni} · {s.email}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-earth-800">
                        {catMap.get(s.categoriaId) || 'General'}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-forest-900">
                          {formatCurrency(typeof s.cuotaMensual === 'number' ? s.cuotaMensual : 10)}/mes
                        </p>
                        {s.tarifaNombre && (
                          <p className="text-[11px] text-earth-700">{s.tarifaNombre}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {res.pendientesCount > 0 ? (
                          <div>
                            <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                              Adeuda {formatCurrency(res.adeudado)} ({res.pendientesCount})
                            </span>
                            <p className="mt-1 text-[11px] text-earth-700">
                              Pagado: {formatCurrency(res.pagado)}
                            </p>
                          </div>
                        ) : (
                          <div>
                            <span className="inline-flex items-center gap-1 rounded-full border border-forest-200 bg-forest-100 px-2.5 py-0.5 text-xs font-semibold text-forest-800">
                              Al corriente
                            </span>
                            <p className="mt-1 text-[11px] text-earth-700">
                              Pagado: {formatCurrency(res.pagado)}
                            </p>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={s.estado} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {canManageCuotas && res.pendientesCount > 0 && s.telefono && (
                            <a
                              href={buildWhatsAppPhoneUrl(
                                s.telefono,
                                `Hola ${s.nombre}, te recordamos desde el Centro Cultural Casino España que tienes ${res.pendientesCount} ${res.pendientesCount === 1 ? 'cuota pendiente' : 'cuotas pendientes'} por un total de ${formatCurrency(res.adeudado)}. ¡Muchas gracias!`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-lg p-1.5 text-emerald-700 hover:bg-emerald-50"
                              title="Recordar pago por WhatsApp"
                            >
                              <MessageCircle className="h-4 w-4" />
                            </a>
                          )}
                          {canManageCuotas && (
                            <button
                              type="button"
                              onClick={() => openCuotasSocio(s)}
                              className="inline-flex items-center gap-1 rounded-lg bg-earth-100 px-2.5 py-1.5 text-xs font-semibold text-forest-900 hover:bg-earth-200"
                              title="Gestionar pagos y adeudos"
                            >
                              <CreditCard className="h-3.5 w-3.5" />
                              Cuotas
                            </button>
                          )}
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
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Alta/Edición de Socio */}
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
              readOnly
              value={editingId ? form.numeroSocio : 'Se asigna automáticamente'}
              className="input-field bg-earth-100/70 text-earth-700"
              title="El número de socio es único y no puede modificarse"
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
            <label className="label-field">Correo electrónico (opcional)</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="input-field"
              placeholder="correo@ejemplo.es"
            />
          </div>
          <div>
            <label className="label-field">Teléfono</label>
            <input
              required
              minLength={5}
              maxLength={30}
              value={form.telefono}
              onChange={(e) => setForm({ ...form, telefono: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label-field">Dirección</label>
            <input
              required
              minLength={5}
              maxLength={200}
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
            {categorias.length === 0 && (
              <p className="mt-1 text-[11px] text-earth-700">
                Puedes crear tipos de socio (Numerario, Protector, Juvenil...) en el menú Categorías.
              </p>
            )}
          </div>
          <div>
            <label className="label-field">Tarifa / Oferta aplicada</label>
            <select
              value={form.tarifaId || ''}
              onChange={(e) => handleSelectTarifa(e.target.value)}
              className="input-field"
            >
              <option value="">Cuota personalizada / General (10 €)</option>
              {tarifas
                .filter((t) => t.activa)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nombre} ({formatCurrency(t.importeMensual)}/mes)
                  </option>
                ))}
            </select>
            {tarifas.filter((t) => t.activa).length === 0 && (
              <p className="mt-1 text-[11px] text-earth-700">
                Aún no hay tarifas creadas. Añádelas en el botón «Tarifas y ofertas».
              </p>
            )}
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
          <div>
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

      {/* Modal Tarifas y Ofertas */}
      <Modal
        open={tarifasModalOpen}
        onClose={() => setTarifasModalOpen(false)}
        title="Tarifas y Ofertas de Cuota"
      >
        <div className="space-y-6">
          <form onSubmit={handleCreateTarifa} className="grid gap-3 rounded-2xl border border-earth-200 bg-earth-50 p-4 sm:grid-cols-2">
            <div>
              <label className="label-field">Nombre de la tarifa / oferta</label>
              <input
                required
                value={tarifaForm.nombre}
                onChange={(e) => setTarifaForm({ ...tarifaForm, nombre: e.target.value })}
                placeholder="Ej. Oferta Bienvenida / Grupo Familiar"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Tipo</label>
              <select
                value={tarifaForm.tipo}
                onChange={(e) =>
                  setTarifaForm({ ...tarifaForm, tipo: e.target.value as TarifaCuota['tipo'] })
                }
                className="input-field"
              >
                <option value="general">General</option>
                <option value="bienvenida">Oferta de bienvenida</option>
                <option value="grupo">Grupo / Familiar</option>
                <option value="especial">Especial</option>
              </select>
            </div>
            <div>
              <label className="label-field">Importe mensual (€)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={tarifaForm.importeMensual}
                onChange={(e) =>
                  setTarifaForm({ ...tarifaForm, importeMensual: Number(e.target.value) })
                }
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Descripción (opcional)</label>
              <input
                value={tarifaForm.descripcion || ''}
                onChange={(e) => setTarifaForm({ ...tarifaForm, descripcion: e.target.value })}
                placeholder="Condiciones de la oferta"
                className="input-field"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <button type="submit" className="btn-primary py-2 text-xs">
                <Plus className="h-3.5 w-3.5" />
                Añadir tarifa
              </button>
            </div>
          </form>

          {tarifas.length === 0 ? (
            <div className="space-y-3 rounded-2xl border border-dashed border-earth-300 p-5 text-center">
              <p className="text-sm text-earth-700">
                No hay tarifas personalizadas creadas todavía (la cuota base por defecto es 10,00 €/mes).
              </p>
              <button
                type="button"
                onClick={handleSeedTarifasBase}
                className="btn-secondary py-2 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Cargar tarifas iniciales (General 10 €, Bienvenida 5 €, Grupo 8 €)
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-earth-200">
              {tarifas.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-forest-950">{t.nombre}</p>
                      <StatusBadge status={t.activa ? 'activo' : 'inactivo'} label={t.tipo} />
                    </div>
                    {t.descripcion && <p className="text-xs text-earth-700">{t.descripcion}</p>}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-forest-900">
                      {formatCurrency(t.importeMensual)}/mes
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleTarifa(t)}
                      className="text-xs font-semibold text-forest-700 hover:underline"
                    >
                      {t.activa ? 'Desactivar' : 'Activar'}
                    </button>
                    {profile?.role === 'admin' && (
                      <button
                        type="button"
                        onClick={() => handleDeleteTarifa(t)}
                        className="rounded-lg p-1 text-earth-700 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Modal>

      {/* Modal Generación masiva del mes */}
      <Modal
        open={generarMesOpen}
        onClose={() => setGenerarMesOpen(false)}
        title="Generar cuotas mensuales"
      >
        <form onSubmit={handleGenerarCuotasMes} className="space-y-4">
          <p className="text-sm text-earth-800">
            Se emitirá el recibo pendiente del mes seleccionado para cada socio <strong>activo</strong>{' '}
            que aún no tenga cuota generada en ese periodo, aplicando su cuota actual (10,00 € o su tarifa/oferta).
          </p>
          <div>
            <label className="label-field">Mes / Periodo</label>
            <input
              type="month"
              required
              value={periodoMasivo}
              onChange={(e) => setPeriodoMasivo(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setGenerarMesOpen(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={generando} className="btn-primary">
              {generando ? 'Generando...' : 'Generar cuotas del mes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Cuotas, Pagos y Adeudos de un socio */}
      <Modal
        open={Boolean(cuotasSocio)}
        onClose={() => setCuotasSocio(null)}
        title={
          cuotasSocio
            ? `Cuotas de ${cuotasSocio.nombre} ${cuotasSocio.apellidos}`
            : 'Cuotas del socio'
        }
      >
        {cuotasSocio && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-earth-50 p-3">
                <p className="text-xs text-earth-700">Cuota mensual</p>
                <p className="font-semibold text-forest-950">
                  {formatCurrency(cuotasSocio.cuotaMensual ?? 10)}
                </p>
                <p className="text-[11px] text-earth-700">
                  {cuotasSocio.tarifaNombre || 'General'}
                </p>
              </div>
              <div className="rounded-xl bg-forest-50 p-3">
                <p className="text-xs text-forest-800">Total pagado</p>
                <p className="font-semibold text-forest-900">
                  {formatCurrency(resumenPorSocio.get(cuotasSocio.id)?.pagado ?? 0)}
                </p>
              </div>
              <div className="rounded-xl bg-red-50 p-3">
                <p className="text-xs text-red-800">Total adeudado</p>
                <p className="font-semibold text-red-900">
                  {formatCurrency(resumenPorSocio.get(cuotasSocio.id)?.adeudado ?? 0)}
                </p>
              </div>
            </div>

            <form
              onSubmit={handleEmitirCuotaIndividual}
              className="grid gap-3 rounded-2xl border border-earth-200 bg-earth-50 p-4 sm:grid-cols-3"
            >
              <div>
                <label className="label-field">Periodo</label>
                <input
                  type="month"
                  required
                  value={nuevoPeriodo}
                  onChange={(e) => setNuevoPeriodo(e.target.value)}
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
                  value={nuevoImporte}
                  onChange={(e) => setNuevoImporte(Number(e.target.value))}
                  className="input-field"
                />
              </div>
              <div className="flex items-end">
                <button type="submit" className="btn-primary w-full py-2.5 text-xs">
                  <Plus className="h-3.5 w-3.5" />
                  Emitir cuota
                </button>
              </div>
            </form>

            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold text-forest-950">
                Historial de cuotas
              </h3>
              <select
                value={metodoCobro}
                onChange={(e) =>
                  setMetodoCobro(e.target.value as NonNullable<CuotaSocio['metodoPago']>)
                }
                className="input-field w-44 py-1.5 text-xs"
              >
                <option value="transferencia">Cobro: Transferencia</option>
                <option value="domiciliacion">Cobro: Domiciliación</option>
                <option value="efectivo">Cobro: Efectivo</option>
                <option value="tarjeta">Cobro: Tarjeta</option>
              </select>
            </div>

            {cuotasDelSocioSeleccionado.length === 0 ? (
              <p className="text-center text-sm text-earth-700">
                No hay cuotas emitidas para este socio todavía.
              </p>
            ) : (
              <ul className="divide-y divide-earth-200">
                {cuotasDelSocioSeleccionado.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                    <div>
                      <p className="font-semibold text-forest-950">
                        {c.periodo} · {formatCurrency(c.importe)}
                      </p>
                      <p className="text-xs text-earth-700">
                        {c.estado === 'pagada'
                          ? `Pagada el ${formatDate(c.fechaPago)} (${c.metodoPago || '—'})`
                          : `Emitida el ${formatDate(c.fechaEmision)}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        status={c.estado === 'pagada' ? 'pagado' : 'pendiente'}
                        label={c.estado === 'pagada' ? 'Pagada' : 'Adeudo'}
                      />
                      {c.estado === 'pendiente' ? (
                        <button
                          type="button"
                          onClick={() => handleCobrarCuota(c)}
                          className="btn-primary py-1 text-xs"
                        >
                          Registrar pago
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleMarcarPendiente(c)}
                          className="btn-secondary py-1 text-xs"
                        >
                          Marcar adeudo
                        </button>
                      )}
                      {canSyncAccounting && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCuota(c)}
                          className="rounded-lg p-1 text-earth-700 hover:bg-red-50 hover:text-red-700"
                          title="Eliminar recibo"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
