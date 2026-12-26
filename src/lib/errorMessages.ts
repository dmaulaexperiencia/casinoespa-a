const FIREBASE_ERROR_MAP: Record<string, string> = {
  'permission-denied':
    'No tienes permisos suficientes para realizar esta acción o algún campo no cumple el formato válido.',
  'unauthenticated':
    'Tu sesión ha caducado o no has iniciado sesión. Vuelve a entrar al portal.',
  'not-found': 'No se ha encontrado el registro solicitado.',
  'already-exists': 'Ya existe un registro con esos datos.',
  'unavailable': 'El servicio no está disponible temporalmente. Inténtalo de nuevo en unos segundos.',
  'failed-precondition': 'Falta un índice o condición previa en la base de datos.',
  'invalid-argument': 'Alguno de los datos introducidos no es válido.',
  'resource-exhausted': 'Se ha superado el límite temporal de solicitudes. Espera un momento.',
  'auth/invalid-credential': 'El correo o la contraseña no son correctos.',
  'auth/wrong-password': 'La contraseña introducida es incorrecta.',
  'auth/user-not-found': 'No existe ninguna cuenta con ese correo electrónico.',
  'auth/email-already-in-use': 'Ya existe una cuenta registrada con ese correo electrónico.',
  'auth/weak-password': 'La contraseña es demasiado débil (mínimo 6 caracteres).',
  'auth/invalid-email': 'El formato del correo electrónico no es válido.',
  'auth/too-many-requests':
    'Demasiados intentos fallidos. Espera unos minutos antes de volver a intentarlo.',
  'auth/popup-closed-by-user': 'Se cerró la ventana de acceso antes de completar el inicio de sesión.',
  'auth/popup-blocked': 'El navegador bloqueó la ventana emergente de acceso.',
  'auth/unauthorized-domain':
    'Este dominio no está autorizado en Firebase Authentication.',
  'auth/network-request-failed':
    'Error de conexión a internet. Comprueba tu red e inténtalo de nuevo.',
  'auth/user-disabled': 'Esta cuenta de usuario ha sido deshabilitada.',
};

export function translateError(err: unknown, fallback = 'Ha ocurrido un error inesperado.'): string {
  if (!err) return fallback;

  const maybeObj = err as { code?: string; message?: string };
  const code = maybeObj?.code || '';
  if (code && FIREBASE_ERROR_MAP[code]) {
    return FIREBASE_ERROR_MAP[code];
  }

  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();

  for (const [key, translated] of Object.entries(FIREBASE_ERROR_MAP)) {
    if (lower.includes(key)) {
      return translated;
    }
  }

  if (lower.includes('missing or insufficient permissions')) {
    return FIREBASE_ERROR_MAP['permission-denied'];
  }
  if (lower.includes('network') || lower.includes('failed to fetch')) {
    return FIREBASE_ERROR_MAP['auth/network-request-failed'];
  }

  return msg || fallback;
}
