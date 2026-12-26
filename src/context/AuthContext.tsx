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
import type { ModuleKey, UserProfile } from '../types/domain';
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

    let unsubProfile: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, (user) => {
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

      const userRef = doc(db!, 'users', user.uid);
      unsubProfile = onSnapshot(
        userRef,
        (snap) => {
          if (snap.exists()) {
            const raw = snap.data() as Record<string, unknown>;
            const normalized: UserProfile = {
              id: snap.id,
              uid: String(raw.uid ?? user.uid),
              email: String(raw.email ?? user.email ?? ''),
              displayName: String(raw.displayName ?? user.displayName ?? user.email ?? 'Usuario'),
              telefono: typeof raw.telefono === 'string' ? raw.telefono : undefined,
              role: (raw.role ?? raw.roleId ?? 'socio') as UserProfile['role'],
              activo: Boolean(raw.activo ?? raw.active ?? false),
              socioId: typeof (raw.socioId ?? raw.memberId) === 'string'
                ? String(raw.socioId ?? raw.memberId)
                : undefined,
              createdAt:
                typeof raw.createdAt === 'string'
                  ? raw.createdAt
                  : new Date().toISOString(),
            };
            setProfile(normalized);
          } else {
            setProfile(null);
          }
          setLoading(false);
        },
        (err) => {
          setError(err.message);
          setLoading(false);
        }
      );
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    if (!auth) throw new Error('Firebase Auth no configurado');
    setError(null);
    await signInWithEmailAndPassword(auth, email, password);
  };

  const signInWithGoogle = async () => {
    if (!auth || !db) throw new Error('Firebase no configurado');
    setError(null);
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    const userRef = doc(db, 'users', cred.user.uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      const newProfile: Omit<UserProfile, 'id'> = {
        uid: cred.user.uid,
        email: cred.user.email || '',
        displayName: cred.user.displayName || cred.user.email || 'Usuario',
        role: 'socio',
        activo: false,
        createdAt: new Date().toISOString(),
      };
      await setDoc(userRef, newProfile);
      await sendNuevoRegistroEmailNotification({
        displayName: newProfile.displayName,
        email: newProfile.email,
        metodo: 'google',
      });
    }
  };

  const signUp = async (email: string, password: string, displayName: string) => {
    if (!auth || !db) throw new Error('Firebase no configurado');
    setError(null);
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const newProfile: Omit<UserProfile, 'id'> = {
      uid: cred.user.uid,
      email,
      displayName,
      role: 'socio',
      activo: false, // Requiere activación/aprobación por Secretaría o Junta Directiva
      createdAt: new Date().toISOString(),
    };
    await setDoc(doc(db, 'users', cred.user.uid), newProfile);
    await sendNuevoRegistroEmailNotification({
      displayName,
      email,
      metodo: 'correo',
    });
  };

  const signOut = async () => {
    if (!auth) return;
    await firebaseSignOut(auth);
  };

  const activeRole = profile?.activo ? profile.role : undefined;

  const auditActor: AuditActor | null =
    profile && profile.activo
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
