import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { SolicitudAlta } from '../types/domain';

export interface NotificacionesPublicConfig {
  activo: boolean;
  emailjsServiceId?: string;
  emailjsTemplateId?: string;
  emailjsPublicKey?: string;
  updatedAt?: string;
}

export interface NotificacionesConfig extends NotificacionesPublicConfig {
  destinatarios: string[];
}

export const DEFAULT_NOTIFICACIONES_CONFIG: NotificacionesConfig = {
  destinatarios: [],
  activo: false,
  emailjsServiceId: '',
  emailjsTemplateId: '',
  emailjsPublicKey: '',
};

export async function loadNotificacionesDestinatarios(): Promise<string[]> {
  if (!db) return [];
  try {
    const snap = await getDoc(doc(db, 'configuracion', 'notificaciones_destinatarios'));
    if (!snap.exists()) return [];
    const data = snap.data() as { destinatarios?: unknown };
    return Array.isArray(data.destinatarios)
      ? data.destinatarios.filter((d): d is string => typeof d === 'string')
      : [];
  } catch {
    // La lista de destinatarios es privada (solo personal activo); el resto usa EmailJS sin ella.
    return [];
  }
}

export async function loadNotificacionesConfig(): Promise<NotificacionesConfig> {
  if (!db) return DEFAULT_NOTIFICACIONES_CONFIG;
  const snap = await getDoc(doc(db, 'configuracion', 'notificaciones'));
  const data = snap.exists() ? (snap.data() as Partial<NotificacionesPublicConfig>) : {};
  const destinatarios = await loadNotificacionesDestinatarios();
  return {
    destinatarios,
    activo: Boolean(data.activo),
    emailjsServiceId: typeof data.emailjsServiceId === 'string' ? data.emailjsServiceId : '',
    emailjsTemplateId: typeof data.emailjsTemplateId === 'string' ? data.emailjsTemplateId : '',
    emailjsPublicKey: typeof data.emailjsPublicKey === 'string' ? data.emailjsPublicKey : '',
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
  };
}

export async function saveNotificacionesConfig(config: NotificacionesConfig): Promise<void> {
  if (!db) throw new Error('Firebase Firestore no configurado.');
  const ahora = new Date().toISOString();
  const destinatarios = Array.from(
    new Set(
      config.destinatarios
        .map((d) => d.trim())
        .filter((d) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d))
    )
  ).slice(0, 20);

  await setDoc(doc(db, 'configuracion', 'notificaciones'), {
    activo: Boolean(config.activo),
    emailjsServiceId: config.emailjsServiceId || '',
    emailjsTemplateId: config.emailjsTemplateId || '',
    emailjsPublicKey: config.emailjsPublicKey || '',
    updatedAt: ahora,
  });
  await setDoc(doc(db, 'configuracion', 'notificaciones_destinatarios'), {
    destinatarios,
    updatedAt: ahora,
  });
}

async function sendEmailJs(
  cfg: NotificacionesConfig,
  templateParams: Record<string, string>
): Promise<boolean> {
  if (
    !cfg.activo ||
    !cfg.emailjsServiceId ||
    !cfg.emailjsTemplateId ||
    !cfg.emailjsPublicKey
  ) {
    return false;
  }
  const params: Record<string, string> = { ...templateParams };
  if (cfg.destinatarios.length > 0) {
    params.to_email = Array.from(new Set(cfg.destinatarios)).join(', ');
  }
  const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      service_id: cfg.emailjsServiceId,
      template_id: cfg.emailjsTemplateId,
      user_id: cfg.emailjsPublicKey,
      template_params: params,
    }),
  });
  return res.ok;
}

export async function sendSolicitudEmailNotification(
  solicitud: Omit<SolicitudAlta, 'id'>
): Promise<boolean> {
  try {
    const cfg = await loadNotificacionesConfig();
    return await sendEmailJs(cfg, {
      nombre: `${solicitud.nombre} ${solicitud.apellidos}`,
      dni: solicitud.dni,
      email: solicitud.email,
      telefono: solicitud.telefono,
      direccion: solicitud.direccion,
      motivo: solicitud.motivo || 'Sin observaciones',
      fecha: new Date(solicitud.fechaSolicitud).toLocaleString('es-ES'),
    });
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
    return await sendEmailJs(cfg, {
      nombre: registro.displayName,
      dni: 'Pendiente de activación',
      email: registro.email,
      telefono: `Registro vía ${registro.metodo === 'google' ? 'Google' : 'Correo y contraseña'}`,
      direccion: 'Área de Socios (/login)',
      motivo: `Nuevo usuario registrado pendiente de activación y asignación de rol en Usuarios y Roles.`,
      fecha: new Date().toLocaleString('es-ES'),
    });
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
