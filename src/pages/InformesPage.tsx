import { useEffect, useMemo, useState } from 'react';
import { BarChart3, Download, FileSpreadsheet, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { downloadCsvFile } from '../lib/calendarExport';
import {
  createDocument,
  orderBy,
  recordAudit,
  removeDocument,
  subscribeCollection,
} from '../services/firestoreService';
import type {
  Actividad,
  Gasto,
  InformeGuardado,
  Ingreso,
  Socio,
  Subvencion,
} from '../types/domain';
import { formatCurrency, formatDate, PageHeader, StatCard } from '../components/ui';

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export function InformesPage() {
  const { profile, canRead, canDelete, auditActor } = useAuth();
  const [socios, setSocios] = useState<Socio[]>([]);
  const [ingresos, setIngresos] = useState<Ingreso[]>([]);
  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [subvenciones, setSubvenciones] = useState<Subvencion[]>([]);
  const [actividades, setActividades] = useState<Actividad[]>([]);
  const [informes, setInformes] = useState<InformeGuardado[]>([]);
  const [chartYear, setChartYear] = useState(String(new Date().getFullYear()));

  useEffect(() => {
    const unsubs: Array<() => void> = [];
    if (canRead('socios')) unsubs.push(subscribeCollection<Socio>('socios', setSocios));
    if (canRead('ingresos')) unsubs.push(subscribeCollection<Ingreso>('ingresos', setIngresos));
    if (canRead('gastos')) unsubs.push(subscribeCollection<Gasto>('gastos', setGastos));
    if (canRead('subvenciones')) unsubs.push(subscribeCollection<Subvencion>('subvenciones', setSubvenciones));
    if (canRead('actividades')) unsubs.push(subscribeCollection<Actividad>('actividades', setActividades));
    unsubs.push(
      subscribeCollection<InformeGuardado>('informes', setInformes, undefined, [
        orderBy('fechaGeneracion', 'desc'),
      ])
    );
    return () => unsubs.forEach((u) => u());
  }, [canRead]);

  const totalIngresos = ingresos.reduce((acc, i) => acc + (i.importe || 0), 0);
  const totalGastos = gastos.reduce((acc, g) => acc + (g.importe || 0), 0);
  const totalSubvenciones = subvenciones.reduce((acc, s) => acc + (s.importeConcedido || 0), 0);

  const availableYears = useMemo(() => {
    const years = new Set<string>([String(new Date().getFullYear())]);
    ingresos.forEach((i) => i.fecha && years.add(i.fecha.slice(0, 4)));
    gastos.forEach((g) => g.fecha && years.add(g.fecha.slice(0, 4)));
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [ingresos, gastos]);

  const monthlySeries = useMemo(() => {
    const data = MESES.map((label) => ({ label, ingresos: 0, gastos: 0 }));
    for (const i of ingresos) {
      if (String(i.fecha || '').startsWith(chartYear)) {
        const m = Number(i.fecha.slice(5, 7)) - 1;
        if (m >= 0 && m < 12) data[m].ingresos += i.importe || 0;
      }
    }
    for (const g of gastos) {
      if (String(g.fecha || '').startsWith(chartYear)) {
        const m = Number(g.fecha.slice(5, 7)) - 1;
        if (m >= 0 && m < 12) data[m].gastos += g.importe || 0;
      }
    }
    return data;
  }, [ingresos, gastos, chartYear]);

  const maxMonthlyValue = Math.max(
    1,
    ...monthlySeries.map((d) => Math.max(d.ingresos, d.gastos))
  );

  const exportSocios = async () => {
    downloadCsvFile(
      'casino-espana-socios.csv',
      ['Numero', 'Nombre', 'Apellidos', 'DNI', 'Email', 'Estado', 'Cuota'],
      socios.map((s) => [s.numeroSocio, s.nombre, s.apellidos, s.dni, s.email, s.estado, s.cuotaMensual])
    );
    if (auditActor) {
      await recordAudit(auditActor, 'informes', 'exportar', 'Exportación CSV del padrón de socios');
    }
  };

  const exportEconomico = async () => {
    const rows: Array<Array<string | number>> = [
      ...ingresos.map((i) => ['Ingreso', i.fecha, i.concepto, i.metodoPago, i.estado, i.importe]),
      ...gastos.map((g) => ['Gasto', g.fecha, g.concepto, g.metodoPago, g.estado, -g.importe]),
    ];
    downloadCsvFile(
      'casino-espana-economico.csv',
      ['Tipo', 'Fecha', 'Concepto', 'Metodo', 'Estado', 'Importe'],
      rows
    );
    if (auditActor) {
      await recordAudit(auditActor, 'informes', 'exportar', 'Exportación CSV económico (ingresos y gastos)');
    }
  };

  const guardarResumen = async () => {
    if (!profile || !auditActor) return;
    const resumen = `Socios activos: ${socios.filter((s) => s.estado === 'activo').length} | Ingresos: ${formatCurrency(
      totalIngresos
    )} | Gastos: ${formatCurrency(totalGastos)} | Subvenciones concedidas: ${formatCurrency(
      totalSubvenciones
    )} | Actividades: ${actividades.length}`;

    await createDocument(
      'informes',
      {
        titulo: `Informe Ejecutivo ${new Date().toLocaleDateString('es-ES')}`,
        tipo: 'integral',
        periodo: String(new Date().getFullYear()),
        resumen,
        generadoPorUid: profile.uid,
        generadoPorNombre: profile.displayName || profile.email,
        fechaGeneracion: new Date().toISOString(),
      },
      {
        actor: auditActor,
        modulo: 'informes',
        detalle: 'Generado y archivado informe ejecutivo integral',
      }
    );
  };

  return (
    <div>
      <PageHeader
        title="Informes y Analítica"
        subtitle="Consolidación de indicadores sociales, económicos y exportación CSV"
        actions={
          <div className="flex flex-wrap gap-2">
            {canRead('socios') && (
              <button type="button" onClick={exportSocios} className="btn-secondary">
                <Download className="h-4 w-4" />
                Exportar Socios CSV
              </button>
            )}
            {canRead('ingresos') && (
              <button type="button" onClick={exportEconomico} className="btn-secondary">
                <FileSpreadsheet className="h-4 w-4" />
                Exportar Economía CSV
              </button>
            )}
            <button type="button" onClick={guardarResumen} className="btn-primary">
              <BarChart3 className="h-4 w-4" />
              Archivar informe
            </button>
          </div>
        }
      />

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {canRead('socios') && (
          <StatCard label="Padrón de Socios" value={socios.length} tone="forest" />
        )}
        {canRead('ingresos') && (
          <StatCard label="Ingresos Acumulados" value={formatCurrency(totalIngresos)} tone="forest" />
        )}
        {canRead('gastos') && (
          <StatCard label="Gastos Acumulados" value={formatCurrency(totalGastos)} tone="earth" />
        )}
        {canRead('subvenciones') && (
          <StatCard
            label="Subvenciones Concedidas"
            value={formatCurrency(totalSubvenciones)}
            tone="earth"
          />
        )}
      </div>

      {(canRead('ingresos') || canRead('gastos')) && (
        <div className="card-elegant mb-8 p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-semibold text-forest-950">
                Comparativa Mensual: Ingresos vs. Gastos
              </h2>
              <div className="mt-1 flex items-center gap-4 text-xs text-earth-700">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-forest-700" />
                  Ingresos
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-earth-500" />
                  Gastos
                </span>
              </div>
            </div>
            <select
              value={chartYear}
              onChange={(e) => setChartYear(e.target.value)}
              className="input-field w-28 py-1.5 text-sm"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-6 gap-2 sm:grid-cols-12">
            {monthlySeries.map((d) => {
              const incH = Math.round((d.ingresos / maxMonthlyValue) * 100);
              const gasH = Math.round((d.gastos / maxMonthlyValue) * 100);
              return (
                <div key={d.label} className="flex flex-col items-center gap-1">
                  <div
                    className="flex h-36 w-full items-end justify-center gap-1 rounded-lg bg-earth-100/50 px-1 pt-2"
                    title={`${d.label} ${chartYear} — Ingresos: ${formatCurrency(d.ingresos)} | Gastos: ${formatCurrency(d.gastos)}`}
                  >
                    <div
                      className="w-2.5 rounded-t bg-forest-700 transition-all"
                      style={{ height: `${Math.max(d.ingresos > 0 ? 4 : 0, incH)}%` }}
                    />
                    <div
                      className="w-2.5 rounded-t bg-earth-500 transition-all"
                      style={{ height: `${Math.max(d.gastos > 0 ? 4 : 0, gasH)}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-earth-700">{d.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="card-elegant p-6">
        <h2 className="mb-4 font-display text-2xl font-semibold text-forest-950">
          Histórico de Informes Archivados
        </h2>
        {informes.length === 0 ? (
          <p className="text-sm text-earth-700">
            Pulsa «Archivar informe» para guardar una instantánea fechada de la situación actual.
          </p>
        ) : (
          <ul className="divide-y divide-earth-200">
            {informes.map((inf) => (
              <li key={inf.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-forest-950">{inf.titulo}</p>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-earth-700">
                      {formatDate(inf.fechaGeneracion)} · {inf.generadoPorNombre}
                    </span>
                    {canDelete('informes') && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!auditActor || !window.confirm(`¿Eliminar el informe "${inf.titulo}"?`)) {
                            return;
                          }
                          await removeDocument('informes', inf.id, {
                            actor: auditActor,
                            modulo: 'informes',
                            detalle: `Eliminado informe "${inf.titulo}"`,
                          });
                        }}
                        className="rounded-lg p-1 text-earth-700 hover:bg-red-50 hover:text-red-700"
                        title="Eliminar informe"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-1 text-sm text-earth-800">{inf.resumen}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
