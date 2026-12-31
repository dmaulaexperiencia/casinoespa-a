import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  limit,
  where,
  type QueryConstraint,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from '../lib/firebase';
import type { AuditLog, ModuleKey, Role } from '../types/domain';

export interface AuditActor {
  uid: string;
  email: string;
  role: Role;
}

function requireDb() {
  if (!db) {
    throw new Error('Firebase Firestore no está configurado. Revisa las variables VITE_FIREBASE_*.');
  }
  return db;
}

export function subscribeCollection<T extends { id: string }>(
  collectionName: string,
  onData: (items: T[]) => void,
  onError?: (err: Error) => void,
  constraints: QueryConstraint[] = []
): () => void {
  const firestore = requireDb();
  const q = constraints.length
    ? query(collection(firestore, collectionName), ...constraints)
    : collection(firestore, collectionName);

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<T, 'id'>),
      })) as T[];
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export async function recordAudit(
  actor: AuditActor,
  modulo: ModuleKey,
  accion: AuditLog['accion'],
  detalle: string,
  entidadId?: string
): Promise<void> {
  const firestore = requireDb();
  await addDoc(collection(firestore, 'auditoria'), {
    fecha: new Date().toISOString(),
    actorUid: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    modulo,
    accion,
    entidadId: entidadId ?? null,
    detalle,
  });
}

export async function createDocument<T extends Record<string, unknown>>(
  collectionName: string,
  data: T,
  audit?: { actor: AuditActor; modulo: ModuleKey; detalle: string }
): Promise<string> {
  const firestore = requireDb();
  const refDoc = await addDoc(collection(firestore, collectionName), data);
  if (audit) {
    await recordAudit(audit.actor, audit.modulo, 'crear', audit.detalle, refDoc.id);
  }
  return refDoc.id;
}

export async function setDocumentWithId<T extends Record<string, unknown>>(
  collectionName: string,
  id: string,
  data: T,
  audit?: { actor: AuditActor; modulo: ModuleKey; detalle: string }
): Promise<void> {
  const firestore = requireDb();
  await setDoc(doc(firestore, collectionName, id), data);
  if (audit) {
    await recordAudit(audit.actor, audit.modulo, 'crear', audit.detalle, id);
  }
}

export async function updateDocument<T extends Record<string, unknown>>(
  collectionName: string,
  id: string,
  data: Partial<T>,
  audit?: { actor: AuditActor; modulo: ModuleKey; accion?: AuditLog['accion']; detalle: string }
): Promise<void> {
  const firestore = requireDb();
  await updateDoc(doc(firestore, collectionName, id), data as Record<string, unknown>);
  if (audit) {
    await recordAudit(audit.actor, audit.modulo, audit.accion ?? 'editar', audit.detalle, id);
  }
}

export async function removeDocument(
  collectionName: string,
  id: string,
  audit?: { actor: AuditActor; modulo: ModuleKey; detalle: string }
): Promise<void> {
  const firestore = requireDb();
  await deleteDoc(doc(firestore, collectionName, id));
  if (audit) {
    await recordAudit(audit.actor, audit.modulo, 'eliminar', audit.detalle, id);
  }
}

export async function uploadStorageFile(
  path: string,
  file: File
): Promise<{ url: string; path: string }> {
  if (!storage) {
    throw new Error('Firebase Storage no está configurado.');
  }
  const fileRef = ref(storage, path);
  await uploadBytes(fileRef, file);
  const url = await getDownloadURL(fileRef);
  return { url, path };
}

export { limit, orderBy, where };
