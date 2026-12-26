import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { SolicitudAlta } from '../types/domain';

export interface NotificacionesConfig {
  destinatarios: string[];
  activo: boolean;
  emailjsServiceId?: string;
  emailjsTemplateId?: string;
  emailjsPublicKey?: string;
  updatedAt?: string;
}

export const DEFAULT_NOTIFICACIONES_CONFIG: NotificacionesConfig = {
  destinatarios: [],
  activo: false,
  emailjsServiceId: '',
  emailjsTemplateId: '',
  emailjsPublicKey: '',
};

export async function loadNotificacionesConfig(): Promise<NotificacionesConfig> {
  if (!db) return DEFAULT_NOTIFICACIONES_CONFIG;
  const snap = await getDoc(doc(db, 'configuracion', 'notificaciones'));
  if (!snap.exists()) return DEFAULT_NOTIFICACIONES_CONFIG;
  const data = snap.data() as Partial<NotificacionesConfig>;
  return {
    destinatarios: Array.isArray(data.destinatarios) ? data.destinatarios : [],
    activo: Boolean(data.activo),
    emailjsServiceId: data.emailjsServiceId || '',
    emailjsTemplateId: data.emailjsTemplateId || '',
    emailjsPublicKey: data.emailjsPublicKey || '',
  };
}

export async function saveNotificacionesConfig(config: NotificacionesConfig): Promise<void> {
  if (!db) throw new Error('Firebase Firestore no configurado.');
  await setDoc(doc(db, 'configuracion', 'notificaciones'), {
    ...config,
    updatedAt: new Date().toISOString(),
  });
}

export async function sendSolicitudEmailNotification(
  solicitud: Omit<SolicitudAlta, 'id'>
): Promise<boolean> {
  try {
    const cfg = await loadNotificacionesConfig();
    if (
      !cfg.activo ||
      cfg.destinatarios.length === 0 ||
      !cfg.emailjsServiceId ||
      !cfg.emailjsTemplateId ||
      !cfg.emailjsPublicKey
    ) {
      return false;
    }

    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: cfg.emailjsServiceId,
        template_id: cfg.emailjsTemplateId,
        user_id: cfg.emailjsPublicKey,
        template_params: {
          to_email: cfg.destinatarios.join(', '),
          nombre: `${solicitud.nombre} ${solicitud.apellidos}`,
          dni: solicitud.dni,
          email: solicitud.email,
          telefono: solicitud.telefono,
          direccion: solicitud.direccion,
          motivo: solicitud.motivo || 'Sin observaciones',
          fecha: new Date(solicitud.fechaSolicitud).toLocaleString('es-ES'),
        },
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function sendNuevoRegistroEmailNotification(registro: {
  displayName: string;
  email: string;
  metodo: 'correo' | 'google';
}): Promise<boolean> {
  try {
    const cfg = await loadNotificacionesConfig();
    if (
      !cfg.activo ||
      cfg.destinatarios.length === 0 ||
      !cfg.emailjsServiceId ||
      !cfg.emailjsTemplateId ||
      !cfg.emailjsPublicKey
    ) {
      return false;
    }

    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: cfg.emailjsServiceId,
        template_id: cfg.emailjsTemplateId,
        user_id: cfg.emailjsPublicKey,
        template_params: {
          to_email: cfg.destinatarios.join(', '),
          nombre: registro.displayName,
          dni: 'Pendiente de activación',
          email: registro.email,
          telefono: `Registro vía ${registro.metodo === 'google' ? 'Google' : 'Correo y contraseña'}`,
          direccion: 'Área de Socios (/login)',
          motivo: `Nuevo usuario registrado pendiente de activación y asignación de rol en Usuarios y Roles.`,
          fecha: new Date().toLocaleString('es-ES'),
        },
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function buildMailtoSolicitud(destinatarios: string[], sol: SolicitudAlta): string {
  const to = encodeURIComponent(destinatarios.join(','));
  const subject = encodeURIComponent(`Solicitud de alta de socio: ${sol.nombre} ${sol.apellidos}`);
  const body = encodeURIComponent(
    [
      `Nueva solicitud de alta en Centro Cultural Casino España:`,
      ``,
      `Nombre: ${sol.nombre} ${sol.apellidos}`,
      `DNI/NIE: ${sol.dni}`,
      `Correo: ${sol.email}`,
      `Teléfono: ${sol.telefono}`,
      `Dirección: ${sol.direccion}`,
      `Observaciones: ${sol.motivo || '—'}`,
      `Estado actual: ${sol.estado}`,
    ].join('\n')
  );
  return `mailto:${to}?subject=${subject}&body=${body}`;
}
