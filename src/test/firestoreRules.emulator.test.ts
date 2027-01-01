// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore';

const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;
const hasEmulator = Boolean(emulatorHost);

const firestoreFor = (uid?: string) => {
  return uid
    ? rulesEnv.authenticatedContext(uid).firestore()
    : rulesEnv.unauthenticatedContext().firestore();
};

let rulesEnv: RulesTestEnvironment;

const iso = '2026-01-01T00:00:00.000Z';

const baseUsers: Record<string, Record<string, unknown>> = {
  'admin-1': {
    uid: 'admin-1',
    email: 'admin@test.es',
    displayName: 'Admin',
    role: 'admin',
    activo: true,
    createdAt: iso,
  },
  'sec-1': {
    uid: 'sec-1',
    email: 'sec@test.es',
    displayName: 'Secretaria',
    role: 'secretario',
    activo: true,
    createdAt: iso,
  },
  'tes-1': {
    uid: 'tes-1',
    email: 'tes@test.es',
    displayName: 'Tesorero',
    role: 'tesorero',
    activo: true,
    createdAt: iso,
  },
  'socio-1': {
    uid: 'socio-1',
    email: 'socio1@test.es',
    displayName: 'Socio Uno',
    role: 'socio',
    activo: true,
    createdAt: iso,
  },
  'socio-2': {
    uid: 'socio-2',
    email: 'socio2@test.es',
    displayName: 'Socio Dos',
    role: 'socio',
    activo: true,
    createdAt: iso,
  },
  'inactivo-1': {
    uid: 'inactivo-1',
    email: 'inactivo@test.es',
    displayName: 'Socio Inactivo',
    role: 'socio',
    activo: false,
    createdAt: iso,
  },
  'legacy-1': {
    uid: 'legacy-1',
    email: 'legacy@test.es',
    displayName: 'Socio Legacy',
    role: 'socio',
    activo: true,
    createdAt: iso,
  },
};

const actividadBase = {
  titulo: 'Taller de prueba',
  descripcion: 'Descripción de prueba',
  categoriaId: '',
  fechaInicio: '2027-01-10T10:00',
  fechaFin: '2027-01-10T12:00',
  ubicacion: 'Salón Noble',
  aforoMaximo: 20,
  precioSocio: 10,
  estado: 'publicada',
  accesoInscripcion: 'todos',
  responsable: 'Junta Directiva',
};

const inscripcionPublica = {
  actividadId: 'act-pub-todos',
  actividadTitulo: 'Actividad pública',
  socioUid: 'publico',
  socioId: null,
  socioNombre: 'Visitante Prueba',
  contactoEmail: 'visitante@test.es',
  contactoTelefono: '600111222',
  estado: 'confirmada',
  pagado: false,
  importe: 10,
  fechaInscripcion: iso,
};

const eventoBase = {
  titulo: 'Evento de prueba',
  descripcion: 'Descripción del evento',
  fechaInicio: '2027-02-01T10:00',
  fechaFin: '2027-02-01T12:00',
  ubicacion: 'Salón Noble',
  tipo: 'social',
  visibilidad: 'socios',
};

const documentoBase = {
  titulo: 'Documento de prueba',
  descripcion: 'Descripción del documento',
  categoriaId: '',
  visibilidad: 'socios',
  archivoUrl: 'https://example.test/documento.pdf',
  archivoNombre: 'documento.pdf',
  fechaSubida: '2026-01-01T00:00:00.000Z',
  subidoPorUid: 'admin-1',
  subidoPorNombre: 'Admin',
};

const solicitudBase = {
  solicitanteUid: 'publico',
  nombre: 'Ana',
  apellidos: 'Pérez',
  dni: '12345678Z',
  email: 'ana@test.es',
  telefono: '600000000',
  direccion: 'Calle Mayor 1',
  categoriaId: '',
  motivo: '',
  estado: 'pendiente',
  fechaSolicitud: iso,
};

const socioBase = {
  nombre: 'Socio',
  apellidos: 'Prueba',
  dni: '12345678Z',
  email: 'socio@test.es',
  telefono: '600000000',
  direccion: 'Calle Mayor 1',
  categoriaId: '',
  cuotaMensual: 10,
  estado: 'activo',
  fechaAlta: '2026-01-01',
  iban: '',
  notas: '',
};

const auditoriaBase = {
  fecha: iso,
  actorUid: 'admin-1',
  actorEmail: 'admin@test.es',
  actorRole: 'admin',
  modulo: 'socios',
  accion: 'crear',
  entidadId: null,
  detalle: 'Alta de socio de prueba',
};

const fotoBase = {
  titulo: 'Foto de prueba',
  descripcion: 'Descripción de la foto',
  categoria: 'Vida Social',
  imagenUrl: 'https://example.test/foto.jpg',
  publica: true,
  fechaSubida: iso,
  subidoPorUid: 'admin-1',
  subidoPorNombre: 'Admin',
};

const categoriaBase = {
  nombre: 'Categoría de prueba',
  ambito: 'actividades',
  color: '#3b6448',
  descripcion: 'Descripción de la categoría',
  activa: true,
  orden: 1,
};

const contabilidadBase = {
  fecha: '2026-01-15',
  concepto: 'Cuota social',
  tipo: 'haber',
  cuenta: '572 - Bancos',
  importe: 25,
  referenciaModulo: 'manual',
  notas: '',
};

const ingresoBase = {
  fecha: '2026-01-15',
  concepto: 'Cuota social',
  categoriaId: '',
  importe: 25,
  metodoPago: 'transferencia',
  estado: 'cobrado',
};

const gastoBase = {
  fecha: '2026-01-15',
  concepto: 'Material de taller',
  proveedor: 'Papelería Central',
  categoriaId: '',
  importe: 40,
  metodoPago: 'tarjeta',
  estado: 'pagado',
};

const subvencionBase = {
  titulo: 'Subvención cultural',
  organismo: 'Ayuntamiento',
  expediente: 'EXP-2026-01',
  importeSolicitado: 3000,
  importeConcedido: 1500,
  estado: 'solicitada',
  fechaSolicitud: '2026-01-15',
  fechaJustificacionLimite: '',
  notas: '',
};

const presupuestoBase = {
  ejercicio: 2026,
  nombre: 'Actividades culturales',
  tipo: 'gasto',
  categoriaId: '',
  importeAsignado: 5000,
  importeEjecutado: 0,
  notas: '',
};

const informeBase = {
  titulo: 'Informe de prueba',
  tipo: 'integral',
  periodo: '2026',
  resumen: 'Resumen ejecutivo de prueba',
  generadoPorUid: 'admin-1',
  generadoPorNombre: 'Admin',
  fechaGeneracion: iso,
};

const webContenidoBase = {
  nuestraCasaEyebrow: 'Nuestra Casa',
  nuestraCasaTitulo: 'Título de prueba',
  pilares: [
    {
      id: 'pilar-1',
      titulo: 'Patrimonio',
      descripcion: 'Descripción del pilar',
      icono: 'landmark',
    },
  ],
  historiaEyebrow: 'Historia',
  historiaTitulo: 'Título histórico',
  historiaSubtitulo: 'Subtítulo histórico',
  capitulosHistoria: [
    {
      id: 'cap-1',
      pestana: 'Orígenes',
      epoca: 'Fundación',
      titulo: 'Capítulo de prueba',
      contenido: 'Contenido del capítulo',
      imagenUrl: '',
      pieFoto: '',
    },
  ],
  horarioGeneralDiario: '09:30 - 22:30',
  actividadesDiarias: [
    {
      id: 'diaria-1',
      titulo: 'Billar',
      detalle: 'Partidas diarias',
      horario: 'Diario',
      activa: true,
    },
  ],
  updatedAt: iso,
};

