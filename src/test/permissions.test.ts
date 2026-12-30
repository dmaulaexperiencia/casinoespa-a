import { describe, expect, it } from 'vitest';
import {
  allowedDocumentVisibilities,
  canAccessModule,
  canDeleteInModule,
  canManageInscripciones,
  canSeeModuleInAdmin,
  canViewDocument,
  canViewJuntaEvents,
  canWriteModule,
  isStaffRole,
} from '../lib/permissions';
import type { ModuleKey, Role } from '../types/domain';

describe('Matriz de permisos por rol (RBAC)', () => {
  const allModules: ModuleKey[] = [
    'dashboard',
    'socios',
    'solicitudes',
    'usuarios',
    'categorias',
    'calendario',
    'actividades',
    'inscripciones',
    'contabilidad',
    'ingresos',
    'gastos',
    'subvenciones',
    'presupuestos',
    'documentacion',
    'informes',
    'auditoria',
    'galeria',
    'web_contenido',
  ];

  it('deniega todo acceso si el rol es undefined', () => {
    for (const mod of allModules) {
      expect(canAccessModule(undefined, mod)).toBe(false);
      expect(canWriteModule(undefined, mod)).toBe(false);
      expect(canDeleteInModule(undefined, mod)).toBe(false);
    }
  });

  it('admin tiene acceso completo excepto edición/borrado en auditoría', () => {
    for (const mod of allModules) {
      expect(canAccessModule('admin', mod)).toBe(true);
      if (mod === 'auditoria') {
        expect(canWriteModule('admin', mod)).toBe(false);
        expect(canDeleteInModule('admin', mod)).toBe(false);
      } else {
        expect(canWriteModule('admin', mod)).toBe(true);
        expect(canDeleteInModule('admin', mod)).toBe(true);
      }
    }
  });

  it('socio no puede acceder a información económica, usuarios, socios globales ni auditoría', () => {
    const forbiddenForSocio: ModuleKey[] = [
      'socios',
      'usuarios',
      'contabilidad',
      'ingresos',
      'gastos',
      'subvenciones',
      'presupuestos',
      'informes',
      'auditoria',
    ];
    for (const mod of forbiddenForSocio) {
      expect(canAccessModule('socio', mod)).toBe(false);
      expect(canWriteModule('socio', mod)).toBe(false);
      expect(canDeleteInModule('socio', mod)).toBe(false);
    }

    // Socio sí puede acceder a su área social
    expect(canAccessModule('socio', 'dashboard')).toBe(true);
    expect(canAccessModule('socio', 'calendario')).toBe(true);
    expect(canAccessModule('socio', 'actividades')).toBe(true);
    expect(canAccessModule('socio', 'inscripciones')).toBe(true);
    expect(canWriteModule('socio', 'inscripciones')).toBe(true);
    expect(canWriteModule('socio', 'solicitudes')).toBe(true);
  });

  it('tesorero gestiona módulos económicos y socios, pero no usuarios', () => {
    const economicModules: ModuleKey[] = [
      'contabilidad',
      'ingresos',
      'gastos',
      'subvenciones',
      'presupuestos',
    ];
    for (const mod of economicModules) {
      expect(canAccessModule('tesorero', mod)).toBe(true);
      expect(canWriteModule('tesorero', mod)).toBe(true);
    }

    expect(canAccessModule('tesorero', 'usuarios')).toBe(false);
    expect(canWriteModule('tesorero', 'socios')).toBe(true);
    expect(canDeleteInModule('tesorero', 'contabilidad')).toBe(false);
  });

  it('secretario gestiona socios, solicitudes, actividades, calendario y documentación y ve contabilidad en solo lectura', () => {
    expect(canWriteModule('secretario', 'socios')).toBe(true);
    expect(canWriteModule('secretario', 'solicitudes')).toBe(true);
    expect(canWriteModule('secretario', 'actividades')).toBe(true);
    expect(canWriteModule('secretario', 'calendario')).toBe(true);
    expect(canWriteModule('secretario', 'documentacion')).toBe(true);

    expect(canAccessModule('secretario', 'contabilidad')).toBe(true);
    expect(canSeeModuleInAdmin('secretario', 'contabilidad')).toBe(true);
    expect(canWriteModule('secretario', 'contabilidad')).toBe(false);
    expect(canDeleteInModule('secretario', 'contabilidad')).toBe(false);

    expect(canAccessModule('secretario', 'ingresos')).toBe(false);
    expect(canAccessModule('secretario', 'gastos')).toBe(false);
    expect(canWriteModule('secretario', 'usuarios')).toBe(false);
    expect(canSeeModuleInAdmin('secretario', 'usuarios')).toBe(false);
    expect(canSeeModuleInAdmin('secretario', 'subvenciones')).toBe(false);
  });

  it('canSeeModuleInAdmin oculta módulos sin permiso de administración salvo excepciones', () => {
    expect(canSeeModuleInAdmin(undefined, 'dashboard')).toBe(false);

    // Socio no ve módulos de administración que no gestiona
    expect(canSeeModuleInAdmin('socio', 'dashboard')).toBe(true);
    expect(canSeeModuleInAdmin('socio', 'galeria')).toBe(false);
    expect(canSeeModuleInAdmin('socio', 'web_contenido')).toBe(false);
    expect(canSeeModuleInAdmin('socio', 'categorias')).toBe(false);
    expect(canSeeModuleInAdmin('socio', 'calendario')).toBe(false);
    expect(canSeeModuleInAdmin('socio', 'actividades')).toBe(false);
    expect(canSeeModuleInAdmin('socio', 'documentacion')).toBe(false);
    expect(canSeeModuleInAdmin('socio', 'contabilidad')).toBe(false);

    // Tesorero no ve módulos que no administra
    expect(canSeeModuleInAdmin('tesorero', 'contabilidad')).toBe(true);
    expect(canSeeModuleInAdmin('tesorero', 'calendario')).toBe(false);
    expect(canSeeModuleInAdmin('tesorero', 'actividades')).toBe(false);
    expect(canSeeModuleInAdmin('tesorero', 'inscripciones')).toBe(false);
    expect(canSeeModuleInAdmin('tesorero', 'galeria')).toBe(false);
    expect(canSeeModuleInAdmin('tesorero', 'web_contenido')).toBe(false);

    // Admin ve todos los módulos incluyendo auditoría
    for (const mod of allModules) {
      expect(canSeeModuleInAdmin('admin', mod)).toBe(true);
    }
  });

  it('visibilidad documental respeta los niveles por rol', () => {
    const cases: Array<{ role: Role; vis: 'socios' | 'junta' | 'tesoreria' | 'secretaria'; expected: boolean }> = [
      { role: 'socio', vis: 'socios', expected: true },
      { role: 'socio', vis: 'junta', expected: false },
      { role: 'socio', vis: 'tesoreria', expected: false },
      { role: 'socio', vis: 'secretaria', expected: false },
      { role: 'secretario', vis: 'junta', expected: true },
      { role: 'secretario', vis: 'secretaria', expected: true },
      { role: 'secretario', vis: 'tesoreria', expected: false },
      { role: 'tesorero', vis: 'junta', expected: true },
      { role: 'tesorero', vis: 'tesoreria', expected: true },
      { role: 'tesorero', vis: 'secretaria', expected: false },
      { role: 'admin', vis: 'tesoreria', expected: true },
      { role: 'admin', vis: 'secretaria', expected: true },
    ];
    for (const c of cases) {
      expect(canViewDocument(c.role, c.vis)).toBe(c.expected);
    }
  });

  it('isStaffRole solo reconoce roles internos activos de la junta', () => {
    expect(isStaffRole('admin')).toBe(true);
    expect(isStaffRole('secretario')).toBe(true);
    expect(isStaffRole('tesorero')).toBe(true);
    expect(isStaffRole('socio')).toBe(false);
    expect(isStaffRole(undefined)).toBe(false);
  });

  it('solo Admin/Secretaría pueden gestionar inscripciones; tesorería solo lee', () => {
    expect(canManageInscripciones('admin')).toBe(true);
    expect(canManageInscripciones('secretario')).toBe(true);
    expect(canManageInscripciones('tesorero')).toBe(false);
    expect(canManageInscripciones('socio')).toBe(false);
    expect(canManageInscripciones(undefined)).toBe(false);
    expect(canWriteModule('tesorero', 'inscripciones')).toBe(false);
    expect(canDeleteInModule('tesorero', 'inscripciones')).toBe(false);
  });

  it('los eventos de Junta solo los ven Admin/Secretaría/Tesorería', () => {
    expect(canViewJuntaEvents('admin')).toBe(true);
    expect(canViewJuntaEvents('secretario')).toBe(true);
    expect(canViewJuntaEvents('tesorero')).toBe(true);
    expect(canViewJuntaEvents('socio')).toBe(false);
    expect(canViewJuntaEvents(undefined)).toBe(false);
  });

  it('allowedDocumentVisibilities coincide con canViewDocument', () => {
    expect(allowedDocumentVisibilities('admin')).toEqual([
      'socios',
      'junta',
      'tesoreria',
      'secretaria',
    ]);
    expect(allowedDocumentVisibilities('secretario')).toEqual([
      'socios',
      'junta',
      'secretaria',
    ]);
    expect(allowedDocumentVisibilities('tesorero')).toEqual([
      'socios',
      'junta',
      'tesoreria',
    ]);
    expect(allowedDocumentVisibilities('socio')).toEqual(['socios']);
    expect(allowedDocumentVisibilities(undefined)).toEqual([]);
  });
});
