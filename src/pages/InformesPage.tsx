import { useEffect, useState } from 'react';
import { BarChart3, Download, FileSpreadsheet, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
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

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escape = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function InformesPage() {
  const { profile, canRead, canDelete, auditActor } = useAuth();
  const [socios, setSocios] = useState<Socio[]>([]);
  const [ingresos, setIngresos] = useState<Ingreso[]>([]);
  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [subvenciones, setSubvenciones] = useState<Subvencion[]>([]);
  const [actividades, setActividades] = useState<Actividad[]>([]);
  const [informes, setInformes] = useState<InformeGuardado[]>([]);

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

  const exportSocios = async () => {
    downloadCsv(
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
    downloadCsv(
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
