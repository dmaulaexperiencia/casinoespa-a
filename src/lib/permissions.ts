import type { ModuleKey, Role, VisibilidadDocumento } from '../types/domain';

interface ModulePolicy {
  read: Role[];
  write: Role[];
  remove: Role[];
}

const MODULE_POLICIES: Record<ModuleKey, ModulePolicy> = {
  dashboard: {
    read: ['admin', 'tesorero', 'secretario', 'socio'],
    write: ['admin', 'tesorero', 'secretario'],
    remove: ['admin'],
  },
  socios: {
    read: ['admin', 'secretario', 'tesorero'],
    write: ['admin', 'secretario', 'tesorero'],
    remove: ['admin'],
  },
  solicitudes: {
    read: ['admin', 'secretario', 'socio'],
    write: ['admin', 'secretario', 'socio'],
    remove: ['admin'],
  },
  usuarios: {
    read: ['admin', 'secretario'],
    write: ['admin'],
    remove: ['admin'],
  },
  categorias: {
    read: ['admin', 'tesorero', 'secretario', 'socio'],
    write: ['admin', 'secretario', 'tesorero'],
    remove: ['admin', 'secretario', 'tesorero'],
  },
  calendario: {
    read: ['admin', 'tesorero', 'secretario', 'socio'],
    write: ['admin', 'secretario'],
    remove: ['admin', 'secretario'],
  },
  actividades: {
    read: ['admin', 'tesorero', 'secretario', 'socio'],
    write: ['admin', 'secretario'],
    remove: ['admin'],
  },
  inscripciones: {
    read: ['admin', 'tesorero', 'secretario', 'socio'],
    write: ['admin', 'secretario', 'socio'],
    remove: ['admin', 'secretario'],
  },
  contabilidad: {
    read: ['admin', 'tesorero', 'secretario'],
    write: ['admin', 'tesorero'],
    remove: ['admin'],
  },
  ingresos: {
    read: ['admin', 'tesorero'],
    write: ['admin', 'tesorero'],
    remove: ['admin'],
  },
  gastos: {
    read: ['admin', 'tesorero'],
    write: ['admin', 'tesorero'],
    remove: ['admin'],
  },
  subvenciones: {
    read: ['admin', 'tesorero', 'secretario'],
    write: ['admin', 'tesorero'],
    remove: ['admin'],
  },
  presupuestos: {
    read: ['admin', 'tesorero'],
    write: ['admin', 'tesorero'],
    remove: ['admin'],
  },
  documentacion: {
    read: ['admin', 'tesorero', 'secretario', 'socio'],
    write: ['admin', 'secretario', 'tesorero'],
    remove: ['admin', 'secretario'],
  },
  informes: {
    read: ['admin', 'tesorero', 'secretario'],
    write: ['admin', 'tesorero', 'secretario'],
    remove: ['admin'],
  },
  auditoria: {
    read: ['admin', 'tesorero', 'secretario'],
    write: [], // La auditoría es de solo inserción desde el servicio, nunca editable manualmente
    remove: [],
  },
  galeria: {
    read: ['admin', 'secretario', 'tesorero', 'socio'],
    write: ['admin', 'secretario'],
    remove: ['admin', 'secretario'],
  },
  web_contenido: {
    read: ['admin', 'secretario', 'tesorero', 'socio'],
    write: ['admin', 'secretario'],
    remove: ['admin'],
  },
};

export function isStaffRole(role: Role | undefined): role is 'admin' | 'tesorero' | 'secretario' {
  return role === 'admin' || role === 'tesorero' || role === 'secretario';
}

export function canAccessModule(role: Role | undefined, module: ModuleKey): boolean {
  if (!role) return false;
  return MODULE_POLICIES[module].read.includes(role);
}

export function canSeeModuleInAdmin(role: Role | undefined, module: ModuleKey): boolean {
  if (!role) return false;
  if (module === 'dashboard') return canAccessModule(role, 'dashboard');
  if (module === 'auditoria') return canAccessModule(role, 'auditoria');
  if (module === 'contabilidad' && role === 'secretario') return true;
  return canWriteModule(role, module);
}

export function canManageInscripciones(role: Role | undefined): boolean {
  return role === 'admin' || role === 'secretario';
}

export function canViewJuntaEvents(role: Role | undefined): boolean {
  return canAccessModule(role, 'calendario') && isStaffRole(role);
}

export function allowedDocumentVisibilities(role: Role | undefined): VisibilidadDocumento[] {
  if (!role) return [];
  const visibilities: VisibilidadDocumento[] = [
    'socios',
    'junta',
    'tesoreria',
    'secretaria',
  ];
  return visibilities.filter((v) => canViewDocument(role, v));
}

export function canWriteModule(role: Role | undefined, module: ModuleKey): boolean {
  if (!role) return false;
  return MODULE_POLICIES[module].write.includes(role);
}

export function canDeleteInModule(role: Role | undefined, module: ModuleKey): boolean {
  if (!role) return false;
  return MODULE_POLICIES[module].remove.includes(role);
}

export function canViewDocument(role: Role | undefined, visibilidad: VisibilidadDocumento): boolean {
  if (!role) return false;
  if (role === 'admin') return true;
  if (visibilidad === 'socios') return true;
  if (visibilidad === 'junta') return role === 'secretario' || role === 'tesorero';
  if (visibilidad === 'tesoreria') return role === 'tesorero';
  if (visibilidad === 'secretaria') return role === 'secretario';
  return false;
}
