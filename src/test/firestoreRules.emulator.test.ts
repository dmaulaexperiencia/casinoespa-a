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
  setDoc,
  updateDoc,
  where,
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
});

