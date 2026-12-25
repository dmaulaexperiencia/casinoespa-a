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
    expect(firestoreRules).toContain("request.resource.data.role == 'socio'");
    expect(firestoreRules).toContain('request.resource.data.activo == false');
    expect(firestoreRules).toContain('request.resource.data.diff(resource.data).affectedKeys().hasOnly([');
    expect(firestoreRules).toContain("'displayName', 'telefono', 'updatedAt'");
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

  it('storage.rules restringe tamaño, tipo MIME y deniega rutas desconocidas', () => {
    expect(storageRules).toContain('request.resource.size < 15 * 1024 * 1024');
    expect(storageRules).toContain("request.resource.contentType.matches('application/pdf')");
    expect(storageRules).toContain('match /{allPaths=**}');
    expect(storageRules).toContain('allow read, write: if false;');
  });
});
