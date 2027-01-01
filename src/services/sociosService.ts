import {
  collection,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  type Firestore,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  formatNumeroSocio,
  MAX_NUMERO_SOCIO,
  maxNumeroSocioFromValues,
} from '../lib/socioNumero';
import type { Socio } from '../types/domain';

export type NuevoSocio = Omit<Socio, 'id' | 'numeroSocio'>;

async function getUltimoLegacy(firestore: Firestore): Promise<number> {
  const sociosSnap = await getDocs(collection(firestore, 'socios'));
  return maxNumeroSocioFromValues(
    sociosSnap.docs.map((socioDoc) => {
      const numero = socioDoc.data().numeroSocio;
      return typeof numero === 'string' ? numero : undefined;
    })
  );
}

export async function createSocio(data: NuevoSocio): Promise<Socio> {
  if (!db) {
    throw new Error('Firebase Firestore no está configurado. Revisa las variables VITE_FIREBASE_*.');
  }
  const firestore = db;
  const socioRef = doc(collection(firestore, 'socios'));
  const contadorRef = doc(firestore, 'contadores', 'socios');
  const ahora = new Date().toISOString();

  // Si aún no existe el contador (primer alta tras implantar la numeración),
  // arrancamos por encima de cualquier número CE-#### existente para no colisionar.
  const contadorPrevio = await getDoc(contadorRef);
  const ultimoLegacy = contadorPrevio.exists() ? 0 : await getUltimoLegacy(firestore);

  return runTransaction(firestore, async (transaction) => {
    const contadorSnap = await transaction.get(contadorRef);
    const ultimo = contadorSnap.exists()
      ? Number(contadorSnap.data().ultimo ?? 0)
      : ultimoLegacy;
    if (!Number.isInteger(ultimo) || ultimo < 0 || ultimo >= MAX_NUMERO_SOCIO) {
      throw new Error('No se pudo asignar el número de socio.');
    }

    const siguiente = ultimo + 1;
    const numeroSocio = formatNumeroSocio(siguiente);

    transaction.set(contadorRef, { ultimo: siguiente, updatedAt: ahora });
    transaction.set(doc(firestore, 'numeros_socio', numeroSocio), {
      socioId: socioRef.id,
      creadoEn: ahora,
    });
    transaction.set(socioRef, { ...data, numeroSocio });

    return { id: socioRef.id, ...data, numeroSocio };
  });
}

/**
 * Aprueba una solicitud de alta creando el socio y actualizando la solicitud
 * dentro de la misma transacción: si ya estaba resuelta no crea duplicados.
 */
export async function approveSolicitudAlta(
  solicitudId: string,
  actorUid: string
): Promise<Socio> {
  if (!db) {
    throw new Error('Firebase Firestore no está configurado. Revisa las variables VITE_FIREBASE_*.');
  }
  const firestore = db;
  const solicitudRef = doc(firestore, 'solicitudes', solicitudId);
  const socioRef = doc(collection(firestore, 'socios'));
  const contadorRef = doc(firestore, 'contadores', 'socios');
  const ahora = new Date().toISOString();

  const contadorPrevio = await getDoc(contadorRef);
  const ultimoLegacy = contadorPrevio.exists() ? 0 : await getUltimoLegacy(firestore);

  return runTransaction(firestore, async (transaction) => {
    const solicitudSnap = await transaction.get(solicitudRef);
    if (!solicitudSnap.exists()) {
      throw new Error('La solicitud ya no existe.');
    }
    const sol = solicitudSnap.data();
    if (sol.estado === 'aprobada' || sol.estado === 'rechazada') {
      throw new Error('La solicitud ya está resuelta.');
    }

    const texto = (value: unknown) => (typeof value === 'string' ? value : '');
    const solicitanteUid = texto(sol.solicitanteUid);
    const data: NuevoSocio = {
      ...(solicitanteUid && solicitanteUid !== 'publico' ? { uid: solicitanteUid } : {}),
      nombre: texto(sol.nombre),
      apellidos: texto(sol.apellidos),
      dni: texto(sol.dni),
      email: texto(sol.email),
      telefono: texto(sol.telefono),
      direccion: texto(sol.direccion),
      categoriaId: texto(sol.categoriaId),
      cuotaMensual: 10,
      estado: 'activo',
      fechaAlta: ahora.slice(0, 10),
    };

    const contadorSnap = await transaction.get(contadorRef);
    const ultimo = contadorSnap.exists()
      ? Number(contadorSnap.data().ultimo ?? 0)
      : ultimoLegacy;
    if (!Number.isInteger(ultimo) || ultimo < 0 || ultimo >= MAX_NUMERO_SOCIO) {
      throw new Error('No se pudo asignar el número de socio.');
    }

    const siguiente = ultimo + 1;
    const numeroSocio = formatNumeroSocio(siguiente);

    transaction.set(contadorRef, { ultimo: siguiente, updatedAt: ahora });
    transaction.set(doc(firestore, 'numeros_socio', numeroSocio), {
      socioId: socioRef.id,
      creadoEn: ahora,
    });
    transaction.set(socioRef, { ...data, numeroSocio });
    transaction.update(solicitudRef, {
      estado: 'aprobada',
      revisadoPorUid: actorUid,
      fechaRevision: ahora,
    });

    return { id: socioRef.id, ...data, numeroSocio };
  });
}