async function seedEntorno() {
  await rulesEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    for (const [uid, user] of Object.entries(baseUsers)) {
      await setDoc(doc(db, 'users', uid), user);
    }

    // Calendario: un evento público y otro privado de Junta.
    await setDoc(doc(db, 'calendario', 'ev-socios'), {
      ...eventoBase,
      visibilidad: 'socios',
    });
    await setDoc(doc(db, 'calendario', 'ev-junta'), {
      ...eventoBase,
      titulo: 'Junta privada',
      visibilidad: 'junta',
    });

    // Actividades en todos los estados y con ambos accesos.
    await setDoc(doc(db, 'actividades', 'act-borrador'), {
      ...actividadBase,
      titulo: 'Borrador',
      estado: 'borrador',
    });
    await setDoc(doc(db, 'actividades', 'act-pub-todos'), {
      ...actividadBase,
      titulo: 'Actividad pública',
      estado: 'publicada',
      accesoInscripcion: 'todos',
    });
    await setDoc(doc(db, 'actividades', 'act-pub-gratis'), {
      ...actividadBase,
      titulo: 'Actividad gratuita',
      precioSocio: 0,
      estado: 'publicada',
      accesoInscripcion: 'todos',
    });
    await setDoc(doc(db, 'actividades', 'act-pub-socios'), {
      ...actividadBase,
      titulo: 'Actividad solo socios',
      estado: 'publicada',
      accesoInscripcion: 'socios',
    });
    await setDoc(doc(db, 'actividades', 'act-cerrada'), {
      ...actividadBase,
      titulo: 'Cerrada',
      estado: 'cerrada',
    });
    await setDoc(doc(db, 'actividades', 'act-cancelada'), {
      ...actividadBase,
      titulo: 'Cancelada',
      estado: 'cancelada',
    });

    // Documentación con los cuatro niveles de visibilidad.
    await setDoc(doc(db, 'documentacion', 'doc-socios'), {
      ...documentoBase,
      titulo: 'Doc socios',
      visibilidad: 'socios',
      fechaSubida: '2026-01-01T00:00:00.000Z',
    });
    await setDoc(doc(db, 'documentacion', 'doc-junta'), {
      ...documentoBase,
      titulo: 'Doc junta',
      visibilidad: 'junta',
      fechaSubida: '2026-01-02T00:00:00.000Z',
    });
    await setDoc(doc(db, 'documentacion', 'doc-tesoreria'), {
      ...documentoBase,
      titulo: 'Doc tesorería',
      visibilidad: 'tesoreria',
      fechaSubida: '2026-01-03T00:00:00.000Z',
    });
    await setDoc(doc(db, 'documentacion', 'doc-secretaria'), {
      ...documentoBase,
      titulo: 'Doc secretaría',
      visibilidad: 'secretaria',
      fechaSubida: '2026-01-04T00:00:00.000Z',
    });

    // Galería: una foto pública y otra oculta.
    await setDoc(doc(db, 'galeria', 'foto-publica'), {
      ...fotoBase,
      titulo: 'Foto pública',
      publica: true,
    });
    await setDoc(doc(db, 'galeria', 'foto-oculta'), {
      ...fotoBase,
      titulo: 'Foto oculta',
      publica: false,
    });

    // Solicitudes de distintos solicitantes.
    await setDoc(doc(db, 'solicitudes', 'sol-publica'), solicitudBase);
    await setDoc(doc(db, 'solicitudes', 'sol-socio-1'), {
      ...solicitudBase,
      solicitanteUid: 'socio-1',
      email: 'socio1@test.es',
    });
    await setDoc(doc(db, 'solicitudes', 'sol-socio-2'), {
      ...solicitudBase,
      solicitanteUid: 'socio-2',
      email: 'socio2@test.es',
    });

    // Inscripciones iniciales: una pública y una de socio-1.
    await setDoc(doc(db, 'inscripciones', 'ins-publica'), inscripcionPublica);
    await setDoc(doc(db, 'inscripciones', 'ins-socio-1'), {
      ...inscripcionPublica,
      actividadId: 'act-pub-socios',
      socioUid: 'socio-1',
      socioId: null,
      socioNombre: 'Socio Uno',
      contactoEmail: 'socio1@test.es',
      contactoTelefono: '600222333',
    });

    // Resto de colecciones con un documento válido de referencia.
    await setDoc(doc(db, 'categorias', 'cat-1'), categoriaBase);
    await setDoc(doc(db, 'contabilidad', 'asiento-1'), contabilidadBase);
    await setDoc(doc(db, 'ingresos', 'ingreso-1'), ingresoBase);
    await setDoc(doc(db, 'gastos', 'gasto-1'), gastoBase);
    await setDoc(doc(db, 'subvenciones', 'subv-1'), subvencionBase);
    await setDoc(doc(db, 'presupuestos', 'presu-1'), presupuestoBase);
    await setDoc(doc(db, 'informes', 'informe-1'), informeBase);
    await setDoc(doc(db, 'web_contenido', 'principal'), webContenidoBase);
  });
}

async function crearSocioConNumero(
  db: ReturnType<typeof firestoreFor>,
  socioId: string,
  numeroSocio: string,
  extra: Record<string, unknown> = {}
) {
  const modularDb = db as unknown as Firestore;
  const socioRef = doc(modularDb, 'socios', socioId);
  const contadorRef = doc(modularDb, 'contadores', 'socios');
  const numeroRef = doc(modularDb, 'numeros_socio', numeroSocio);

  await runTransaction(modularDb, async (transaction) => {
    const contadorSnap = await transaction.get(contadorRef);
    const ultimo = contadorSnap.exists() ? Number(contadorSnap.data().ultimo ?? 0) : 0;
    transaction.set(contadorRef, { ultimo: ultimo + 1, updatedAt: iso });
    transaction.set(numeroRef, { socioId, creadoEn: iso });
    transaction.set(socioRef, { ...socioBase, ...extra, numeroSocio });
  });
}

const rulesSuite = hasEmulator ? describe : describe.skip;

