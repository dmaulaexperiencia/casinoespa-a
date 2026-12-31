import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyDP_-LxsWc5ZF9fdBuy-iePkD3yPJL2Glg',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'gen-lang-client-0188698512.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'gen-lang-client-0188698512',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'gen-lang-client-0188698512.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '253152376401',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:253152376401:web:a094f1d58aeb0a563b6a70',
};

const databaseId =
  import.meta.env.VITE_FIREBASE_DATABASE_ID || 'ai-studio-c1892a4b-a9d1-4970-83b3-ccceb7749258';
const appCheckSiteKey = import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY;
const appCheckDebugToken = import.meta.env.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN;

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;

if (isFirebaseConfigured) {
  app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);

  // App Check (plan gratuito): protege Auth/Firestore/Storage frente a abuso.
  // En local se puede usar token de depuración (no usar en producción).
  if (typeof window !== 'undefined') {
    if (import.meta.env.DEV && appCheckDebugToken) {
      (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string | boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN =
        appCheckDebugToken === 'true' ? true : appCheckDebugToken;
    }
    if (appCheckSiteKey) {
      try {
        initializeAppCheck(app, {
          provider: new ReCaptchaEnterpriseProvider(appCheckSiteKey),
          isTokenAutoRefreshEnabled: true,
        });
      } catch (err) {
        // No bloquear la app si App Check falla (p. ej. clave no válida en local).
        console.warn('[AppCheck] No se pudo inicializar:', err);
      }
    }
  }

  auth = getAuth(app);
  db = getFirestore(app, databaseId);
  storage = getStorage(app);
}

export { app, auth, db, storage };