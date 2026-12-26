import React, { useState } from 'react';
import { Lock, Mail, ShieldAlert, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { translateError } from '../lib/errorMessages';

export function LoginPage() {
  const { signIn, signInWithGoogle, signUp, configured, firebaseUser, profile, signOut } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!configured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-forest-950 p-6">
        <div className="card-elegant max-w-lg p-8">
          <div className="mb-4 flex items-center gap-3 text-earth-700">
            <ShieldAlert className="h-7 w-7" />
            <h1 className="font-display text-2xl font-semibold text-forest-950">
              Configuración de Firebase pendiente
            </h1>
          </div>
          <p className="text-sm leading-relaxed text-earth-800">
            La aplicación está lista para conectarse a Firebase, pero aún no se han configurado
            las variables de entorno <code className="rounded bg-earth-100 px-1.5 py-0.5 text-xs">VITE_FIREBASE_*</code>.
          </p>
          <ol className="mt-4 list-inside list-decimal space-y-1.5 text-sm text-forest-900">
            <li>Copia <code className="rounded bg-earth-100 px-1">.env.example</code> a <code className="rounded bg-earth-100 px-1">.env</code>.</li>
            <li>Introduce las credenciales de tu proyecto en Firebase Console.</li>
            <li>Actualiza <code className="rounded bg-earth-100 px-1">.firebaserc</code> con tu <code className="rounded bg-earth-100 px-1">projectId</code>.</li>
          </ol>
        </div>
      </div>
    );
  }

  if (firebaseUser && (!profile || !profile.activo)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-forest-950 p-6">
        <div className="card-elegant max-w-md p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-earth-100 text-earth-700">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="font-display text-2xl font-semibold text-forest-950">
            Cuenta pendiente de activación
          </h1>
          <p className="mt-2 text-sm text-earth-700">
            Tu cuenta (<strong>{firebaseUser.email}</strong>) ha sido registrada correctamente,
            pero requiere aprobación y asignación de permisos por Secretaría o Junta Directiva.
          </p>
          <button type="button" onClick={signOut} className="btn-secondary mt-6 w-full">
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signIn(email.trim(), password);
      } else {
        if (!displayName.trim()) {
          setError('El nombre completo es obligatorio.');
          setSubmitting(false);
          return;
        }
        await signUp(email.trim(), password, displayName.trim());
      }
    } catch (err) {
      setError(translateError(err, 'No se pudo completar la autenticación.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-forest-950">
      <div className="hidden flex-1 flex-col justify-between bg-gradient-to-br from-forest-900 via-forest-950 to-earth-950 p-12 text-earth-100 lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-earth-50 p-1 shadow-sm">
            <img
              src="/images/logo-casino.png"
              alt="Centro Cultural Casino España"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <span className="font-display text-2xl font-semibold tracking-wide text-earth-50">
              Centro Cultural Casino España
            </span>
          </div>
        </div>

        <div className="max-w-lg">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-earth-300">
            Plataforma de Gestión Integral
          </p>
          <h1 className="mt-3 font-display text-5xl font-semibold leading-tight text-earth-50">
            Tradición social, rigor contable y transparencia.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-forest-200">
            Administración unificada de socios, actividades culturales, tesorería,
            subvenciones, documentación oficial y auditoría de accesos.
          </p>
        </div>

        <p className="text-xs text-forest-400">
          Acceso protegido mediante Firebase Authentication y control de roles.
        </p>
      </div>

      <div className="flex flex-1 items-center justify-center bg-earth-50 p-6 sm:p-12">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <h2 className="font-display text-3xl font-semibold text-forest-950">
              {mode === 'login' ? 'Iniciar sesión' : 'Solicitar registro'}
            </h2>
            <p className="mt-1 text-sm text-earth-700">
              {mode === 'login'
                ? 'Accede con tus credenciales institucionales o de socio.'
                : 'Crea tu acceso inicial. Secretaría validará tu alta.'}
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="label-field">Nombre y apellidos</label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-earth-500" />
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="input-field pl-10"
                    placeholder="Ej. María García López"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="label-field">Correo electrónico</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-earth-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field pl-10"
                  placeholder="usuario@casinoespana.es"
                />
              </div>
            </div>

            <div>
              <label className="label-field">Contraseña</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-earth-500" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field pl-10"
                  placeholder="Mínimo 6 caracteres"
                />
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
              {submitting
                ? 'Procesando...'
                : mode === 'login'
                ? 'Entrar al portal'
                : 'Registrar cuenta'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-earth-200" />
            <span className="text-xs uppercase tracking-wider text-earth-600">o</span>
            <div className="h-px flex-1 bg-earth-200" />
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={async () => {
              setError(null);
              setSubmitting(true);
              try {
                await signInWithGoogle();
              } catch (err) {
                setError(translateError(err, 'No se pudo iniciar sesión con Google.'));
              } finally {
                setSubmitting(false);
              }
            }}
            className="btn-secondary w-full py-3"
          >
            Continuar con Google
          </button>

          <div className="mt-6 text-center text-sm text-earth-700">
            {mode === 'login' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className="font-semibold text-forest-700 hover:underline"
              >
                ¿No tienes cuenta? Regístrate aquí
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className="font-semibold text-forest-700 hover:underline"
              >
                ¿Ya tienes cuenta? Inicia sesión
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
