import { useEffect, useMemo, useState } from 'react';
import { Search, ShieldCheck } from 'lucide-react';
import { limit, orderBy, subscribeCollection } from '../services/firestoreService';
import type { AuditLog } from '../types/domain';
import { EmptyState, formatDate, PageHeader, StatusBadge } from '../components/ui';

export function AuditoriaPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [moduloFilter, setModuloFilter] = useState<string>('todos');
  const [accionFilter, setAccionFilter] = useState<string>('todas');
  const [search, setSearch] = useState('');

  useEffect(() => {
    // Límite para no leer el histórico completo en cada carga (plan gratuito).
    return subscribeCollection<AuditLog>('auditoria', setLogs, undefined, [
      orderBy('fecha', 'desc'),
      limit(200),
    ]);
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (moduloFilter !== 'todos' && l.modulo !== moduloFilter) return false;
      if (accionFilter !== 'todas' && l.accion !== accionFilter) return false;
      if (q) {
        const hay = `${l.actorEmail} ${l.actorRole} ${l.modulo} ${l.detalle}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, moduloFilter, accionFilter, search]);

  return (
    <div>
      <PageHeader
        title="Registro de Auditoría"
        subtitle="Trazabilidad inmutable de operaciones críticas por usuario, rol y módulo"
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-earth-600" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar usuario o detalle..."
            className="input-field pl-9"
          />
        </div>
        <select
          value={moduloFilter}
          onChange={(e) => setModuloFilter(e.target.value)}
          className="input-field"
        >
          <option value="todos">Todos los módulos</option>
          <option value="socios">Socios</option>
          <option value="solicitudes">Solicitudes</option>
          <option value="usuarios">Usuarios</option>
          <option value="calendario">Calendario</option>
          <option value="actividades">Actividades</option>
          <option value="inscripciones">Inscripciones</option>
          <option value="contabilidad">Contabilidad</option>
          <option value="ingresos">Ingresos</option>
          <option value="gastos">Gastos</option>
          <option value="subvenciones">Subvenciones</option>
          <option value="presupuestos">Presupuestos</option>
          <option value="documentacion">Documentación</option>
          <option value="informes">Informes</option>
          <option value="galeria">Galería</option>
          <option value="web_contenido">Contenido Web</option>
        </select>
        <select
          value={accionFilter}
          onChange={(e) => setAccionFilter(e.target.value)}
          className="input-field"
        >
          <option value="todas">Todas las acciones</option>
          <option value="crear">Crear</option>
          <option value="editar">Editar</option>
          <option value="eliminar">Eliminar</option>
          <option value="aprobar">Aprobar</option>
          <option value="rechazar">Rechazar</option>
          <option value="exportar">Exportar</option>
          <option value="acceso">Acceso</option>
        </select>
      </div>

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
