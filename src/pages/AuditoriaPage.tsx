import { useEffect, useMemo, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { orderBy, subscribeCollection } from '../services/firestoreService';
import type { AuditLog } from '../types/domain';
import { EmptyState, formatDate, PageHeader, StatusBadge } from '../components/ui';

export function AuditoriaPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [moduloFilter, setModuloFilter] = useState<string>('todos');

  useEffect(() => {
    return subscribeCollection<AuditLog>('auditoria', setLogs, undefined, [orderBy('fecha', 'desc')]);
  }, []);

  const filtered = useMemo(
    () => logs.filter((l) => moduloFilter === 'todos' || l.modulo === moduloFilter),
    [logs, moduloFilter]
  );

  return (
    <div>
      <PageHeader
        title="Registro de Auditoría"
        subtitle="Trazabilidad inmutable de operaciones críticas por usuario, rol y módulo"
        actions={
          <select
            value={moduloFilter}
            onChange={(e) => setModuloFilter(e.target.value)}
            className="input-field w-48"
          >
            <option value="todos">Todos los módulos</option>
            <option value="socios">Socios</option>
            <option value="solicitudes">Solicitudes</option>
            <option value="usuarios">Usuarios</option>
            <option value="contabilidad">Contabilidad</option>
            <option value="ingresos">Ingresos</option>
            <option value="gastos">Gastos</option>
            <option value="subvenciones">Subvenciones</option>
            <option value="presupuestos">Presupuestos</option>
            <option value="documentacion">Documentación</option>
            <option value="informes">Informes</option>
          </select>
        }
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Sin registros de auditoría"
          description="Las acciones realizadas en los módulos quedarán registradas aquí de forma inmutable."
          icon={<ShieldCheck className="h-6 w-6" />}
        />
      ) : (
        <div className="card-elegant overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-earth-200 bg-earth-100/60 text-xs uppercase tracking-wider text-forest-800">
                <tr>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Módulo</th>
                  <th className="px-4 py-3">Acción</th>
                  <th className="px-4 py-3">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-earth-200/70">
                {filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-earth-50/70">
                    <td className="px-4 py-3 text-xs text-earth-700">{formatDate(log.fecha)}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-forest-950">{log.actorEmail}</p>
                      <p className="text-[11px] uppercase text-earth-700">{log.actorRole}</p>
                    </td>
                    <td className="px-4 py-3 capitalize text-forest-900">{log.modulo}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={log.accion} />
                    </td>
                    <td className="px-4 py-3 text-earth-800">{log.detalle}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