rulesSuite('Reglas de Firestore (emulador)', () => {
  beforeAll(async () => {
    const separator = emulatorHost ? emulatorHost.lastIndexOf(':') : -1;
    const host = separator > 0 ? emulatorHost!.slice(0, separator) : '127.0.0.1';
    const port = separator > 0 ? Number(emulatorHost!.slice(separator + 1)) : 8080;
    rulesEnv = await initializeTestEnvironment({
      projectId: 'demo-casino-espana',
      firestore: {
        host,
        port,
        rules: readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf-8'),
      },
    });
  });

  beforeEach(async () => {
    await rulesEnv.clearFirestore();
    await seedEntorno();
  });

  afterAll(async () => {
    await rulesEnv?.cleanup();
  });

  describe('users', () => {
    it('permite crear el propio perfil como socio pendiente y bloquea privilegios', async () => {
      const db = firestoreFor('nuevo-1');
      const nuevo = {
        uid: 'nuevo-1',
        email: 'nuevo@test.es',
        displayName: 'Nuevo Socio',
        role: 'socio',
        activo: false,
        createdAt: iso,
      };
      await assertSucceeds(setDoc(doc(db, 'users', 'nuevo-1'), nuevo));
      await assertFails(setDoc(doc(db, 'users', 'nuevo-2'), nuevo));
      await assertFails(
        setDoc(doc(db, 'users', 'nuevo-2'), { ...nuevo, uid: 'nuevo-2', role: 'admin' })
      );
      await assertFails(
        setDoc(doc(db, 'users', 'nuevo-2'), { ...nuevo, uid: 'nuevo-2', activo: true })
      );
      await assertFails(
        setDoc(doc(db, 'users', 'nuevo-2'), { ...nuevo, uid: 'nuevo-2', extra: 'no permitido' })
      );
    });

    it('impide que un usuario cambie su rol o se active a sí mismo', async () => {
      const inactivo = firestoreFor('inactivo-1');
      await assertFails(updateDoc(doc(inactivo, 'users', 'inactivo-1'), { activo: true }));
      await assertFails(updateDoc(doc(inactivo, 'users', 'inactivo-1'), { role: 'admin' }));

      const socio = firestoreFor('socio-1');
      await assertFails(updateDoc(doc(socio, 'users', 'socio-1'), { role: 'tesorero' }));
      await assertSucceeds(
        updateDoc(doc(socio, 'users', 'socio-1'), {
          displayName: 'Socio Uno Editado',
          telefono: '600123123',
          updatedAt: iso,
        })
      );
    });

    it('permite autoeditar el perfil aunque el documento legacy no tenga socioId', async () => {
      const legacy = firestoreFor('legacy-1');
      await assertSucceeds(
        updateDoc(doc(legacy, 'users', 'legacy-1'), { displayName: 'Legacy Editado' })
      );
    });

    it('permite al admin gestionar roles/estado y borrar, pero no borrarse a sí mismo', async () => {
      const admin = firestoreFor('admin-1');
      await assertSucceeds(
        updateDoc(doc(admin, 'users', 'socio-2'), {
          role: 'tesorero',
          activo: false,
          updatedAt: iso,
        })
      );
      await assertSucceeds(deleteDoc(doc(admin, 'users', 'socio-2')));
      await assertFails(deleteDoc(doc(admin, 'users', 'admin-1')));

      const secretario = firestoreFor('sec-1');
      await assertFails(deleteDoc(doc(secretario, 'users', 'legacy-1')));
      await assertSucceeds(getDoc(doc(secretario, 'users', 'socio-1')));
      await assertFails(
        updateDoc(doc(secretario, 'users', 'socio-1'), { role: 'tesorero' })
      );
    });
  });

  describe('solicitudes', () => {
    it('permite crear una solicitud pública válida y rechaza campos/estado manipulados', async () => {
      const anon = firestoreFor();
      await assertSucceeds(addDoc(collection(anon, 'solicitudes'), solicitudBase));
      await assertFails(
        addDoc(collection(anon, 'solicitudes'), { ...solicitudBase, estado: 'aprobada' })
      );
      await assertFails(
        addDoc(collection(anon, 'solicitudes'), { ...solicitudBase, solicitanteUid: 'socio-1' })
      );
      await assertFails(
        addDoc(collection(anon, 'solicitudes'), { ...solicitudBase, nombre: 'A'.repeat(81) })
      );
      await assertFails(
        addDoc(collection(anon, 'solicitudes'), { ...solicitudBase, motivo: 'x'.repeat(1001) })
      );
      await assertFails(
        addDoc(collection(anon, 'solicitudes'), { ...solicitudBase, extra: 'no permitido' })
      );
    });

    it('exige que un socio autenticado cree solicitudes a su propio nombre', async () => {
      const socio = firestoreFor('socio-1');
      await assertSucceeds(
        addDoc(collection(socio, 'solicitudes'), {
          ...solicitudBase,
          solicitanteUid: 'socio-1',
          email: 'socio1@test.es',
        })
      );
      await assertFails(
        addDoc(collection(socio, 'solicitudes'), {
          ...solicitudBase,
          solicitanteUid: 'socio-2',
          email: 'socio2@test.es',
        })
      );
    });

    it('limita la lectura a Secretaría/Admin o al propio solicitante', async () => {
      const anon = firestoreFor();
      await assertFails(getDoc(doc(anon, 'solicitudes', 'sol-publica')));

      const socio1 = firestoreFor('socio-1');
      await assertSucceeds(getDoc(doc(socio1, 'solicitudes', 'sol-socio-1')));
      await assertFails(getDoc(doc(socio1, 'solicitudes', 'sol-socio-2')));
      await assertSucceeds(
        getDocs(
          query(collection(socio1, 'solicitudes'), where('solicitanteUid', '==', 'socio-1'))
        )
      );
      await assertFails(getDocs(collection(socio1, 'solicitudes')));

      await assertSucceeds(getDoc(doc(firestoreFor('admin-1'), 'solicitudes', 'sol-publica')));
      await assertSucceeds(getDoc(doc(firestoreFor('sec-1'), 'solicitudes', 'sol-publica')));
      await assertFails(getDoc(doc(firestoreFor('tes-1'), 'solicitudes', 'sol-publica')));
    });

    it('solo Admin/Secretaría pueden actualizar una solicitud', async () => {
      const socio = firestoreFor('socio-1');
      await assertFails(
        updateDoc(doc(socio, 'solicitudes', 'sol-socio-1'), { estado: 'aprobada' })
      );

      const admin = firestoreFor('admin-1');
      await assertFails(
        updateDoc(doc(admin, 'solicitudes', 'sol-socio-1'), { estado: 'inventado' })
      );
      await assertSucceeds(
        updateDoc(doc(admin, 'solicitudes', 'sol-socio-1'), {
          estado: 'aprobada',
          revisadoPorUid: 'admin-1',
          fechaRevision: iso,
          observacionesRevision: '',
        })
      );
    });
  });

  describe('socios y numeración', () => {
    it('exige número único, secuencial, distinto del ID y no reutilizable', async () => {
      const admin = firestoreFor('admin-1');

      // No se puede crear un socio suelto sin registrar su número en la misma operación.
      await assertFails(
        setDoc(doc(admin, 'socios', 'socio-sin-registro'), {
          ...socioBase,
          numeroSocio: 'CE-0001',
        })
      );

      await assertSucceeds(crearSocioConNumero(admin, 'socio-nuevo-1', 'CE-0001'));
      const primero = await assertSucceeds(getDoc(doc(admin, 'socios', 'socio-nuevo-1')));
      expect(primero.data()?.numeroSocio).toBe('CE-0001');
      expect(primero.data()?.numeroSocio).not.toBe(primero.id);
      const contador = await assertSucceeds(getDoc(doc(admin, 'contadores', 'socios')));
      expect(contador.data()?.ultimo).toBe(1);
      const registro = await assertSucceeds(getDoc(doc(admin, 'numeros_socio', 'CE-0001')));
      expect(registro.data()?.socioId).toBe('socio-nuevo-1');

      await assertSucceeds(
        crearSocioConNumero(firestoreFor('tes-1'), 'socio-nuevo-2', 'CE-0002')
      );

      // Un número ya registrado no puede asignarse a otro socio.
      await assertFails(crearSocioConNumero(admin, 'socio-duplicado', 'CE-0001'));
      // El número no puede coincidir con el ID del documento.
      await assertFails(crearSocioConNumero(admin, 'CE-0003', 'CE-0003'));
      // Formato inválido (minúsculas).
      await assertFails(crearSocioConNumero(admin, 'socio-malo', 'ce-0003'));

      // Aunque se borre el socio, su número queda reservado y no se reutiliza.
      await assertSucceeds(deleteDoc(doc(admin, 'socios', 'socio-nuevo-1')));
      await assertFails(crearSocioConNumero(admin, 'socio-reutiliza', 'CE-0001'));
      await assertSucceeds(crearSocioConNumero(admin, 'socio-nuevo-3', 'CE-0003'));
    });

    it('mantiene inmutable el número, valida campos y restringe lectura/escritura por rol', async () => {
      const admin = firestoreFor('admin-1');
      await assertSucceeds(
        crearSocioConNumero(admin, 'socio-nuevo-1', 'CE-0001', { uid: 'socio-1' })
      );

      const sec = firestoreFor('sec-1');
      await assertSucceeds(
        updateDoc(doc(sec, 'socios', 'socio-nuevo-1'), { notas: 'Actualizado por Secretaría' })
      );
      await assertFails(
        updateDoc(doc(admin, 'socios', 'socio-nuevo-1'), { numeroSocio: 'CE-9999' })
      );
      await assertFails(
        updateDoc(doc(admin, 'socios', 'socio-nuevo-1'), { extra: 'no permitido' })
      );

      const socio = firestoreFor('socio-1');
      await assertSucceeds(getDoc(doc(socio, 'socios', 'socio-nuevo-1')));
      await assertFails(getDoc(doc(firestoreFor('socio-2'), 'socios', 'socio-nuevo-1')));
      await assertFails(
        updateDoc(doc(socio, 'socios', 'socio-nuevo-1'), { notas: 'No permitido' })
      );
      await assertFails(
        crearSocioConNumero(firestoreFor('socio-1'), 'socio-no-autorizado', 'CE-0002')
      );
      await assertFails(deleteDoc(doc(sec, 'socios', 'socio-nuevo-1')));
      await assertSucceeds(deleteDoc(doc(admin, 'socios', 'socio-nuevo-1')));

      // El registro de números y el contador no son editables ni borrables.
      await assertFails(
        updateDoc(doc(admin, 'numeros_socio', 'CE-0001'), { socioId: 'otro-socio' })
      );
      await assertFails(deleteDoc(doc(admin, 'numeros_socio', 'CE-0001')));
      await assertFails(
        setDoc(doc(admin, 'numeros_socio', 'CE-0002'), {
          socioId: 'socio-nuevo-1',
          creadoEn: iso,
        })
      );
      await assertFails(
        updateDoc(doc(admin, 'contadores', 'socios'), { ultimo: 1, updatedAt: iso })
      );
      await assertFails(
        updateDoc(doc(admin, 'contadores', 'socios'), { ultimo: 3, updatedAt: iso })
      );
      await assertSucceeds(
        updateDoc(doc(admin, 'contadores', 'socios'), { ultimo: 2, updatedAt: iso })
      );
      await assertFails(deleteDoc(doc(admin, 'contadores', 'socios')));

      const otroSocio = firestoreFor('socio-2');
      await assertFails(getDoc(doc(otroSocio, 'numeros_socio', 'CE-0001')));
      await assertFails(getDoc(doc(otroSocio, 'contadores', 'socios')));
    });
  });

  describe('calendario', () => {
    it('oculta los eventos de Junta a público y socios, pero no a Admin/Secretaría/Tesorería', async () => {
      const anon = firestoreFor();
      await assertSucceeds(getDoc(doc(anon, 'calendario', 'ev-socios')));
      await assertFails(getDoc(doc(anon, 'calendario', 'ev-junta')));
      await assertSucceeds(
        getDocs(query(collection(anon, 'calendario'), where('visibilidad', '==', 'socios')))
      );
      await assertFails(getDocs(collection(anon, 'calendario')));

      const socio = firestoreFor('socio-1');
      await assertSucceeds(getDoc(doc(socio, 'calendario', 'ev-socios')));
      await assertFails(getDoc(doc(socio, 'calendario', 'ev-junta')));
      await assertSucceeds(
        getDocs(
          query(
            collection(socio, 'calendario'),
            where('visibilidad', '==', 'socios'),
            orderBy('fechaInicio', 'asc')
          )
        )
      );

      for (const uid of ['admin-1', 'sec-1', 'tes-1']) {
        const db = firestoreFor(uid);
        await assertSucceeds(getDoc(doc(db, 'calendario', 'ev-junta')));
        await assertSucceeds(getDocs(collection(db, 'calendario')));
      }
    });

    it('solo Admin/Secretaría pueden crear eventos y se validan campos', async () => {
      const nuevo = { ...eventoBase, titulo: 'Nuevo evento' };
      await assertSucceeds(addDoc(collection(firestoreFor('sec-1'), 'calendario'), nuevo));
      await assertSucceeds(addDoc(collection(firestoreFor('admin-1'), 'calendario'), nuevo));
      await assertFails(addDoc(collection(firestoreFor('tes-1'), 'calendario'), nuevo));
      await assertFails(addDoc(collection(firestoreFor('socio-1'), 'calendario'), nuevo));
      await assertFails(addDoc(collection(firestoreFor(), 'calendario'), nuevo));

      const admin = firestoreFor('admin-1');
      await assertFails(
        addDoc(collection(admin, 'calendario'), { ...nuevo, visibilidad: 'publico' })
      );
      await assertFails(
        addDoc(collection(admin, 'calendario'), { ...nuevo, titulo: 'T'.repeat(161) })
      );
      await assertFails(
        addDoc(collection(admin, 'calendario'), { ...nuevo, extra: 'no permitido' })
      );
    });
  });

  describe('actividades', () => {
    it('oculta borradores al público y a socios; los publicados son públicos', async () => {
      const anon = firestoreFor();
      await assertSucceeds(getDoc(doc(anon, 'actividades', 'act-pub-todos')));
      await assertFails(getDoc(doc(anon, 'actividades', 'act-borrador')));
      await assertFails(getDoc(doc(anon, 'actividades', 'act-cerrada')));
      await assertSucceeds(
        getDocs(
          query(collection(anon, 'actividades'), where('estado', '==', 'publicada'))
        )
      );
      await assertFails(getDocs(collection(anon, 'actividades')));

      const socio = firestoreFor('socio-1');
      await assertSucceeds(getDoc(doc(socio, 'actividades', 'act-pub-todos')));
      await assertSucceeds(getDoc(doc(socio, 'actividades', 'act-cerrada')));
      await assertSucceeds(getDoc(doc(socio, 'actividades', 'act-cancelada')));
      await assertFails(getDoc(doc(socio, 'actividades', 'act-borrador')));
      await assertSucceeds(
        getDocs(query(collection(socio, 'actividades'), where('estado', '==', 'publicada')))
      );
    });

    it('los roles internos pueden consultar todas las actividades', async () => {
      for (const uid of ['admin-1', 'sec-1', 'tes-1']) {
        const db = firestoreFor(uid);
        await assertSucceeds(getDoc(doc(db, 'actividades', 'act-borrador')));
        await assertSucceeds(getDocs(collection(db, 'actividades')));
      }
    });

    it('solo Admin/Secretaría pueden crear o editar actividades con campos validados', async () => {
      const nueva = { ...actividadBase, titulo: 'Nueva actividad' };
      await assertSucceeds(addDoc(collection(firestoreFor('sec-1'), 'actividades'), nueva));
      await assertSucceeds(addDoc(collection(firestoreFor('admin-1'), 'actividades'), nueva));
      await assertFails(addDoc(collection(firestoreFor('tes-1'), 'actividades'), nueva));
      await assertFails(addDoc(collection(firestoreFor('socio-1'), 'actividades'), nueva));
      await assertFails(addDoc(collection(firestoreFor(), 'actividades'), nueva));

      const admin = firestoreFor('admin-1');
      await assertFails(
        addDoc(collection(admin, 'actividades'), { ...nueva, estado: 'inventado' })
      );
      await assertFails(
        addDoc(collection(admin, 'actividades'), { ...nueva, precioSocio: -1 })
      );
      await assertFails(
        addDoc(collection(admin, 'actividades'), { ...nueva, aforoMaximo: 10001 })
      );
      await assertFails(
        addDoc(collection(admin, 'actividades'), { ...nueva, diaSemana: 7 })
      );
      await assertFails(
        addDoc(collection(admin, 'actividades'), { ...nueva, titulo: 'T'.repeat(201) })
      );
      await assertFails(
        addDoc(collection(admin, 'actividades'), { ...nueva, extra: 'no permitido' })
      );

      await assertSucceeds(
        updateDoc(doc(admin, 'actividades', 'act-pub-todos'), {
          fechasSuspendidas: ['2027-01-11'],
        })
      );
      await assertFails(
        updateDoc(doc(firestoreFor('tes-1'), 'actividades', 'act-pub-todos'), {
          titulo: 'No permitido',
        })
      );
      await assertFails(
        updateDoc(doc(admin, 'actividades', 'act-pub-todos'), { fechasSuspendidas: 'ayer' })
      );
      await assertFails(deleteDoc(doc(firestoreFor('sec-1'), 'actividades', 'act-pub-todos')));
      await assertSucceeds(deleteDoc(doc(admin, 'actividades', 'act-pub-todos')));
    });
  });

  describe('inscripciones', () => {
    it('permite la inscripción pública solo en actividades publicadas y abiertas a todos', async () => {
      const anon = firestoreFor();
      await assertSucceeds(addDoc(collection(anon, 'inscripciones'), inscripcionPublica));
      await assertFails(
        addDoc(collection(anon, 'inscripciones'), {
          ...inscripcionPublica,
          actividadId: 'act-pub-socios',
        })
      );
      await assertFails(
        addDoc(collection(anon, 'inscripciones'), {
          ...inscripcionPublica,
          actividadId: 'act-borrador',
        })
      );
      await assertFails(
        addDoc(collection(anon, 'inscripciones'), {
          ...inscripcionPublica,
          estado: 'cancelada',
        })
      );
      await assertFails(
        addDoc(collection(anon, 'inscripciones'), {
          ...inscripcionPublica,
          pagado: 'si',
        })
      );
      await assertFails(
        addDoc(collection(anon, 'inscripciones'), {
          ...inscripcionPublica,
          importe: -5,
        })
      );
      await assertFails(
        addDoc(collection(anon, 'inscripciones'), {
          ...inscripcionPublica,
          socioNombre: 'N'.repeat(201),
        })
      );
      await assertFails(
        addDoc(collection(anon, 'inscripciones'), {
          ...inscripcionPublica,
          contactoTelefono: '123',
        })
      );
      await assertFails(
        addDoc(collection(anon, 'inscripciones'), {
          ...inscripcionPublica,
          extra: 'no permitido',
        })
      );
    });

    it('exige importe y pagado coherentes con el precio de la actividad', async () => {
      const anon = firestoreFor();
      await assertSucceeds(
        addDoc(collection(anon, 'inscripciones'), {
          ...inscripcionPublica,
          actividadId: 'act-pub-gratis',
          importe: 0,
          pagado: true,
        })
      );
      await assertFails(
        addDoc(collection(anon, 'inscripciones'), {
          ...inscripcionPublica,
          actividadId: 'act-pub-gratis',
          importe: 0,
          pagado: false,
        })
      );
      await assertFails(
        addDoc(collection(anon, 'inscripciones'), {
          ...inscripcionPublica,
          pagado: true,
        })
      );
      await assertFails(
        addDoc(collection(anon, 'inscripciones'), {
          ...inscripcionPublica,
          importe: 9,
        })
      );
      await assertFails(
        addDoc(collection(anon, 'inscripciones'), {
          ...inscripcionPublica,
          estado: 'lista_espera',
        })
      );

      const socio = firestoreFor('socio-1');
      await assertSucceeds(
        addDoc(collection(socio, 'inscripciones'), {
          ...inscripcionPublica,
          actividadId: 'act-pub-gratis',
          socioUid: 'socio-1',
          socioNombre: 'Socio Uno',
          importe: 0,
          pagado: true,
        })
      );
      await assertFails(
        addDoc(collection(socio, 'inscripciones'), {
          ...inscripcionPublica,
          actividadId: 'act-pub-gratis',
          socioUid: 'socio-1',
          socioNombre: 'Socio Uno',
          importe: 0,
          pagado: false,
        })
      );
      await assertFails(
        addDoc(collection(socio, 'inscripciones'), {
          ...inscripcionPublica,
          actividadId: 'act-pub-socios',
          socioUid: 'socio-1',
          socioNombre: 'Socio Uno',
          estado: 'lista_espera',
        })
      );
    });

    it('un socio solo puede inscribirse a sí mismo en actividades publicadas', async () => {
      const socio = firestoreFor('socio-1');
      const propia = {
        actividadId: 'act-pub-socios',
        actividadTitulo: 'Actividad solo socios',
        socioUid: 'socio-1',
        socioId: null,
        socioNombre: 'Socio Uno',
        estado: 'confirmada',
        pagado: false,
        importe: 10,
        fechaInscripcion: iso,
      };
      await assertSucceeds(addDoc(collection(socio, 'inscripciones'), propia));
      await assertFails(
        addDoc(collection(socio, 'inscripciones'), { ...propia, socioUid: 'socio-2' })
      );
      await assertFails(
        addDoc(collection(socio, 'inscripciones'), { ...propia, actividadId: 'act-borrador' })
      );

      const inactivo = firestoreFor('inactivo-1');
      await assertFails(
        addDoc(collection(inactivo, 'inscripciones'), { ...propia, socioUid: 'inactivo-1' })
      );

      const tesorero = firestoreFor('tes-1');
      await assertFails(
        addDoc(collection(tesorero, 'inscripciones'), { ...propia, socioUid: 'tes-1' })
      );

      const admin = firestoreFor('admin-1');
      await assertSucceeds(
        addDoc(collection(admin, 'inscripciones'), {
          ...propia,
          socioUid: 'socio-2',
          estado: 'lista_espera',
        })
      );
    });

    it('limita la lectura a Admin/Secretaría/Tesorería o al propio socio', async () => {
      const anon = firestoreFor();
      await assertFails(getDoc(doc(anon, 'inscripciones', 'ins-publica')));
      await assertFails(getDocs(collection(anon, 'inscripciones')));

      const socio1 = firestoreFor('socio-1');
      await assertSucceeds(getDoc(doc(socio1, 'inscripciones', 'ins-socio-1')));
      await assertFails(getDoc(doc(socio1, 'inscripciones', 'ins-publica')));
      await assertSucceeds(
        getDocs(
          query(collection(socio1, 'inscripciones'), where('socioUid', '==', 'socio-1'))
        )
      );
      await assertFails(getDocs(collection(socio1, 'inscripciones')));

      for (const uid of ['admin-1', 'sec-1', 'tes-1']) {
        const db = firestoreFor(uid);
        await assertSucceeds(getDocs(collection(db, 'inscripciones')));
      }
    });

    it('un socio solo puede cancelar su propia inscripción sin tocar otros campos', async () => {
      const socio = firestoreFor('socio-1');
      await assertFails(
        updateDoc(doc(socio, 'inscripciones', 'ins-socio-1'), { pagado: true })
      );
      await assertFails(
        updateDoc(doc(socio, 'inscripciones', 'ins-socio-1'), { importe: 0 })
      );
      await assertFails(
        updateDoc(doc(socio, 'inscripciones', 'ins-socio-1'), {
          estado: 'cancelada',
          pagado: true,
        })
      );
      await assertFails(
        updateDoc(doc(firestoreFor('socio-2'), 'inscripciones', 'ins-socio-1'), {
          estado: 'cancelada',
        })
      );
      await assertSucceeds(
        updateDoc(doc(socio, 'inscripciones', 'ins-socio-1'), { estado: 'cancelada' })
      );
      await assertFails(
        updateDoc(doc(firestoreFor('tes-1'), 'inscripciones', 'ins-socio-1'), { pagado: true })
      );
    });

    it('Admin/Secretaría pueden gestionar inscripciones ajenas con campos validados', async () => {
      for (const uid of ['admin-1', 'sec-1']) {
        const staff = firestoreFor(uid);
        await assertSucceeds(
          updateDoc(doc(staff, 'inscripciones', 'ins-socio-1'), { pagado: true })
        );
        await assertSucceeds(
          updateDoc(doc(staff, 'inscripciones', 'ins-publica'), { estado: 'cancelada' })
        );
      }

      const admin = firestoreFor('admin-1');
      await assertFails(
        updateDoc(doc(admin, 'inscripciones', 'ins-publica'), { importe: -1 })
      );
      await assertFails(
        updateDoc(doc(admin, 'inscripciones', 'ins-publica'), { extra: 'no permitido' })
      );
      await assertSucceeds(deleteDoc(doc(admin, 'inscripciones', 'ins-publica')));
      await assertFails(
        deleteDoc(doc(firestoreFor('tes-1'), 'inscripciones', 'ins-socio-1'))
      );
      await assertFails(
        deleteDoc(doc(firestoreFor('socio-1'), 'inscripciones', 'ins-socio-1'))
      );
    });
  });

  describe('documentacion', () => {
    it('impide publicar, mover o borrar documentos fuera de la visibilidad del rol', async () => {
      const nuevo = {
        titulo: 'Documento restringido',
        descripcion: '',
        categoriaId: '',
        visibilidad: 'socios',
        archivoUrl: 'https://example.test/restringido.pdf',
        archivoNombre: 'restringido.pdf',
        fechaSubida: iso,
        subidoPorUid: 'sec-1',
        subidoPorNombre: 'Secretaria',
      };
      const sec = firestoreFor('sec-1');
      const tes = firestoreFor('tes-1');
      const admin = firestoreFor('admin-1');

      await assertSucceeds(
        addDoc(collection(sec, 'documentacion'), { ...nuevo, visibilidad: 'secretaria' })
      );
      await assertSucceeds(
        addDoc(collection(tes, 'documentacion'), {
          ...nuevo,
          visibilidad: 'tesoreria',
          subidoPorUid: 'tes-1',
          subidoPorNombre: 'Tesorero',
        })
      );
      await assertFails(
        addDoc(collection(sec, 'documentacion'), {
          ...nuevo,
          visibilidad: 'tesoreria',
        })
      );
      await assertFails(
        addDoc(collection(tes, 'documentacion'), {
          ...nuevo,
          visibilidad: 'secretaria',
          subidoPorUid: 'tes-1',
        })
      );
      await assertFails(
        addDoc(collection(sec, 'documentacion'), { ...nuevo, subidoPorUid: 'admin-1' })
      );

      await assertFails(
        updateDoc(doc(sec, 'documentacion', 'doc-tesoreria'), { titulo: 'No permitido' })
      );
      await assertFails(deleteDoc(doc(sec, 'documentacion', 'doc-tesoreria')));
      await assertFails(
        updateDoc(doc(sec, 'documentacion', 'doc-socios'), { visibilidad: 'tesoreria' })
      );
      await assertSucceeds(
        updateDoc(doc(sec, 'documentacion', 'doc-socios'), { visibilidad: 'secretaria' })
      );
      await assertSucceeds(
        updateDoc(doc(tes, 'documentacion', 'doc-junta'), { visibilidad: 'tesoreria' })
      );
      await assertSucceeds(
        updateDoc(doc(sec, 'documentacion', 'doc-socios'), { titulo: 'Renombrado por Secretaría' })
      );
      await assertSucceeds(deleteDoc(doc(admin, 'documentacion', 'doc-tesoreria')));
    });

    it('cada rol solo puede consultar y leer los niveles de visibilidad permitidos', async () => {
      const anon = firestoreFor();
      await assertFails(getDoc(doc(anon, 'documentacion', 'doc-socios')));
      await assertFails(getDocs(collection(anon, 'documentacion')));

      const expectVisibilities = async (uid: string, allowed: string[], blocked: string[]) => {
        const db = firestoreFor(uid);
        const snapshot = await assertSucceeds(
          getDocs(
            query(
              collection(db, 'documentacion'),
              where('visibilidad', 'in', allowed),
              orderBy('fechaSubida', 'desc')
            )
          )
        );
        expect(snapshot.size).toBe(allowed.length);
        for (const vis of blocked) {
          await assertFails(getDoc(doc(db, 'documentacion', `doc-${vis}`)));
        }
      };

      await expectVisibilities('socio-1', ['socios'], ['junta', 'tesoreria', 'secretaria']);
      await expectVisibilities(
        'tes-1',
        ['socios', 'junta', 'tesoreria'],
        ['secretaria']
      );
      await expectVisibilities(
        'sec-1',
        ['socios', 'junta', 'secretaria'],
        ['tesoreria']
      );
      await expectVisibilities(
        'admin-1',
        ['socios', 'junta', 'tesoreria', 'secretaria'],
        []
      );

      await assertFails(getDocs(collection(firestoreFor('socio-1'), 'documentacion')));
    });

    it('valida creación/actualización de documentos y permisos de escritura', async () => {
      const nuevo = {
        titulo: 'Nuevo documento',
        descripcion: 'Desc',
        categoriaId: '',
        visibilidad: 'socios',
        archivoUrl: 'https://example.test/nuevo.pdf',
        archivoNombre: 'nuevo.pdf',
        fechaSubida: iso,
        subidoPorUid: 'sec-1',
        subidoPorNombre: 'Secretaria',
      };
      await assertSucceeds(
        addDoc(collection(firestoreFor('sec-1'), 'documentacion'), nuevo)
      );
      await assertSucceeds(
        addDoc(collection(firestoreFor('tes-1'), 'documentacion'), {
          ...nuevo,
          subidoPorUid: 'tes-1',
          subidoPorNombre: 'Tesorero',
          visibilidad: 'tesoreria',
        })
      );
      await assertFails(
        addDoc(collection(firestoreFor('tes-1'), 'documentacion'), nuevo)
      );
      await assertFails(
        addDoc(collection(firestoreFor('socio-1'), 'documentacion'), nuevo)
      );

      const admin = firestoreFor('admin-1');
      await assertFails(
        addDoc(collection(admin, 'documentacion'), { ...nuevo, visibilidad: 'otra' })
      );
      await assertFails(
        addDoc(collection(admin, 'documentacion'), { ...nuevo, titulo: 'T'.repeat(201) })
      );
      await assertFails(
        addDoc(collection(admin, 'documentacion'), { ...nuevo, extra: 'no permitido' })
      );

      await assertSucceeds(
        updateDoc(doc(admin, 'documentacion', 'doc-socios'), { titulo: 'Renombrado' })
      );
      await assertFails(
        updateDoc(doc(firestoreFor('socio-1'), 'documentacion', 'doc-socios'), {
          titulo: 'No permitido',
        })
      );
      await assertFails(deleteDoc(doc(firestoreFor('tes-1'), 'documentacion', 'doc-socios')));
      await assertSucceeds(deleteDoc(doc(firestoreFor('sec-1'), 'documentacion', 'doc-socios')));
    });
  });

  describe('auditoria', () => {
    it('permite crear entradas válidas y bloquea su edición/borrado incluso para admin', async () => {
      const admin = firestoreFor('admin-1');
      const ref = await assertSucceeds(addDoc(collection(admin, 'auditoria'), auditoriaBase));
      await assertSucceeds(
        getDoc(doc(admin, 'auditoria', ref.id))
      );
      await assertFails(updateDoc(doc(admin, 'auditoria', ref.id), { detalle: 'Cambiado' }));
      await assertFails(deleteDoc(doc(admin, 'auditoria', ref.id)));

      const socio = firestoreFor('socio-1');
      await assertSucceeds(
        addDoc(collection(socio, 'auditoria'), {
          ...auditoriaBase,
          actorUid: 'socio-1',
          actorEmail: 'socio1@test.es',
          actorRole: 'socio',
          modulo: 'inscripciones',
          accion: 'acceso',
          entidadId: 'ins-socio-1',
          detalle: 'Consulta de su inscripción',
        })
      );
    });

    it('rechaza actor falso, módulos/acciones inválidos y campos no permitidos', async () => {
      const socio = firestoreFor('socio-1');
      const intento = {
        ...auditoriaBase,
        actorUid: 'socio-1',
        actorEmail: 'socio1@test.es',
        actorRole: 'socio',
      };
      await assertFails(
        addDoc(collection(socio, 'auditoria'), { ...intento, actorUid: 'admin-1' })
      );
      await assertFails(
        addDoc(collection(socio, 'auditoria'), { ...intento, actorRole: 'admin' })
      );
      await assertFails(
        addDoc(collection(socio, 'auditoria'), { ...intento, modulo: 'modulo_inventado' })
      );
      await assertFails(
        addDoc(collection(socio, 'auditoria'), { ...intento, accion: 'borrar_todo' })
      );
      await assertFails(
        addDoc(collection(socio, 'auditoria'), { ...intento, detalle: '' })
      );
      await assertFails(
        addDoc(collection(socio, 'auditoria'), { ...intento, detalle: 'D'.repeat(501) })
      );
      await assertFails(
        addDoc(collection(socio, 'auditoria'), { ...intento, entidadId: 'E'.repeat(129) })
      );
      await assertFails(
        addDoc(collection(socio, 'auditoria'), { ...intento, extra: 'no permitido' })
      );
    });

    it('solo Admin/Secretaría/Tesorería pueden leer la auditoría', async () => {
      await assertFails(getDocs(collection(firestoreFor('socio-1'), 'auditoria')));
      await assertFails(getDocs(collection(firestoreFor(), 'auditoria')));
      for (const uid of ['admin-1', 'sec-1', 'tes-1']) {
        await assertSucceeds(getDocs(collection(firestoreFor(uid), 'auditoria')));
      }
    });
  });

  describe('galeria', () => {
    it('la web pública solo lee fotos públicas; los usuarios activos ven todas', async () => {
      const anon = firestoreFor();
      await assertSucceeds(getDoc(doc(anon, 'galeria', 'foto-publica')));
      await assertFails(getDoc(doc(anon, 'galeria', 'foto-oculta')));
      await assertSucceeds(
        getDocs(query(collection(anon, 'galeria'), where('publica', '==', true)))
      );
      await assertFails(getDocs(collection(anon, 'galeria')));

      const socio = firestoreFor('socio-1');
      await assertSucceeds(getDoc(doc(socio, 'galeria', 'foto-oculta')));
      await assertSucceeds(getDocs(collection(socio, 'galeria')));
    });

    it('solo Admin/Secretaría pueden crear/modificar y se validan los campos', async () => {
      const nueva = { ...fotoBase, titulo: 'Nueva foto' };
      await assertSucceeds(
        addDoc(collection(firestoreFor('sec-1'), 'galeria'), {
          ...nueva,
          subidoPorUid: 'sec-1',
          subidoPorNombre: 'Secretaria',
        })
      );
      await assertFails(
        addDoc(collection(firestoreFor('sec-1'), 'galeria'), nueva)
      );
      await assertFails(addDoc(collection(firestoreFor('tes-1'), 'galeria'), nueva));
      await assertFails(addDoc(collection(firestoreFor('socio-1'), 'galeria'), nueva));

      const admin = firestoreFor('admin-1');
      await assertFails(
        addDoc(collection(admin, 'galeria'), { ...nueva, subidoPorUid: 'otro-uid' })
      );
      await assertFails(
        addDoc(collection(admin, 'galeria'), { ...nueva, publica: 'si' })
      );
      await assertFails(
        addDoc(collection(admin, 'galeria'), { ...nueva, titulo: 'T'.repeat(201) })
      );
      await assertFails(addDoc(collection(admin, 'galeria'), { ...nueva, extra: 'no permitido' }));

      await assertSucceeds(
        updateDoc(doc(admin, 'galeria', 'foto-publica'), { publica: false })
      );
      await assertFails(
        updateDoc(doc(firestoreFor('socio-1'), 'galeria', 'foto-publica'), { publica: false })
      );
      await assertFails(deleteDoc(doc(firestoreFor('tes-1'), 'galeria', 'foto-publica')));
      await assertSucceeds(deleteDoc(doc(firestoreFor('sec-1'), 'galeria', 'foto-publica')));
    });
  });

  describe('categorias', () => {
    it('solo permite leer a usuarios activos y escribir con allowlist a Admin/Secretaría/Tesorería', async () => {
      await assertSucceeds(
        getDoc(doc(firestoreFor('socio-1'), 'categorias', 'cat-1'))
      );
      await assertFails(getDoc(doc(firestoreFor(), 'categorias', 'cat-1')));
      await assertFails(
        getDoc(doc(firestoreFor('inactivo-1'), 'categorias', 'cat-1'))
      );

      const nueva = { ...categoriaBase, nombre: 'Nueva categoría' };
      for (const uid of ['admin-1', 'sec-1', 'tes-1']) {
        await assertSucceeds(addDoc(collection(firestoreFor(uid), 'categorias'), nueva));
      }
      await assertFails(addDoc(collection(firestoreFor('socio-1'), 'categorias'), nueva));
      await assertFails(addDoc(collection(firestoreFor(), 'categorias'), nueva));

      const admin = firestoreFor('admin-1');
      await assertFails(
        addDoc(collection(admin, 'categorias'), { ...nueva, ambito: 'inventado' })
      );
      await assertFails(
        addDoc(collection(admin, 'categorias'), { ...nueva, color: 'verde' })
      );
      await assertFails(
        addDoc(collection(admin, 'categorias'), { ...nueva, orden: -1 })
      );
      await assertFails(
        addDoc(collection(admin, 'categorias'), { ...nueva, nombre: 'N'.repeat(81) })
      );
      await assertFails(
        addDoc(collection(admin, 'categorias'), { ...nueva, extra: 'no permitido' })
      );

      await assertSucceeds(
        updateDoc(doc(firestoreFor('tes-1'), 'categorias', 'cat-1'), { activa: false })
      );
      await assertFails(
        updateDoc(doc(firestoreFor('socio-1'), 'categorias', 'cat-1'), { activa: false })
      );
      await assertFails(
        updateDoc(doc(admin, 'categorias', 'cat-1'), { color: '#fff' })
      );
      await assertFails(
        deleteDoc(doc(firestoreFor('socio-1'), 'categorias', 'cat-1'))
      );
      await assertSucceeds(deleteDoc(doc(firestoreFor('tes-1'), 'categorias', 'cat-1')));
    });
  });

  describe('contabilidad', () => {
    it('restringe lectura/escritura y valida todos los campos del asiento', async () => {
      for (const uid of ['admin-1', 'tes-1']) {
        await assertSucceeds(getDoc(doc(firestoreFor(uid), 'contabilidad', 'asiento-1')));
        await assertSucceeds(
          addDoc(collection(firestoreFor(uid), 'contabilidad'), {
            ...contabilidadBase,
            concepto: `Asiento de ${uid}`,
          })
        );
      }
      await assertSucceeds(getDoc(doc(firestoreFor('sec-1'), 'contabilidad', 'asiento-1')));
      await assertFails(getDoc(doc(firestoreFor('socio-1'), 'contabilidad', 'asiento-1')));
      await assertFails(
        addDoc(collection(firestoreFor('sec-1'), 'contabilidad'), contabilidadBase)
      );

      const tes = firestoreFor('tes-1');
      await assertFails(
        addDoc(collection(tes, 'contabilidad'), { ...contabilidadBase, importe: -1 })
      );
      await assertFails(
        addDoc(collection(tes, 'contabilidad'), { ...contabilidadBase, tipo: 'otro' })
      );
      await assertFails(
        addDoc(collection(tes, 'contabilidad'), { ...contabilidadBase, concepto: '' })
      );
      await assertFails(
        addDoc(collection(tes, 'contabilidad'), {
          ...contabilidadBase,
          referenciaModulo: 'inventado',
        })
      );
      await assertFails(
        addDoc(collection(tes, 'contabilidad'), { ...contabilidadBase, extra: 'no permitido' })
      );

      await assertSucceeds(
        updateDoc(doc(tes, 'contabilidad', 'asiento-1'), { notas: 'Actualizado' })
      );
      await assertFails(
        updateDoc(doc(tes, 'contabilidad', 'asiento-1'), { importe: -1 })
      );
      await assertFails(
        updateDoc(doc(firestoreFor('sec-1'), 'contabilidad', 'asiento-1'), { notas: 'No' })
      );
      await assertFails(deleteDoc(doc(tes, 'contabilidad', 'asiento-1')));
      await assertSucceeds(
        deleteDoc(doc(firestoreFor('admin-1'), 'contabilidad', 'asiento-1'))
      );
    });
  });

  describe('ingresos', () => {
    it('solo Admin/Tesorería leen y escriben con validaciones y borrado exclusivo de Admin', async () => {
      for (const uid of ['admin-1', 'tes-1']) {
        await assertSucceeds(getDoc(doc(firestoreFor(uid), 'ingresos', 'ingreso-1')));
        await assertSucceeds(
          addDoc(collection(firestoreFor(uid), 'ingresos'), {
            ...ingresoBase,
            concepto: `Ingreso de ${uid}`,
          })
        );
      }
      await assertFails(getDoc(doc(firestoreFor('sec-1'), 'ingresos', 'ingreso-1')));
      await assertFails(getDoc(doc(firestoreFor('socio-1'), 'ingresos', 'ingreso-1')));
      await assertFails(addDoc(collection(firestoreFor('sec-1'), 'ingresos'), ingresoBase));

      const tes = firestoreFor('tes-1');
      await assertFails(
        addDoc(collection(tes, 'ingresos'), { ...ingresoBase, importe: -5 })
      );
      await assertFails(
        addDoc(collection(tes, 'ingresos'), { ...ingresoBase, metodoPago: 'bitcoin' })
      );
      await assertFails(
        addDoc(collection(tes, 'ingresos'), { ...ingresoBase, estado: 'pagado' })
      );
      await assertFails(
        addDoc(collection(tes, 'ingresos'), { ...ingresoBase, concepto: '' })
      );
      await assertFails(
        addDoc(collection(tes, 'ingresos'), { ...ingresoBase, extra: 'no permitido' })
      );

      await assertSucceeds(
        updateDoc(doc(tes, 'ingresos', 'ingreso-1'), { estado: 'pendiente' })
      );
      await assertFails(
        updateDoc(doc(tes, 'ingresos', 'ingreso-1'), { metodoPago: 'bitcoin' })
      );
      await assertFails(deleteDoc(doc(tes, 'ingresos', 'ingreso-1')));
      await assertSucceeds(deleteDoc(doc(firestoreFor('admin-1'), 'ingresos', 'ingreso-1')));
    });
  });

  describe('gastos', () => {
    it('solo Admin/Tesorería leen y escriben con validaciones y borrado exclusivo de Admin', async () => {
      for (const uid of ['admin-1', 'tes-1']) {
        await assertSucceeds(getDoc(doc(firestoreFor(uid), 'gastos', 'gasto-1')));
        await assertSucceeds(
          addDoc(collection(firestoreFor(uid), 'gastos'), {
            ...gastoBase,
            concepto: `Gasto de ${uid}`,
          })
        );
      }
      await assertFails(getDoc(doc(firestoreFor('sec-1'), 'gastos', 'gasto-1')));
      await assertFails(getDoc(doc(firestoreFor('socio-1'), 'gastos', 'gasto-1')));
      await assertFails(addDoc(collection(firestoreFor('sec-1'), 'gastos'), gastoBase));

      const tes = firestoreFor('tes-1');
      await assertFails(
        addDoc(collection(tes, 'gastos'), { ...gastoBase, importe: -5 })
      );
      await assertFails(
        addDoc(collection(tes, 'gastos'), { ...gastoBase, proveedor: 'P'.repeat(201) })
      );
      await assertFails(
        addDoc(collection(tes, 'gastos'), { ...gastoBase, estado: 'cobrado' })
      );
      await assertFails(
        addDoc(collection(tes, 'gastos'), { ...gastoBase, extra: 'no permitido' })
      );

      await assertSucceeds(
        updateDoc(doc(tes, 'gastos', 'gasto-1'), { estado: 'pendiente' })
      );
      await assertFails(
        updateDoc(doc(tes, 'gastos', 'gasto-1'), { metodoPago: 'cheque' })
      );
      await assertFails(deleteDoc(doc(tes, 'gastos', 'gasto-1')));
      await assertSucceeds(deleteDoc(doc(firestoreFor('admin-1'), 'gastos', 'gasto-1')));
    });
  });

  describe('subvenciones', () => {
    it('permite lectura a Secretaría y escritura a Admin/Tesorería con campos validados', async () => {
      for (const uid of ['admin-1', 'tes-1', 'sec-1']) {
        await assertSucceeds(getDoc(doc(firestoreFor(uid), 'subvenciones', 'subv-1')));
      }
      await assertFails(getDoc(doc(firestoreFor('socio-1'), 'subvenciones', 'subv-1')));
      await assertFails(getDoc(doc(firestoreFor(), 'subvenciones', 'subv-1')));

      await assertSucceeds(
        addDoc(collection(firestoreFor('tes-1'), 'subvenciones'), {
          ...subvencionBase,
          titulo: 'Subvención de Tesorería',
        })
      );
      await assertFails(
        addDoc(collection(firestoreFor('sec-1'), 'subvenciones'), subvencionBase)
      );

      const tes = firestoreFor('tes-1');
      await assertFails(
        addDoc(collection(tes, 'subvenciones'), { ...subvencionBase, importeSolicitado: -1 })
      );
      await assertFails(
        addDoc(collection(tes, 'subvenciones'), { ...subvencionBase, importeConcedido: -1 })
      );
      await assertFails(
        addDoc(collection(tes, 'subvenciones'), { ...subvencionBase, estado: 'otorgada' })
      );
      await assertFails(
        addDoc(collection(tes, 'subvenciones'), { ...subvencionBase, titulo: '' })
      );
      await assertFails(
        addDoc(collection(tes, 'subvenciones'), { ...subvencionBase, extra: 'no permitido' })
      );

      await assertSucceeds(
        updateDoc(doc(tes, 'subvenciones', 'subv-1'), {
          estado: 'concedida',
          importeConcedido: 2000,
        })
      );
      await assertFails(
        updateDoc(doc(tes, 'subvenciones', 'subv-1'), { estado: 'inventado' })
      );
      await assertFails(
        updateDoc(doc(firestoreFor('sec-1'), 'subvenciones', 'subv-1'), { estado: 'concedida' })
      );
      await assertFails(deleteDoc(doc(tes, 'subvenciones', 'subv-1')));
      await assertSucceeds(deleteDoc(doc(firestoreFor('admin-1'), 'subvenciones', 'subv-1')));
    });
  });

  describe('presupuestos', () => {
    it('restringe lectura/escritura a Admin/Tesorería y valida ejercicio e importes', async () => {
      for (const uid of ['admin-1', 'tes-1']) {
        await assertSucceeds(getDoc(doc(firestoreFor(uid), 'presupuestos', 'presu-1')));
        await assertSucceeds(
          addDoc(collection(firestoreFor(uid), 'presupuestos'), {
            ...presupuestoBase,
            nombre: `Presupuesto de ${uid}`,
          })
        );
      }
      await assertFails(getDoc(doc(firestoreFor('sec-1'), 'presupuestos', 'presu-1')));
      await assertFails(getDoc(doc(firestoreFor('socio-1'), 'presupuestos', 'presu-1')));
      await assertFails(
        addDoc(collection(firestoreFor('sec-1'), 'presupuestos'), presupuestoBase)
      );

      const tes = firestoreFor('tes-1');
      await assertFails(
        addDoc(collection(tes, 'presupuestos'), { ...presupuestoBase, ejercicio: 1999 })
      );
      await assertFails(
        addDoc(collection(tes, 'presupuestos'), { ...presupuestoBase, ejercicio: 2026.5 })
      );
      await assertFails(
        addDoc(collection(tes, 'presupuestos'), { ...presupuestoBase, tipo: 'otro' })
      );
      await assertFails(
        addDoc(collection(tes, 'presupuestos'), { ...presupuestoBase, importeAsignado: -1 })
      );
      await assertFails(
        addDoc(collection(tes, 'presupuestos'), { ...presupuestoBase, extra: 'no permitido' })
      );

      await assertSucceeds(
        updateDoc(doc(tes, 'presupuestos', 'presu-1'), { importeEjecutado: 1500 })
      );
      await assertFails(
        updateDoc(doc(tes, 'presupuestos', 'presu-1'), { ejercicio: 2101 })
      );
      await assertFails(deleteDoc(doc(tes, 'presupuestos', 'presu-1')));
      await assertSucceeds(deleteDoc(doc(firestoreFor('admin-1'), 'presupuestos', 'presu-1')));
    });
  });

  describe('informes', () => {
    it('solo Admin/Secretaría/Tesorería leen y crean informes propios; editar/borrar es de Admin', async () => {
      for (const uid of ['admin-1', 'tes-1', 'sec-1']) {
        await assertSucceeds(getDoc(doc(firestoreFor(uid), 'informes', 'informe-1')));
      }
      await assertFails(getDoc(doc(firestoreFor('socio-1'), 'informes', 'informe-1')));
      await assertFails(getDoc(doc(firestoreFor(), 'informes', 'informe-1')));

      await assertSucceeds(
        addDoc(collection(firestoreFor('sec-1'), 'informes'), {
          ...informeBase,
          generadoPorUid: 'sec-1',
        })
      );
      await assertSucceeds(
        addDoc(collection(firestoreFor('tes-1'), 'informes'), {
          ...informeBase,
          generadoPorUid: 'tes-1',
        })
      );
      await assertFails(
        addDoc(collection(firestoreFor('sec-1'), 'informes'), informeBase)
      );
      await assertFails(
        addDoc(collection(firestoreFor('socio-1'), 'informes'), informeBase)
      );

      const sec = firestoreFor('sec-1');
      await assertFails(
        addDoc(collection(sec, 'informes'), {
          ...informeBase,
          generadoPorUid: 'sec-1',
          tipo: 'inventado',
        })
      );
      await assertFails(
        addDoc(collection(sec, 'informes'), {
          ...informeBase,
          generadoPorUid: 'sec-1',
          resumen: '',
        })
      );
      await assertFails(
        addDoc(collection(sec, 'informes'), {
          ...informeBase,
          generadoPorUid: 'sec-1',
          extra: 'no permitido',
        })
      );

      await assertSucceeds(
        updateDoc(doc(firestoreFor('admin-1'), 'informes', 'informe-1'), {
          resumen: 'Actualizado por Admin',
        })
      );
      await assertFails(
        updateDoc(doc(sec, 'informes', 'informe-1'), { resumen: 'No permitido' })
      );
      await assertFails(deleteDoc(doc(sec, 'informes', 'informe-1')));
      await assertSucceeds(deleteDoc(doc(firestoreFor('admin-1'), 'informes', 'informe-1')));
    });
  });

  describe('web_contenido', () => {
    it('es de lectura pública, escritura Admin/Secretaría y valida estructura y tamaño de listas', async () => {
      await assertSucceeds(
        getDoc(doc(firestoreFor(), 'web_contenido', 'principal'))
      );
      await assertSucceeds(
        getDoc(doc(firestoreFor('socio-1'), 'web_contenido', 'principal'))
      );

      const nuevo = { ...webContenidoBase, historiaTitulo: 'Nuevo título' };
      await assertSucceeds(
        addDoc(collection(firestoreFor('sec-1'), 'web_contenido'), nuevo)
      );
      await assertSucceeds(
        addDoc(collection(firestoreFor('admin-1'), 'web_contenido'), nuevo)
      );
      await assertFails(
        addDoc(collection(firestoreFor('tes-1'), 'web_contenido'), nuevo)
      );
      await assertFails(
        addDoc(collection(firestoreFor('socio-1'), 'web_contenido'), nuevo)
      );
      await assertFails(addDoc(collection(firestoreFor(), 'web_contenido'), nuevo));

      const admin = firestoreFor('admin-1');
      await assertFails(
        addDoc(collection(admin, 'web_contenido'), { ...nuevo, pilares: 'no es lista' })
      );
      await assertFails(
        addDoc(collection(admin, 'web_contenido'), {
          ...nuevo,
          pilares: Array.from({ length: 13 }, () => webContenidoBase.pilares[0]),
        })
      );
      await assertFails(
        addDoc(collection(admin, 'web_contenido'), {
          ...nuevo,
          capitulosHistoria: Array.from(
            { length: 25 },
            () => webContenidoBase.capitulosHistoria[0]
          ),
        })
      );
      await assertFails(
        addDoc(collection(admin, 'web_contenido'), {
          ...nuevo,
          actividadesDiarias: Array.from(
            { length: 25 },
            () => webContenidoBase.actividadesDiarias[0]
          ),
        })
      );
      await assertFails(
        addDoc(collection(admin, 'web_contenido'), { ...nuevo, extra: 'no permitido' })
      );
      const sinEyebrow: Record<string, unknown> = { ...nuevo };
      delete sinEyebrow.nuestraCasaEyebrow;
      await assertFails(addDoc(collection(admin, 'web_contenido'), sinEyebrow));

      await assertSucceeds(
        updateDoc(doc(firestoreFor('sec-1'), 'web_contenido', 'principal'), {
          historiaTitulo: 'Actualizado por Secretaría',
        })
      );
      await assertFails(
        updateDoc(doc(firestoreFor('tes-1'), 'web_contenido', 'principal'), {
          historiaTitulo: 'No permitido',
        })
      );
      await assertFails(deleteDoc(doc(firestoreFor('sec-1'), 'web_contenido', 'principal')));
      await assertSucceeds(deleteDoc(doc(admin, 'web_contenido', 'principal')));
    });
  });
});

