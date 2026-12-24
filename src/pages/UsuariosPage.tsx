import { useEffect, useState } from 'react';
import { Shield, Trash2, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { orderBy, removeDocument, subscribeCollection, updateDocument } from '../services/firestoreService';
import { ROLE_LABELS, type Role, type UserProfile } from '../types/domain';
import { EmptyState, formatDate, PageHeader, StatusBadge } from '../components/ui';

const ROLES: Role[] = ['admin', 'tesorero', 'secretario', 'socio'];

export function UsuariosPage() {
  const { profile, canWrite, canDelete, auditActor } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);

  useEffect(() => {
    return subscribeCollection<UserProfile>('users', setUsers, undefined, [orderBy('createdAt', 'desc')]);
  }, []);

  const handleRoleChange = async (target: UserProfile, newRole: Role) => {
    if (!auditActor || !canWrite('usuarios')) return;
    if (target.uid === profile?.uid && newRole !== 'admin') {
      window.alert('No puedes quitarte el rol de administrador a ti mismo.');
      return;
    }
    await updateDocument(
      'users',
      target.id,
      { role: newRole, updatedAt: new Date().toISOString() },
      {
        actor: auditActor,
        modulo: 'usuarios',
        detalle: `Cambio de rol para ${target.email} a ${newRole}`,
      }
    );
  };

  const handleToggleActive = async (target: UserProfile) => {
    if (!auditActor || !canWrite('usuarios')) return;
    if (target.uid === profile?.uid) {
      window.alert('No puedes desactivar tu propia cuenta.');
      return;
    }
    await updateDocument(
      'users',
      target.id,
      { activo: !target.activo, updatedAt: new Date().toISOString() },
      {
        actor: auditActor,
        modulo: 'usuarios',
        detalle: `${!target.activo ? 'Activado' : 'Desactivado'} usuario ${target.email}`,
      }
    );
  };

  const handleDelete = async (target: UserProfile) => {
    if (!auditActor || !canDelete('usuarios')) return;
    if (target.uid === profile?.uid) {
      window.alert('No puedes eliminar tu propia cuenta.');
      return;
    }
    if (!window.confirm(`¿Eliminar el perfil de usuario ${target.email}?`)) return;
    await removeDocument('users', target.id, {
      actor: auditActor,
      modulo: 'usuarios',
      detalle: `Eliminado perfil de usuario ${target.email}`,
    });
  };

  return (
    <div>
      <PageHeader
        title="Usuarios y Roles"
        subtitle="Control de acceso, activación de cuentas y asignación de responsabilidades"
      />

      {users.length === 0 ? (
        <EmptyState
          title="Sin usuarios"
          description="No hay cuentas registradas en el sistema."
          icon={<UserCheck className="h-6 w-6" />}
        />
      ) : (
        <div className="card-elegant overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-earth-200 bg-earth-100/60 text-xs uppercase tracking-wider text-forest-800">
                <tr>
                  <th className="px-4 py-3">Usuario</th>
                  <th className="px-4 py-3">Rol asignado</th>
                  <th className="px-4 py-3">Alta</th>
                  <th className="px-4 py-3">Estado</th>
                  {(canWrite('usuarios') || canDelete('usuarios')) && (
                    <th className="px-4 py-3 text-right">Gestión</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-earth-200/70">
                {users.map((u) => {
                  const raw = u as unknown as Record<string, unknown>;
                  const effectiveRole = (u.role ?? raw.roleId ?? 'socio') as Role;
                  const effectiveActivo = Boolean(u.activo ?? raw.active ?? false);
                  return (
                  <tr key={u.id} className="hover:bg-earth-50/70">
                    <td className="px-4 py-3">
                      <p className="font-medium text-forest-950">{u.displayName}</p>
                      <p className="text-xs text-earth-700">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      {canWrite('usuarios') ? (
                        <select
                          value={effectiveRole}
                          onChange={(e) => handleRoleChange(u, e.target.value as Role)}
                          className="input-field max-w-[210px] py-1.5 text-xs"
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-forest-900">
                          <Shield className="h-3.5 w-3.5 text-forest-700" />
                          {ROLE_LABELS[effectiveRole]}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-earth-700">{formatDate(u.createdAt)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        status={effectiveActivo ? 'activo' : 'pendiente'}
                        label={effectiveActivo ? 'Activo' : 'Pendiente'}
                      />
                    </td>
                    {(canWrite('usuarios') || canDelete('usuarios')) && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          {canWrite('usuarios') && (
                            <button
                              type="button"
                              onClick={() => handleToggleActive(u)}
                              className={effectiveActivo ? 'btn-secondary py-1.5 text-xs' : 'btn-primary py-1.5 text-xs'}
                            >
                              {effectiveActivo ? 'Desactivar' : 'Activar acceso'}
                            </button>
                          )}
                          {canDelete('usuarios') && u.uid !== profile?.uid && (
                            <button
                              type="button"
                              onClick={() => handleDelete(u)}
                              className="rounded-lg p-1.5 text-earth-700 hover:bg-red-50 hover:text-red-700"
                              title="Eliminar usuario"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
