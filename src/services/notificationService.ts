import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { SolicitudAlta } from '../types/domain';

export interface WhatsAppDestinatario {
  nombre: string;
  telefono: string; // Con prefijo internacional sin +, ej: 34600112233
  apikey: string;
}

export interface NotificacionesConfig {
  destinatarios: string[];
  activo: boolean;
  emailjsServiceId?: string;
  emailjsTemplateId?: string;
  emailjsPublicKey?: string;
  whatsappActivo?: boolean;
  whatsappDestinatarios?: WhatsAppDestinatario[];
  telegramActivo?: boolean;
  telegramBotToken?: string;
  telegramChatIds?: string[];
  updatedAt?: string;
}

export const DEFAULT_NOTIFICACIONES_CONFIG: NotificacionesConfig = {
  destinatarios: [],
  activo: false,
  emailjsServiceId: '',
  emailjsTemplateId: '',
  emailjsPublicKey: '',
  whatsappActivo: false,
  whatsappDestinatarios: [],
  telegramActivo: false,
  telegramBotToken: '',
  telegramChatIds: [],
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
    whatsappActivo: Boolean(data.whatsappActivo),
    whatsappDestinatarios: Array.isArray(data.whatsappDestinatarios)
      ? data.whatsappDestinatarios
      : [],
    telegramActivo: Boolean(data.telegramActivo),
    telegramBotToken: data.telegramBotToken || '',
    telegramChatIds: Array.isArray(data.telegramChatIds) ? data.telegramChatIds : [],
  };
}

export async function saveNotificacionesConfig(config: NotificacionesConfig): Promise<void> {
  if (!db) throw new Error('Firebase Firestore no configurado.');
  await setDoc(doc(db, 'configuracion', 'notificaciones'), {
    ...config,
    updatedAt: new Date().toISOString(),
  });
}

function normalizePhone(phone: string): string {
  return phone.replace(/[^\d]/g, '');
}

export async function sendTelegramAlert(
  mensaje: string,
  overrideConfig?: NotificacionesConfig
): Promise<boolean> {
  try {
    const cfg = overrideConfig ?? (await loadNotificacionesConfig());
    const token = cfg.telegramBotToken?.trim();
    const chats = (cfg.telegramChatIds || []).map((c) => c.trim()).filter(Boolean);
    if (!cfg.telegramActivo || !token || chats.length === 0) return false;

    const results = await Promise.allSettled(
      chats.map((chatId) =>
        fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text: mensaje,
          }),
        })
      )
    );
    return results.some((r) => r.status === 'fulfilled' && r.value.ok);
  } catch {
    return false;
  }
}

export async function sendWhatsAppAlert(
  mensaje: string,
  overrideConfig?: NotificacionesConfig
): Promise<boolean> {
  try {
    const cfg = overrideConfig ?? (await loadNotificacionesConfig());
    const lista = cfg.whatsappDestinatarios || [];
    if (!cfg.whatsappActivo || lista.length === 0) return false;

    const validos = lista.filter((d) => normalizePhone(d.telefono) && d.apikey.trim());
    if (validos.length === 0) return false;

    await Promise.allSettled(
      validos.map((d) => {
        const phone = normalizePhone(d.telefono);
        const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(
          phone
        )}&text=${encodeURIComponent(mensaje)}&apikey=${encodeURIComponent(d.apikey.trim())}`;
        return fetch(url, { mode: 'no-cors' });
      })
    );
    return true;
  } catch {
    return false;
  }
}

export async function sendSolicitudEmailNotification(
  solicitud: Omit<SolicitudAlta, 'id'>
): Promise<boolean> {
  try {
    const cfg = await loadNotificacionesConfig();

    const waMsg = [
      `📋 *Nueva solicitud de alta — CasinoEspaña*`,
      `Nombre: ${solicitud.nombre} ${solicitud.apellidos}`,
      `DNI: ${solicitud.dni}`,
      `Tel: ${solicitud.telefono}`,
      `Email: ${solicitud.email}`,
      `Revísala en: https://casinoespana.web.app/solicitudes`,
    ].join('\n');
    await Promise.allSettled([
      sendWhatsAppAlert(waMsg, cfg),
      sendTelegramAlert(waMsg, cfg),
    ]);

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

    const waMsg = [
      `🔔 *Nuevo registro pendiente de activar — CasinoEspaña*`,
      `Usuario: ${registro.displayName}`,
      `Email: ${registro.email}`,
      `Acceso: ${registro.metodo === 'google' ? 'Google' : 'Correo y contraseña'}`,
      `Actívalo en: https://casinoespana.web.app/usuarios`,
    ].join('\n');
    await Promise.allSettled([
      sendWhatsAppAlert(waMsg, cfg),
      sendTelegramAlert(waMsg, cfg),
    ]);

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

export function buildWhatsappSolicitudUrl(telefonoDestino: string, sol: SolicitudAlta): string {
  const phone = normalizePhone(telefonoDestino);
  const text = encodeURIComponent(
    [
      `Nueva solicitud de alta en CasinoEspaña:`,
      `Nombre: ${sol.nombre} ${sol.apellidos}`,
      `DNI: ${sol.dni}`,
      `Tel: ${sol.telefono}`,
      `Email: ${sol.email}`,
      `Revisar en: https://casinoespana.web.app/solicitudes`,
    ].join('\n')
  );
  return phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
}
