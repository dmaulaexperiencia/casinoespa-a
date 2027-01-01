import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../lib/firebase';
import type { ModuleKey, Role, UserProfile } from '../types/domain';
import { canAccessModule, canDeleteInModule, canWriteModule } from '../lib/permissions';
import type { AuditActor } from '../services/firestoreService';
import { sendNuevoRegistroEmailNotification } from '../services/notificationService';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  loading: boolean;
  configured: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signUp: (email: string, password: string, displayName: string) => Promise<void>;
  signOut: () => Promise<void>;
  canRead: (module: ModuleKey) => boolean;
  canWrite: (module: ModuleKey) => boolean;
  canDelete: (module: ModuleKey) => boolean;
  auditActor: AuditActor | null;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const VALID_ROLES: Role[] = ['admin', 'tesorero', 'secretario', 'socio'];

function normalizeRole(raw: Record<string, unknown>): Role {
  const candidates = [raw.role, raw.roleId];
  // Si hubiera incoherencia legacy entre role y roleId, las reglas de Firestore
  // conceden privilegios por cualquiera de los dos; el cliente debe reflejar lo mismo.
  for (const candidate of ['admin', 'tesorero', 'secretario', 'socio'] as Role[]) {
    if (candidates.includes(candidate)) return candidate;
  }
  return 'socio';
}

function normalizeProfile(id: string, raw: Record<string, unknown>, user: User): UserProfile {
  const socioIdRaw = raw.socioId ?? raw.memberId;
  const role = normalizeRole(raw);
  return {
    id,
    uid: typeof raw.uid === 'string' && raw.uid ? raw.uid : user.uid,
    email: typeof raw.email === 'string' && raw.email ? raw.email : user.email ?? '',
    displayName:
      typeof raw.displayName === 'string' && raw.displayName
        ? raw.displayName
        : user.displayName ?? user.email ?? 'Usuario',
    telefono: typeof raw.telefono === 'string' ? raw.telefono : undefined,
    role,
    activo: raw.activo === true || raw.active === true,
    socioId: typeof socioIdRaw === 'string' && socioIdRaw ? socioIdRaw : undefined,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (VALID_ROLES as string[]).includes(value);
}

interface PendingProfileInput {
  uid: string;
  email: string;
  displayName: string;
  role: 'socio';
  activo: false;
  createdAt: string;
}

async function createPendingProfileIfMissing(
  user: User,
  displayNameOverride?: string
): Promise<PendingProfileInput | null> {
  if (!db) throw new Error('Firebase no configurado');
  const userRef = doc(db, 'users', user.uid);
  const snap = await getDoc(userRef);
  if (snap.exists()) return null;

  const email = user.email || '';
  const displayName =
    (displayNameOverride && displayNameOverride.trim()) ||
    user.displayName ||
    email ||
    'Usuario';
  const data: PendingProfileInput = {
    uid: user.uid,
    email,
    displayName: displayName.slice(0, 120),
    role: 'socio',
    activo: false,
    createdAt: new Date().toISOString(),
  };
  // Solo se envían las claves permitidas por las reglas de creación de users/{uid}.
  await setDoc(userRef, { ...data });
  return data;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !db) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    let unsubProfile: (() => void) | null = null;
    let currentUid: string | null = null;

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (cancelled) return;
      currentUid = user?.uid ?? null;
      setError(null);
      setFirebaseUser(user);
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      if (!user) {
        setProfile(null);
        setLoading(false);
        return;
      }

      const uid = user.uid;
      const userRef = doc(db!, 'users', uid);
      setLoading(true);
      unsubProfile = onSnapshot(
        userRef,
        (snap) => {
          if (cancelled || currentUid !== uid) return;
          if (snap.exists()) {
            setProfile(normalizeProfile(snap.id, snap.data() as Record<string, unknown>, user));
          } else {
            // Usuario de Auth sin perfil (p. ej. eliminado por administración):
            // no se le concede acceso ni se recrea automáticamente desde el listener.
            setProfile(null);
          }
          setLoading(false);
        },
        (err) => {
          if (cancelled || currentUid !== uid) return;
          setError(err.message);
          setProfile(null);
          setLoading(false);
        }
      );
    });

    return () => {
      cancelled = true;
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    if (!auth) throw new Error('Firebase Auth no configurado');
    setError(null);
    const cred = await signInWithEmailAndPassword(auth, email, password);
    const created = await createPendingProfileIfMissing(cred.user);
    if (created) {
      await sendNuevoRegistroEmailNotification({
        displayName: created.displayName,
        email: created.email,
        metodo: 'correo',
      });
    }
  };

  const signInWithGoogle = async () => {
    if (!auth || !db) throw new Error('Firebase no configurado');
    setError(null);
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    const created = await createPendingProfileIfMissing(cred.user);
    if (created) {
      await sendNuevoRegistroEmailNotification({
        displayName: created.displayName,
        email: created.email,
        metodo: 'google',
      });
    }
  };

  const signUp = async (email: string, password: string, displayName: string) => {
    if (!auth || !db) throw new Error('Firebase no configurado');
    setError(null);
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const created = await createPendingProfileIfMissing(cred.user, displayName);
    if (created) {
      await sendNuevoRegistroEmailNotification({
        displayName: created.displayName,
        email: created.email,
        metodo: 'correo',
      });
    }
  };

  const signOut = async () => {
    if (!auth) return;
    await firebaseSignOut(auth);
  };

  const activeRole = profile?.activo && isRole(profile.role) ? profile.role : undefined;

  const auditActor: AuditActor | null =
    profile && profile.activo && isRole(profile.role)
      ? { uid: profile.uid, email: profile.email, role: profile.role }
      : null;

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        configured: isFirebaseConfigured,
        error,
        signIn,
        signInWithGoogle,
        signUp,
        signOut,
        canRead: (m) => canAccessModule(activeRole, m),
        canWrite: (m) => canWriteModule(activeRole, m),
        canDelete: (m) => canDeleteInModule(activeRole, m),
        auditActor,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
