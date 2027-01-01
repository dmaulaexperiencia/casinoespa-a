import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('Auditoría estática de reglas Firebase (Firestore y Storage)', () => {
  const firestoreRules = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf-8');
  const storageRules = readFileSync(resolve(process.cwd(), 'storage.rules'), 'utf-8');

  it('firestore.rules bloquea cualquier colección no declarada por defecto', () => {
    expect(firestoreRules).toContain('match /{document=**}');
    expect(firestoreRules).toContain('allow read, write: if false;');
  });

  it('firestore.rules impide auto-asignación de roles privilegiados en users/{uid}', () => {
    expect(firestoreRules).toContain("request.resource.data.get('role', '') == 'socio'");
    expect(firestoreRules).toContain("request.resource.data.get('activo', null) == false");
    expect(firestoreRules).toContain('request.resource.data.diff(resource.data).affectedKeys().hasOnly([');
    expect(firestoreRules).toContain("'displayName', 'telefono', 'updatedAt'");
  });

  it('firestore.rules exige un número de socio único, inmutable y distinto del ID', () => {
    expect(firestoreRules).toContain('function isValidNumeroSocio(numero)');
    expect(firestoreRules).toContain('match /numeros_socio/{numeroSocio}');
    expect(firestoreRules).toContain('match /contadores/socios');
    expect(firestoreRules).toContain('request.resource.data.numeroSocio != socioId');
    expect(firestoreRules).toContain(
      'request.resource.data.numeroSocio == resource.data.numeroSocio'
    );
    expect(firestoreRules).toContain(
      'getAfter(/databases/$(database)/documents/numeros_socio/$(request.resource.data.numeroSocio)).data.socioId == socioId'
    );
    expect(firestoreRules).toContain(
      'getAfter(/databases/$(database)/documents/socios/$(request.resource.data.socioId)).data.numeroSocio == numeroSocio'
    );
  });

  it('firestore.rules garantiza que auditoría es inmutable (sin update ni delete)', () => {
    expect(firestoreRules).toContain('match /auditoria/{logId}');
    expect(firestoreRules).toContain('allow update, delete: if false;');
  });

  it('firestore.rules valida importes positivos en colecciones económicas', () => {
    expect(firestoreRules).toContain('function isPositiveNumber(val)');
    expect(firestoreRules).toContain('isPositiveNumber(request.resource.data.importe)');
    expect(firestoreRules).toContain('isPositiveNumber(request.resource.data.importeSolicitado)');
    expect(firestoreRules).toContain('isPositiveNumber(request.resource.data.importeAsignado)');
  });

  it('firestore.rules aplica allowlist y validación a todas las colecciones de negocio', () => {
    const colecciones = [
      'users', 'socios', 'solicitudes', 'categorias', 'calendario', 'actividades',
      'inscripciones', 'contabilidad', 'ingresos', 'gastos', 'subvenciones',
      'presupuestos', 'documentacion', 'informes', 'auditoria', 'galeria', 'web_contenido',
    ];
    for (const coleccion of colecciones) {
      expect(firestoreRules).toContain(`match /${coleccion}/`);
    }
    expect(firestoreRules).toContain('function hasOnlyKeys(data, keys)');
    expect(firestoreRules).toContain('request.resource.data.estado in [');
    expect(firestoreRules).toContain('request.resource.data.metodoPago in [');
    expect(firestoreRules).toContain('request.resource.data.visibilidad in [');
    expect(firestoreRules).toContain('hasValidPilares(request.resource.data.pilares)');
    expect(firestoreRules).toContain('hasValidCapitulos(request.resource.data.capitulosHistoria)');
  });

  it('firestore.rules limita la visibilidad documental según el rol', () => {
    expect(firestoreRules).toContain('function canManageDocumentacionVisibilidad(visibilidad)');
    expect(firestoreRules).toContain('function canManageDocumentacionCambio(visibilidadActual, visibilidadNueva)');
    expect(firestoreRules).toContain('function canDeleteDocumentacionVisibilidad(visibilidad)');
    expect(firestoreRules).toContain(
      'canManageDocumentacionVisibilidad(request.resource.data.visibilidad)'
    );
    expect(firestoreRules).toContain(
      'canManageDocumentacionCambio(resource.data.visibilidad, request.resource.data.visibilidad)'
    );
    expect(firestoreRules).toContain(
      'canDeleteDocumentacionVisibilidad(resource.data.visibilidad)'
    );
  });

  it('firestore.rules exige coherencia de precio y pago en inscripciones propias', () => {
    expect(firestoreRules).toContain('request.resource.data.estado == \'confirmada\'');
    expect(firestoreRules).toContain(
      'request.resource.data.importe == actividadPrecioSocio(request.resource.data.actividadId)'
    );
    expect(firestoreRules).toContain(
      'request.resource.data.pagado == (actividadPrecioSocio(request.resource.data.actividadId) == 0)'
    );
  });

  it('storage.rules restringe tamaño, tipo MIME, rutas por rol y deniega rutas desconocidas', () => {
    expect(storageRules).toContain('request.resource.size < 15 * 1024 * 1024');
    expect(storageRules).toContain("request.resource.contentType.matches('application/pdf')");
    expect(storageRules).toContain('match /documentos/socios/{allPaths=**}');
    expect(storageRules).toContain('match /documentos/junta/{allPaths=**}');
    expect(storageRules).toContain('match /documentos/tesoreria/{allPaths=**}');
    expect(storageRules).toContain('match /documentos/secretaria/{allPaths=**}');
    expect(storageRules).toContain("hasAnyRole(['admin', 'tesorero'])");
    expect(storageRules).toContain("hasAnyRole(['admin', 'secretario'])");
    expect(storageRules).toContain('match /{allPaths=**}');
    expect(storageRules).toContain('allow read, write: if false;');
  });
});
