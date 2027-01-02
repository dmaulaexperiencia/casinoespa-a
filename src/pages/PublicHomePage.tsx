import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  HelpCircle,
  Image as ImageIcon,
  Landmark,
  LogIn,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { usePendingCounts } from '../hooks/usePendingCounts';
import { translateError } from '../lib/errorMessages';
import { buildWhatsAppShareUrl } from '../lib/calendarExport';
import { createDocument, limit, orderBy, subscribeCollection, where } from '../services/firestoreService';
import { sendSolicitudEmailNotification } from '../services/notificationService';
import { getNextActiveOccurrence, getPeriodicidadLabel } from '../lib/recurrence';
import { DEFAULT_WEB_CONTENIDO } from '../data/defaultWebContent';
import type {
  Actividad,
  EventoCalendario,
  FotoGaleria,
  PilarIcono,
  WebContenido,
} from '../types/domain';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  isUpcomingOrOngoing,
  Modal,
  StatusBadge,
} from '../components/ui';

const MAPS_URL =
  'https://www.google.com/maps/search/?api=1&query=Paseo+de+la+Ribera,+Ayamonte,+Huelva';
const MAPS_EMBED_URL =
  'https://maps.google.com/maps?q=Paseo+de+la+Ribera,+Ayamonte,+Huelva&t=&z=16&ie=UTF8&iwloc=&output=embed';
const FACEBOOK_URL =
  'https://www.facebook.com/p/Asociaci%C3%B3n-Cultural-Casino-Espa%C3%B1a-61586673836986/';

function renderPilarIcon(icono: PilarIcono) {
  switch (icono) {
    case 'users':
      return <Users className="h-5 w-5" />;
    case 'book':
      return <BookOpen className="h-5 w-5" />;
    case 'award':
      return <Award className="h-5 w-5" />;
    case 'calendar':
      return <Calendar className="h-5 w-5" />;
    case 'sparkles':
      return <Sparkles className="h-5 w-5" />;
    case 'landmark':
    default:
      return <Landmark className="h-5 w-5" />;
  }
}

export function PublicHomePage() {
  const { firebaseUser, profile, configured, canWrite } = useAuth();
  const isAuthenticated = Boolean(firebaseUser && profile?.activo);
  const canInscribirse = !firebaseUser || canWrite('inscripciones');
  const { pendingSolicitudes, pendingUsuarios, pendingInscripciones, totalPending } = usePendingCounts();

  const [eventos, setEventos] = useState<EventoCalendario[]>([]);
  const [actividades, setActividades] = useState<Actividad[]>([]);
  const [fotos, setFotos] = useState<FotoGaleria[]>([]);
  const [webContenido, setWebContenido] = useState<Omit<WebContenido, 'id'>>(DEFAULT_WEB_CONTENIDO);
  const [activeHistoriaIdx, setActiveHistoriaIdx] = useState(0);
  const [selectedFoto, setSelectedFoto] = useState<FotoGaleria | null>(null);
  const [inscripcionAct, setInscripcionAct] = useState<Actividad | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [rgpdModalOpen, setRgpdModalOpen] = useState(false);
  const [scrollY, setScrollY] = useState(0);
  const [isFadingNav, setIsFadingNav] = useState(false);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, targetId: string) => {
    e.preventDefault();
    const target = document.getElementById(targetId);
    if (!target) return;
    setIsFadingNav(true);
    window.setTimeout(() => {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.setTimeout(() => setIsFadingNav(false), 260);
    }, 160);
  };

  useEffect(() => {
    const onScroll = () => setScrollY(window.scrollY || 0);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const elements = document.querySelectorAll('.reveal-on-scroll');
    if (!('IntersectionObserver' in window)) {
      elements.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [eventos.length, actividades.length, fotos.length, webContenido]);

  const [insForm, setInsForm] = useState({ nombre: '', email: '', telefono: '' });
  const [insSending, setInsSending] = useState(false);
  const [insOk, setInsOk] = useState(false);
  const [insError, setInsError] = useState<string | null>(null);

  const handlePublicInscripcion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inscripcionAct || !canInscribirse) return;
    setInsError(null);
    setInsSending(true);
    try {
      await createDocument('inscripciones', {
        actividadId: inscripcionAct.id,
        actividadTitulo: inscripcionAct.titulo,
        socioUid: firebaseUser ? firebaseUser.uid : 'publico',
        socioId: isAuthenticated ? profile?.socioId ?? null : null,
        socioNombre: insForm.nombre.trim(),
        contactoEmail: insForm.email.trim(),
        contactoTelefono: insForm.telefono.trim(),
        estado: 'confirmada',
        pagado: inscripcionAct.precioSocio === 0,
        importe: inscripcionAct.precioSocio,
        fechaInscripcion: new Date().toISOString(),
      });
      setInsOk(true);
      setInsForm({ nombre: '', email: '', telefono: '' });
    } catch (err) {
      setInsError(translateError(err, 'No se pudo completar la inscripción.'));
    } finally {
      setInsSending(false);
    }
  };

  const [socioForm, setSocioForm] = useState({
    nombre: '',
    apellidos: '',
    dni: '',
    email: '',
    telefono: '',
    direccion: '',
    motivo: '',
  });
  const [aceptaRgpd, setAceptaRgpd] = useState(false);
  const [sendingSolicitud, setSendingSolicitud] = useState(false);
  const [solicitudEnviada, setSolicitudEnviada] = useState(false);
  const [solicitudError, setSolicitudError] = useState<string | null>(null);

  const handleSolicitudSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSolicitudError(null);
    if (!aceptaRgpd) {
      setSolicitudError(
        'Debes aceptar la Política de Privacidad y el tratamiento de datos (RGPD) para enviar la solicitud.'
      );
      return;
    }
    setSendingSolicitud(true);
    try {
      const nuevaSolicitud = {
        ...socioForm,
        categoriaId: '',
        solicitanteUid: firebaseUser?.uid ?? 'publico',
        estado: 'pendiente' as const,
        fechaSolicitud: new Date().toISOString(),
      };
      await createDocument('solicitudes', nuevaSolicitud);
      await sendSolicitudEmailNotification(nuevaSolicitud);
      setSolicitudEnviada(true);
      setAceptaRgpd(false);
      setSocioForm({
        nombre: '',
        apellidos: '',
        dni: '',
        email: '',
        telefono: '',
        direccion: '',
        motivo: '',
      });
    } catch (err) {
      setSolicitudError(translateError(err, 'No se pudo enviar la solicitud. Inténtalo de nuevo.'));
    } finally {
      setSendingSolicitud(false);
    }
  };

  useEffect(() => {
    if (!configured) return;
    const u1 = subscribeCollection<EventoCalendario>(
      'calendario',
      (items) => {
        const upcoming = items
          .filter((ev) => isUpcomingOrOngoing(ev.fechaInicio, ev.fechaFin))
          .sort((a, b) => (a.fechaInicio || '').localeCompare(b.fechaInicio || ''));
        setEventos(upcoming);
      },
      undefined,
      // Limitado para reducir lecturas en el plan gratuito.
      [where('visibilidad', '==', 'socios'), orderBy('fechaInicio', 'asc'), limit(30)]
    );

    const u2 = subscribeCollection<Actividad>(
      'actividades',
      (items) => {
        const upcoming = items
          .map((act) => {
            const next = getNextActiveOccurrence(act);
            if (!next) return null;
            return { ...act, fechaInicio: next.fechaInicio, fechaFin: next.fechaFin };
          })
          .filter((act): act is Actividad => act !== null)
          .sort((a, b) => (a.fechaInicio || '').localeCompare(b.fechaInicio || ''));
        setActividades(upcoming);
      },
      undefined,
      [where('estado', '==', 'publicada'), orderBy('fechaInicio', 'desc'), limit(40)]
    );

    const u3 = subscribeCollection<FotoGaleria>(
      'galeria',
      (items) => {
        const sorted = [...items].sort((a, b) =>
          (b.fechaSubida || '').localeCompare(a.fechaSubida || '')
        );
        setFotos(sorted.slice(0, 24));
      },
      undefined,
      [where('publica', '==', true), orderBy('fechaSubida', 'desc'), limit(24)]
    );

    const u4 = db
      ? onSnapshot(doc(db, 'web_contenido', 'principal'), (snap) => {
          if (snap.exists()) {
            const data = snap.data() as Partial<WebContenido>;
            setWebContenido({
              nuestraCasaEyebrow:
                data.nuestraCasaEyebrow ?? DEFAULT_WEB_CONTENIDO.nuestraCasaEyebrow,
              nuestraCasaTitulo:
                data.nuestraCasaTitulo ?? DEFAULT_WEB_CONTENIDO.nuestraCasaTitulo,
              pilares:
                Array.isArray(data.pilares) && data.pilares.length > 0
                  ? data.pilares
                  : DEFAULT_WEB_CONTENIDO.pilares,
              historiaEyebrow:
                data.historiaEyebrow ?? DEFAULT_WEB_CONTENIDO.historiaEyebrow,
              historiaTitulo: data.historiaTitulo ?? DEFAULT_WEB_CONTENIDO.historiaTitulo,
              historiaSubtitulo:
                data.historiaSubtitulo ?? DEFAULT_WEB_CONTENIDO.historiaSubtitulo,
              capitulosHistoria:
                Array.isArray(data.capitulosHistoria) && data.capitulosHistoria.length > 0
                  ? data.capitulosHistoria
                  : DEFAULT_WEB_CONTENIDO.capitulosHistoria,
              horarioGeneralDiario:
                data.horarioGeneralDiario ?? DEFAULT_WEB_CONTENIDO.horarioGeneralDiario,
              actividadesDiarias:
                Array.isArray(data.actividadesDiarias)
                  ? data.actividadesDiarias
                  : DEFAULT_WEB_CONTENIDO.actividadesDiarias,
              faqs:
                Array.isArray(data.faqs)
                  ? data.faqs
                  : DEFAULT_WEB_CONTENIDO.faqs,
            });
          }
        })
      : () => {};

    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, [configured]);

  const safeHistoriaIdx = Math.min(
    activeHistoriaIdx,
    Math.max(0, webContenido.capitulosHistoria.length - 1)
  );
  const activeCap = webContenido.capitulosHistoria[safeHistoriaIdx];
  const actividadesDiariasActivas = (webContenido.actividadesDiarias || []).filter((a) => a.activa);
  const faqsActivas = (webContenido.faqs ?? DEFAULT_WEB_CONTENIDO.faqs ?? []).filter(
    (f) => f.activa !== false
  );
  const horarioGeneral =
    webContenido.horarioGeneralDiario ||
    'Lunes a viernes: 09:00 – 14:00 y 16:00 – 20:00 · Sábados: 09:00 – 14:00';

  return (
    <div className="min-h-screen bg-[#f6f1e7] text-forest-950">
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-30 bg-[#f6f1e7] transition-opacity duration-300 ${
          isFadingNav ? 'opacity-55' : 'opacity-0'
        }`}
      />
      {/* Barra de navegación editorial */}
      <header className="sticky top-0 z-40 border-b border-forest-900/10 bg-[#f6f1e7]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <a href="#inicio" className="flex items-center gap-3">
            <img
              src="/images/logo-casino.png"
              alt="Centro Cultural Casino España"
              className="h-11 w-11 object-contain drop-shadow-sm"
            />
            <div>
              <span className="font-display text-2xl font-bold tracking-tight text-forest-950">
                CasinoEspaña
              </span>
              <p className="hidden text-[10px] font-semibold uppercase tracking-[0.22em] text-earth-700 sm:block">
                Centro Cultural Casino España
              </p>
            </div>
          </a>

          <nav className="hidden items-center gap-7 text-[13px] font-semibold tracking-wide text-forest-900 md:flex">
            <a
              href="#informacion"
              onClick={(e) => handleNavClick(e, 'informacion')}
              className="nav-link-editorial hover:text-earth-700"
            >
              Nuestra Casa
            </a>
            <a
              href="#historia"
              onClick={(e) => handleNavClick(e, 'historia')}
              className="nav-link-editorial hover:text-earth-700"
            >
              Historia
            </a>
            <a
              href="#eventos"
              onClick={(e) => handleNavClick(e, 'eventos')}
              className="nav-link-editorial hover:text-earth-700"
            >
              Agenda
            </a>
            <a
              href="#galeria"
              onClick={(e) => handleNavClick(e, 'galeria')}
              className="nav-link-editorial hover:text-earth-700"
            >
              Galería
            </a>
            <a
              href="#faq"
              onClick={(e) => handleNavClick(e, 'faq')}
              className="nav-link-editorial hover:text-earth-700"
            >
              FAQ
            </a>
            <a
              href="#hacerse-socio"
              onClick={(e) => handleNavClick(e, 'hacerse-socio')}
              className="nav-link-editorial hover:text-earth-700"
            >
              Hacerse Socio
            </a>
          </nav>

          <Link
            to={isAuthenticated ? '/panel' : '/login'}
            title={
              totalPending > 0
                ? `${pendingSolicitudes} solicitud(es), ${pendingUsuarios} usuario(s) y ${pendingInscripciones} inscripción(es) pendientes`
                : undefined
            }
            className="relative inline-flex items-center gap-2 rounded-full bg-forest-900 px-4 py-2 text-xs font-semibold text-earth-50 shadow-sm transition hover:bg-forest-800 sm:text-sm"
          >
            <LogIn className="h-4 w-4 text-earth-300" />
            {isAuthenticated ? 'Panel' : 'Área de Socios'}
            {isAuthenticated && totalPending > 0 && (
              <span
                aria-label={`${totalPending} pendientes`}
                className="inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold leading-none text-white shadow-sm"
              >
                {totalPending}
              </span>
            )}
          </Link>
        </div>
      </header>

      {/* Cabecera compacta con Salón de Billar, transparencia equilibrada y parallax */}
      <section id="inicio" className="relative overflow-hidden bg-forest-950 text-earth-50">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -bottom-24 inset-x-0 opacity-20"
          style={{
            backgroundImage: "url('/images/salon-billar.jpg')",
            backgroundSize: 'cover',
            backgroundPosition: 'center 42%',
            transform: `translate3d(0, ${Math.min(scrollY * 0.38, 120)}px, 0)`,
            willChange: 'transform',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-forest-950/96 via-forest-950/88 to-earth-950/80"
        />

        <div className="relative mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8 lg:py-16">
          <div className="lg:col-span-7">
            <div className="animate-gentle-float tag-float inline-flex items-center gap-2 rounded-full border border-earth-300/35 bg-forest-950/60 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-earth-200 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-earth-300" />
              Tradición · Tertulia · Cultura
            </div>
            <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.04] tracking-tight text-earth-50 sm:text-5xl lg:text-[3.4rem]">
              Un salón histórico para la vida cultural y social de nuestra ciudad.
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-earth-100/90 sm:text-base">
              En <strong>Centro Cultural Casino España</strong> preservamos el encuentro cercano
              entre generaciones: ajedrez, dominó, biblioteca, conferencias y celebraciones bajo
              nuestros tradicionales techos de madera y azulejos.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href="#eventos"
                className="inline-flex items-center gap-2 rounded-full bg-earth-400 px-5 py-2.5 text-sm font-semibold text-forest-950 shadow-sm transition hover:bg-earth-300"
              >
                Ver agenda
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#hacerse-socio"
                className="inline-flex items-center gap-2 rounded-full border border-earth-300/45 px-5 py-2.5 text-sm font-semibold text-earth-100 transition hover:bg-forest-800/60"
              >
                <UserPlus className="h-4 w-4" />
                Hacerse socio
              </a>
            </div>
          </div>

          <div
            className="flex justify-center lg:col-span-5"
            style={{
              transform: `translate3d(0, ${Math.min(scrollY * -0.07, 0)}px, 0)`,
            }}
          >
            <div className="relative flex flex-col items-center justify-center rounded-3xl border border-earth-300/25 bg-forest-950/35 px-8 py-6 text-center shadow-2xl backdrop-blur-sm">
              <img
                src="/images/escudo-casino.png"
                alt="Escudo Centro Cultural Casino España"
                className="h-52 w-52 object-contain opacity-90 drop-shadow-[0_10px_25px_rgba(0,0,0,0.45)] transition duration-500 hover:scale-[1.03] hover:opacity-100 sm:h-60 sm:w-60"
              />
              <p className="mt-3 font-display text-xl font-semibold tracking-wide text-earth-100/90">
                Salones Nobles y Tertulia
              </p>
              <p className="mt-0.5 text-xs text-earth-200/80">
                {eventos.length + actividades.length} citas en nuestra agenda cultural
              </p>
            </div>
          </div>
        </div>
        <div className="azulejo-divider" />
      </section>

      {/* Sección Nuestra Casa — Columnas arquitectónicas con numeración editorial */}
      <section id="informacion" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-col justify-between gap-4 border-b border-forest-900/15 pb-6 md:flex-row md:items-end">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.22em] text-earth-700">
              {webContenido.nuestraCasaEyebrow}
            </span>
            <h2 className="mt-1.5 font-display text-4xl font-semibold text-forest-950 sm:text-5xl">
              {webContenido.nuestraCasaTitulo}
            </h2>
          </div>
          <p className="max-w-sm text-xs leading-relaxed text-earth-800 sm:text-sm">
            Tres pilares que definen la vida diaria de nuestra sociedad cultural desde su fundación.
          </p>
        </div>

        <div className="grid gap-8 md:grid-cols-3">
          {webContenido.pilares.map((pilar, idx) => (
            <div
              key={pilar.id}
              className="reveal-on-scroll group relative border-t-2 border-forest-900/20 pt-6 transition hover:border-forest-700"
              style={{ transitionDelay: `${idx * 80}ms` }}
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="font-display text-3xl font-bold text-earth-500">
                  0{idx + 1}
                </span>
                <span className="tag-float rounded-full bg-forest-900/5 p-2.5 text-forest-800 ring-1 ring-forest-900/10">
                  {renderPilarIcon(pilar.icono)}
                </span>
              </div>
              <h3 className="font-display text-2xl font-semibold text-forest-950">
                {pilar.titulo}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-earth-800">
                {pilar.descripcion}
              </p>
            </div>
          ))}
        </div>

        {/* Tira editorial con datos reales de la casa */}
        <div className="reveal-on-scroll mt-12 grid gap-4 rounded-2xl border border-earth-300/80 bg-white/80 p-6 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
          <div className="border-b border-earth-200 pb-4 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-4">
            <p className="font-display text-3xl font-bold text-forest-900">
              {actividadesDiariasActivas.length}
            </p>
            <p className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-earth-700">
              Espacios diarios activos
            </p>
          </div>
          <div className="border-b border-earth-200 pb-4 sm:border-b-0 lg:border-r lg:pb-0 lg:pr-4">
            <p className="font-display text-3xl font-bold text-forest-900">
              {actividades.length + eventos.length}
            </p>
            <p className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-earth-700">
              Próximas citas en agenda
            </p>
          </div>
          <div className="border-b border-earth-200 pb-4 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-4">
            <p className="font-display text-3xl font-bold text-forest-900">
              {fotos.length}
            </p>
            <p className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-earth-700">
              Fotografías en galería
            </p>
          </div>
          <div>
            <p className="font-display text-2xl font-bold leading-tight text-forest-900">
              Paseo de la Ribera
            </p>
            <p className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-earth-700">
              Ayamonte · Huelva
            </p>
          </div>
        </div>
      </section>

      {/* Apartado destacado de Historia — Crónica interactiva con pestañas e imágenes */}
      <section id="historia" className="bg-forest-950 py-16 text-earth-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <span className="text-xs font-bold uppercase tracking-[0.22em] text-earth-300">
                {webContenido.historiaEyebrow}
              </span>
              <h2 className="mt-2 font-display text-4xl font-semibold text-earth-50 sm:text-5xl">
                {webContenido.historiaTitulo}
              </h2>
            </div>
            {webContenido.historiaSubtitulo && (
              <p className="max-w-md text-sm leading-relaxed text-forest-200">
                {webContenido.historiaSubtitulo}
              </p>
            )}
          </div>

          {/* Pestañas de capítulos + barra de progreso temporal */}
          <div className="mb-6 space-y-3">
            <div
              className="flex flex-wrap gap-2"
              role="tablist"
              aria-label="Etapas de la historia"
            >
              {webContenido.capitulosHistoria.map((cap, idx) => {
                const active = idx === safeHistoriaIdx;
                return (
                  <button
                    key={cap.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveHistoriaIdx(idx)}
                    className={`tag-float rounded-full px-4 py-2 text-xs font-semibold transition-all duration-300 sm:text-sm ${
                      active
                        ? 'scale-[1.03] bg-earth-400 text-forest-950 shadow-md ring-2 ring-earth-300/50'
                        : 'border border-forest-700 bg-forest-900/60 text-earth-100 hover:border-earth-400/50 hover:bg-forest-800'
                    }`}
                  >
                    {String(idx + 1).padStart(2, '0')} · {cap.pestana}
                  </button>
                );
              })}
            </div>
            {webContenido.capitulosHistoria.length > 1 && (
              <div className="h-1 w-full overflow-hidden rounded-full bg-forest-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-earth-400 to-earth-200 transition-all duration-500 ease-out"
                  style={{
                    width: `${((safeHistoriaIdx + 1) / webContenido.capitulosHistoria.length) * 100}%`,
                  }}
                />
              </div>
            )}
          </div>

          {activeCap && (
            <div
              key={activeCap.id}
              className="animate-historia-enter overflow-hidden rounded-2xl border border-forest-800 bg-forest-900/60 shadow-2xl"
            >
              <div className="grid lg:grid-cols-12">
                {activeCap.imagenUrl && (
                  <div className="group relative overflow-hidden bg-forest-950 lg:col-span-5">
                    <img
                      src={activeCap.imagenUrl}
                      alt={activeCap.titulo}
                      className="animate-historia-image h-72 w-full object-cover transition duration-700 group-hover:scale-105 lg:h-full"
                    />
                    {activeCap.pieFoto && (
                      <p className="bg-forest-950/90 px-4 py-2.5 text-xs text-earth-200">
                        {activeCap.pieFoto}
                      </p>
                    )}
                  </div>
                )}
                <div
                  className={`flex flex-col justify-between p-6 sm:p-10 ${
                    activeCap.imagenUrl ? 'lg:col-span-7' : 'lg:col-span-12'
                  }`}
                >
                  <div>
                    <span className="inline-block rounded-full border border-earth-400/30 bg-earth-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-earth-200">
                      {activeCap.epoca}
                    </span>
                    <h3 className="mt-4 font-display text-3xl font-semibold text-earth-50 sm:text-4xl">
                      {activeCap.titulo}
                    </h3>
                    <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-forest-100 sm:text-base">
                      {activeCap.contenido}
                    </p>
                  </div>

                  {webContenido.capitulosHistoria.length > 1 && (
                    <div className="mt-8 flex items-center justify-between border-t border-forest-800 pt-4">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveHistoriaIdx(
                            (safeHistoriaIdx - 1 + webContenido.capitulosHistoria.length) %
                              webContenido.capitulosHistoria.length
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-full border border-forest-700 px-3.5 py-1.5 text-xs font-semibold text-earth-100 transition hover:bg-forest-800"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Anterior
                      </button>
                      <span className="text-xs font-medium text-earth-300">
                        Capítulo {safeHistoriaIdx + 1} de {webContenido.capitulosHistoria.length}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveHistoriaIdx(
                            (safeHistoriaIdx + 1) % webContenido.capitulosHistoria.length
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-full border border-forest-700 px-3.5 py-1.5 text-xs font-semibold text-earth-100 transition hover:bg-forest-800"
                      >
                        Siguiente
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Agenda de Actividades y Eventos */}
      <section id="eventos" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-col justify-between gap-4 border-b border-forest-900/15 pb-6 sm:flex-row sm:items-end">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.22em] text-earth-700">
              Agenda Oficial
            </span>
            <h2 className="mt-1.5 font-display text-4xl font-semibold text-forest-950 sm:text-5xl">
              Actividades y Calendario
            </h2>
          </div>
          <Link
            to={isAuthenticated ? '/panel' : '/login'}
            className="inline-flex items-center gap-2 rounded-full border border-forest-900/20 bg-white px-4 py-2 text-xs font-semibold text-forest-900 transition hover:bg-earth-100"
          >
            Acceso Área de Socios
          </Link>
        </div>

        <div className="space-y-10">
          {actividades.length > 0 && (() => {
            const featured = actividades[0];
            const soloSocios = featured.accesoInscripcion === 'socios';
            const periodicidadLabel = getPeriodicidadLabel(featured);
            return (
              <article className="card-hover-lift reveal-on-scroll grid overflow-hidden rounded-3xl border border-forest-900/15 bg-forest-950 text-earth-50 shadow-lg lg:grid-cols-12">
                {featured.imagenUrl && (
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-forest-900 lg:col-span-5 lg:aspect-auto">
                    <img
                      src={featured.imagenUrl}
                      alt={featured.titulo}
                      className="h-full w-full object-cover transition duration-700 hover:scale-105"
                    />
                  </div>
                )}
                <div
                  className={`flex flex-col justify-between p-6 sm:p-8 ${
                    featured.imagenUrl ? 'lg:col-span-7' : 'lg:col-span-12'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-earth-300 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-forest-950">
                        Próxima cita destacada
                      </span>
                      <span className="rounded-full border border-earth-300/35 bg-forest-900 px-2.5 py-0.5 text-[11px] font-semibold text-earth-100">
                        {soloSocios ? 'Reservada a socios' : 'Abierta a todos'}
                      </span>
                      {periodicidadLabel && (
                        <span className="rounded-full border border-forest-700 px-2.5 py-0.5 text-[11px] font-semibold text-forest-200">
                          {periodicidadLabel}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-4 font-display text-3xl font-semibold text-earth-50 sm:text-4xl">
                      {featured.titulo}
                    </h3>
                    <p className="mt-3 max-w-2xl text-sm leading-relaxed text-forest-100 sm:text-base">
                      {featured.descripcion}
                    </p>
                    <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-earth-200 sm:text-sm">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-earth-300" />
                        {formatDateTime(featured.fechaInicio)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-earth-300" />
                        {featured.ubicacion}
                      </span>
                      <span className="font-semibold text-earth-100">
                        {featured.precioSocio === 0 ? 'Gratuita' : formatCurrency(featured.precioSocio)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-forest-800 pt-5">
                    {soloSocios ? (
                      <Link
                        to={isAuthenticated ? '/actividades' : '/login'}
                        className="inline-flex items-center gap-2 rounded-full bg-earth-200 px-5 py-2.5 text-xs font-bold text-forest-950 transition hover:bg-earth-100 sm:text-sm"
                      >
                        {isAuthenticated ? 'Apuntarse en Área de Socios' : 'Solo socios · Iniciar sesión'}
                      </Link>
                    ) : !canInscribirse ? (
                      <span className="rounded-full border border-forest-700 px-4 py-2 text-xs font-semibold text-forest-200">
                        Inscripción no disponible para tu rol
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setInsOk(false);
                          setInsError(null);
                          setInsForm({
                            nombre: profile?.displayName || '',
                            email: profile?.email || '',
                            telefono: profile?.telefono || '',
                          });
                          setInscripcionAct(featured);
                        }}
                        className="inline-flex items-center gap-2 rounded-full bg-earth-200 px-5 py-2.5 text-xs font-bold text-forest-950 transition hover:bg-earth-100 sm:text-sm"
                      >
                        Apuntarse a la actividad
                      </button>
                    )}
                    <a
                      href={buildWhatsAppShareUrl(
                        `📅 ${featured.titulo}\n🗓 ${formatDateTime(featured.fechaInicio)}\n📍 ${featured.ubicacion || 'Centro Cultural Casino España, Ayamonte'}\nMás información en https://casinoespana.web.app/#eventos`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-forest-700 bg-forest-900 px-4 py-2.5 text-xs font-semibold text-emerald-200 transition hover:bg-forest-800"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Compartir en WhatsApp
                    </a>
                  </div>
                </div>
              </article>
            );
          })()}

          {(eventos.length > 0 || actividades.length > 1) && (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {actividades.slice(1).map((act) => {
                const soloSocios = act.accesoInscripcion === 'socios';
                const periodicidadLabel = getPeriodicidadLabel(act);
                return (
                  <article
                    key={`act-${act.id}`}
                    className="card-hover-lift reveal-on-scroll flex flex-col justify-between overflow-hidden rounded-2xl border border-earth-300/70 bg-white shadow-sm"
                  >
                    <div>
                      {act.imagenUrl && (
                        <div className="aspect-[16/9] w-full overflow-hidden bg-earth-100">
                          <img
                            src={act.imagenUrl}
                            alt={act.titulo}
                            className="h-full w-full object-cover transition duration-500 hover:scale-105"
                          />
                        </div>
                      )}
                      <div className="p-6">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`tag-float rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                soloSocios
                                  ? 'bg-forest-900 text-earth-100'
                                  : 'bg-forest-100 text-forest-900'
                              }`}
                            >
                              {soloSocios ? 'Reservada a socios' : 'Abierta a todos'}
                            </span>
                            {periodicidadLabel && (
                              <span className="rounded-full bg-earth-100 px-2.5 py-0.5 text-[11px] font-semibold text-earth-800">
                                {periodicidadLabel}
                              </span>
                            )}
                          </div>
                          <span className="text-xs font-semibold text-earth-700">
                            {formatDateTime(act.fechaInicio)}
                          </span>
                        </div>
                        <h3 className="mt-3 font-display text-2xl font-semibold text-forest-950">
                          {act.titulo}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-earth-800">
                          {act.descripcion}
                        </p>
                      </div>
                    </div>
                    <div className="space-y-3 border-t border-earth-200 px-6 py-4">
                      <div className="flex items-center justify-between text-xs font-medium text-forest-800">
                        <span className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-earth-700" />
                          {act.ubicacion}
                        </span>
                        <span className="font-semibold text-forest-900">
                          {act.precioSocio === 0 ? 'Gratuita' : formatCurrency(act.precioSocio)}
                        </span>
                      </div>
                      {soloSocios ? (
                        <Link
                          to={isAuthenticated ? '/actividades' : '/login'}
                          className="btn-secondary w-full rounded-full py-2 text-xs"
                        >
                          {isAuthenticated
                            ? 'Apuntarse en Área de Socios'
                            : 'Solo socios · Iniciar sesión'}
                        </Link>
                      ) : !canInscribirse ? (
                        <span className="block rounded-full border border-earth-300 bg-earth-50 px-4 py-2 text-center text-xs font-semibold text-earth-700">
                          Inscripción no disponible para tu rol
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setInsOk(false);
                            setInsError(null);
                            setInsForm({
                              nombre: profile?.displayName || '',
                              email: profile?.email || '',
                              telefono: profile?.telefono || '',
                            });
                            setInscripcionAct(act);
                          }}
                          className="btn-primary w-full rounded-full py-2 text-xs"
                        >
                          Apuntarse a la actividad
                        </button>
                      )}
                      <a
                        href={buildWhatsAppShareUrl(
                          `📅 ${act.titulo}\n🗓 ${formatDateTime(act.fechaInicio)}\n📍 ${act.ubicacion || 'Centro Cultural Casino España, Ayamonte'}\nMás información en https://casinoespana.web.app/#eventos`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Compartir en WhatsApp
                      </a>
                    </div>
                  </article>
                );
              })}

              {eventos.map((ev) => (
                <article
                  key={`ev-${ev.id}`}
                  className="card-hover-lift reveal-on-scroll flex flex-col justify-between rounded-2xl border border-earth-300/70 bg-white p-6 shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge status={ev.tipo} />
                      <span className="text-xs font-semibold text-earth-700">
                        {formatDateTime(ev.fechaInicio)}
                      </span>
                    </div>
                    <h3 className="mt-3 font-display text-2xl font-semibold text-forest-950">
                      {ev.titulo}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-earth-800">{ev.descripcion}</p>
                  </div>
                  <div className="mt-4 space-y-3 border-t border-earth-200 pt-3">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-forest-800">
                      <MapPin className="h-3.5 w-3.5 text-earth-700" />
                      {ev.ubicacion}
                    </p>
                    <a
                      href={buildWhatsAppShareUrl(
                        `📅 ${ev.titulo}\n🗓 ${formatDateTime(ev.fechaInicio)}\n📍 ${ev.ubicacion || 'Centro Cultural Casino España, Ayamonte'}\nMás información en https://casinoespana.web.app/#eventos`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Compartir en WhatsApp
                    </a>
                  </div>
                </article>
              ))}
            </div>
          )}

          {actividadesDiariasActivas.length > 0 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-earth-300/70 bg-white/80 px-5 py-3.5 text-sm text-forest-900">
                <span className="font-medium">
                  {eventos.length === 0 && actividades.length === 0
                    ? 'No hay eventos extraordinarios programados próximamente — nuestros salones mantienen su actividad lúdica diaria habitual:'
                    : 'Actividades lúdicas diarias permanentes en nuestros salones:'}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-forest-100 px-3 py-1 text-xs font-semibold text-forest-800">
                  <Clock className="h-3.5 w-3.5" />
                  Todos los días · {horarioGeneral}
                </span>
              </div>

              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {actividadesDiariasActivas.map((item) => (
                  <div
                    key={item.id}
                    className="card-hover-lift flex flex-col justify-between rounded-2xl border border-earth-300/70 bg-white p-5 shadow-sm"
                  >
                    <div>
                      <span className="rounded-full bg-earth-100 px-2.5 py-0.5 text-[11px] font-semibold text-earth-800">
                        Actividad diaria
                      </span>
                      <h3 className="mt-3 font-display text-2xl font-semibold text-forest-950">
                        {item.titulo}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-earth-800">{item.detalle}</p>
                    </div>
                    <p className="mt-4 flex items-center gap-1.5 border-t border-earth-200 pt-3 text-xs font-medium text-forest-800">
                      <Clock className="h-3.5 w-3.5 text-earth-700" />
                      {item.horario}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Galería Fotográfica con diseño asimétrico */}
      <section id="galeria" className="border-y border-forest-900/10 bg-white/70 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 border-b border-forest-900/15 pb-6">
            <span className="text-xs font-bold uppercase tracking-[0.22em] text-earth-700">
              Archivo Gráfico
            </span>
            <h2 className="mt-1.5 font-display text-4xl font-semibold text-forest-950 sm:text-5xl">
              Galería de CasinoEspaña
            </h2>
          </div>

          {fotos.length === 0 ? (
            <div className="rounded-2xl border border-earth-300/70 bg-[#f6f1e7] p-10 text-center">
              <ImageIcon className="mx-auto mb-3 h-8 w-8 text-forest-700" />
              <p className="font-display text-2xl font-semibold text-forest-950">
                Galería en preparación
              </p>
              <p className="mt-1 text-sm text-earth-700">
                Las fotografías publicadas desde administración aparecerán aquí automáticamente.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {fotos.map((f, idx) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSelectedFoto(f)}
                  className={`card-hover-lift reveal-on-scroll group overflow-hidden rounded-2xl border border-earth-300/70 bg-white text-left shadow-sm ${
                    idx === 0 && fotos.length > 2 ? 'sm:col-span-2 lg:col-span-2' : ''
                  }`}
                >
                  <div
                    className={`w-full overflow-hidden bg-earth-100 ${
                      idx === 0 && fotos.length > 2 ? 'aspect-[16/9]' : 'aspect-[4/3]'
                    }`}
                  >
                    <img
                      src={f.imagenUrl}
                      alt={f.titulo}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-4">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-forest-700">
                      {f.categoria}
                    </span>
                    <h3 className="mt-1 font-display text-xl font-semibold text-forest-950">
                      {f.titulo}
                    </h3>
                    {f.descripcion && (
                      <p className="mt-1 line-clamp-2 text-xs text-earth-700">{f.descripcion}</p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Preguntas frecuentes (FAQ) para nuevos socios */}
      {faqsActivas.length > 0 && (
        <section id="faq" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="mb-10 flex flex-col justify-between gap-4 border-b border-forest-900/15 pb-6 md:flex-row md:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.22em] text-earth-700">
                <HelpCircle className="h-3.5 w-3.5" />
                Información Práctica
              </span>
              <h2 className="mt-1.5 font-display text-4xl font-semibold text-forest-950 sm:text-5xl">
                Preguntas Frecuentes
              </h2>
            </div>
            <p className="max-w-sm text-xs leading-relaxed text-earth-800 sm:text-sm">
              Todo lo que necesitas saber sobre cuotas, ventajas y el uso de nuestros salones.
            </p>
          </div>

          <div className="space-y-3">
            {faqsActivas.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={item.id || item.pregunta}
                  className="overflow-hidden rounded-2xl border border-earth-300/70 bg-white shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left transition hover:bg-earth-50/70"
                  >
                    <span className="font-display text-xl font-semibold text-forest-950 sm:text-2xl">
                      {item.pregunta}
                    </span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-forest-700 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-earth-200/70 px-6 py-4 text-sm leading-relaxed text-earth-800">
                      {item.respuesta}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Invitación y Formulario para Hacerse Socio */}
      <section id="hacerse-socio" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl border border-earth-300/80 bg-white shadow-lg">
          <div className="grid lg:grid-cols-12">
            <div className="flex flex-col justify-between bg-forest-950 p-8 text-earth-50 lg:col-span-5 lg:p-10">
              <div>
                <span className="text-xs font-bold uppercase tracking-[0.22em] text-earth-300">
                  Solicitud de Ingreso
                </span>
                <h2 className="mt-2 font-display text-4xl font-semibold text-earth-50">
                  Forma parte de CasinoEspaña
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-forest-200">
                  Disfruta de acceso a todos nuestros salones, biblioteca, campeonatos sociales,
                  actividades exclusivas y participación en la vida cultural de la entidad.
                </p>
              </div>
              <div className="mt-8 flex items-center gap-3 border-t border-forest-800 pt-6">
                <img
                  src="/images/logo-casino.png"
                  alt="Escudo Casino España"
                  className="h-12 w-12 rounded-lg bg-earth-50 p-1 object-contain"
                />
                <p className="text-xs text-earth-200">
                  Secretaría revisará tu solicitud y se pondrá en contacto contigo a la mayor
                  brevedad.
                </p>
              </div>
            </div>

            <div className="p-6 sm:p-10 lg:col-span-7">
              {solicitudEnviada ? (
                <div className="py-10 text-center">
                  <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-forest-700" />
                  <h3 className="font-display text-2xl font-semibold text-forest-950">
                    ¡Solicitud recibida correctamente!
                  </h3>
                  <p className="mt-2 text-sm text-earth-800">
                    Tu solicitud ha quedado registrada para revisión por Secretaría y Junta
                    Directiva.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSolicitudEnviada(false)}
                    className="btn-secondary mt-5 rounded-full text-xs"
                  >
                    Enviar otra solicitud
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSolicitudSubmit} className="grid gap-4 sm:grid-cols-2">
                  {solicitudError && (
                    <div className="sm:col-span-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                      {solicitudError}
                    </div>
                  )}
                  <div>
                    <label className="label-field">Nombre</label>
                    <input
                      required
                      minLength={2}
                      maxLength={80}
                      value={socioForm.nombre}
                      onChange={(e) => setSocioForm({ ...socioForm, nombre: e.target.value })}
                      className="input-field"
                      placeholder="Tu nombre"
                    />
                  </div>
                  <div>
                    <label className="label-field">Apellidos</label>
                    <input
                      required
                      minLength={2}
                      maxLength={120}
                      value={socioForm.apellidos}
                      onChange={(e) => setSocioForm({ ...socioForm, apellidos: e.target.value })}
                      className="input-field"
                      placeholder="Tus apellidos"
                    />
                  </div>
                  <div>
                    <label className="label-field">DNI / NIE</label>
                    <input
                      required
                      minLength={5}
                      maxLength={20}
                      value={socioForm.dni}
                      onChange={(e) => setSocioForm({ ...socioForm, dni: e.target.value })}
                      className="input-field"
                      placeholder="12345678A"
                    />
                  </div>
                  <div>
                    <label className="label-field">Correo electrónico (opcional)</label>
                    <input
                      type="email"
                      value={socioForm.email}
                      onChange={(e) => setSocioForm({ ...socioForm, email: e.target.value })}
                      className="input-field"
                      placeholder="correo@ejemplo.es"
                    />
                  </div>
                  <div>
                    <label className="label-field">Teléfono</label>
                    <input
                      required
                      minLength={5}
                      maxLength={30}
                      value={socioForm.telefono}
                      onChange={(e) => setSocioForm({ ...socioForm, telefono: e.target.value })}
                      className="input-field"
                      placeholder="600 000 000"
                    />
                  </div>
                  <div>
                    <label className="label-field">Dirección</label>
                    <input
                      required
                      minLength={5}
                      maxLength={200}
                      value={socioForm.direccion}
                      onChange={(e) => setSocioForm({ ...socioForm, direccion: e.target.value })}
                      className="input-field"
                      placeholder="Calle, número, localidad"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label-field">Presentación / Observaciones (opcional)</label>
                    <textarea
                      rows={2}
                      maxLength={1000}
                      value={socioForm.motivo}
                      onChange={(e) => setSocioForm({ ...socioForm, motivo: e.target.value })}
                      className="input-field"
                      placeholder="Cuéntanos brevemente tu interés en formar parte de CasinoEspaña..."
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="flex items-start gap-2.5 rounded-xl border border-earth-200 bg-earth-50/70 p-3 text-xs leading-relaxed text-earth-900">
                      <input
                        type="checkbox"
                        required
                        checked={aceptaRgpd}
                        onChange={(e) => setAceptaRgpd(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-earth-400 text-forest-700 focus:ring-forest-600"
                      />
                      <span>
                        He leído y acepto el{' '}
                        <button
                          type="button"
                          onClick={() => setRgpdModalOpen(true)}
                          className="font-semibold text-forest-800 underline hover:text-forest-950"
                        >
                          Aviso Legal y la Política de Privacidad (RGPD)
                        </button>
                        , y doy mi consentimiento explícito para que el Centro Cultural Casino
                        España trate mis datos personales (nombre, DNI, teléfono, correo y
                        dirección) con la finalidad de gestionar mi solicitud de alta como socio.
                      </span>
                    </label>
                  </div>
                  <div className="sm:col-span-2 flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={sendingSolicitud || !aceptaRgpd}
                      className="btn-primary rounded-full px-6 py-3"
                    >
                      <UserPlus className="h-4 w-4" />
                      {sendingSolicitud ? 'Enviando solicitud...' : 'Enviar solicitud de alta'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Pie de página */}
      <footer id="contacto" className="bg-forest-950 text-earth-100">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-4 lg:col-span-4">
            <div className="flex items-start gap-3">
              <div className="h-12 w-12 shrink-0 rounded-xl bg-earth-50 p-1">
                <img
                  src="/images/logo-casino.png"
                  alt="Centro Cultural Casino España"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <p className="font-display text-2xl font-semibold text-earth-50">
                  Centro Cultural Casino España
                </p>
                <p className="mt-1 text-sm text-forest-300">
                  Sociedad cultural y recreativa al servicio de sus socios y de la vida cívica.
                </p>
              </div>
            </div>
            <div className="space-y-2 pt-2 text-sm text-forest-200">
              <p className="font-semibold uppercase tracking-wider text-earth-300">
                Horarios, Sede y Contacto
              </p>
              <p className="flex items-start gap-2">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-earth-300" />
                <span>{horarioGeneral}</span>
              </p>
              <p className="flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0 text-earth-300" />
                Paseo de la Ribera s/n — Ayamonte, Huelva
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                <a
                  href={MAPS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-earth-300/40 bg-forest-900 px-3.5 py-1.5 text-xs font-semibold text-earth-100 transition hover:bg-forest-800"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-earth-300" />
                  Cómo llegar (Google Maps)
                </a>
                <a
                  href={FACEBOOK_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-earth-300/40 bg-forest-900 px-3.5 py-1.5 text-xs font-semibold text-earth-100 transition hover:border-blue-400/60 hover:bg-forest-800"
                >
                  <svg
                    className="h-3.5 w-3.5 text-earth-300"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M13.5 22v-8.2h2.75l.41-3.2H13.5V8.55c0-.93.26-1.56 1.59-1.56h1.7V4.13c-.29-.04-1.3-.13-2.47-.13-2.44 0-4.12 1.49-4.12 4.23v2.37H7.44v3.2h2.76V22h3.3z" />
                  </svg>
                  Facebook
                </a>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-forest-800 bg-forest-900/60 shadow-lg">
              <iframe
                title="Ubicación Centro Cultural Casino España, Ayamonte"
                src={MAPS_EMBED_URL}
                className="h-52 w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
            <p className="mt-2 text-[11px] text-forest-300">
              Si tu navegador bloquea el mapa integrado, pulsa «Cómo llegar (Google Maps)».
            </p>
          </div>

          <div className="flex flex-col items-start justify-between gap-4 lg:col-span-3 lg:items-end">
            <div className="flex flex-col items-start gap-2.5 lg:items-end">
              <Link
                to={isAuthenticated ? '/panel' : '/login'}
                className="rounded-full border border-forest-700 px-4 py-2 text-xs font-semibold text-earth-100 transition hover:bg-forest-900"
              >
                {isAuthenticated ? 'Acceder al Panel Interno' : 'Acceso Socios y Junta'}
              </Link>
              <button
                type="button"
                onClick={() => setRgpdModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-forest-700 px-3.5 py-1.5 text-xs font-semibold text-forest-200 transition hover:bg-forest-900"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-earth-300" />
                Aviso legal y RGPD
              </button>
            </div>
            <div className="text-left text-xs text-forest-400 lg:text-right">
              <p>Atención presencial en Secretaría durante el horario de apertura.</p>
              <p className="mt-2">
                © {new Date().getFullYear()} CasinoEspaña. Todos los derechos reservados.
              </p>
            </div>
          </div>
        </div>
      </footer>

      {/* Modal Aviso Legal y Política de Privacidad (RGPD) */}
      <Modal
        open={rgpdModalOpen}
        onClose={() => setRgpdModalOpen(false)}
        title="Aviso Legal y Política de Privacidad (RGPD)"
      >
        <div className="space-y-3 text-sm leading-relaxed text-earth-900">
          <p>
            <strong>Responsable del tratamiento:</strong> Centro Cultural Casino España (Paseo de
            la Ribera s/n, Ayamonte, Huelva, España).
          </p>
          <p>
            <strong>Finalidad:</strong> Los datos personales facilitados en el formulario de
            solicitud de alta (nombre, apellidos, DNI/NIE, correo electrónico, teléfono, dirección
            y observaciones) o en inscripciones a actividades se tratan exclusivamente para
            gestionar la admisión y relación con los socios, comunicaciones sociales y cobro de
            cuotas.
          </p>
          <p>
            <strong>Base jurídica:</strong> Consentimiento explícito del interesado (art. 6.1.a
            RGPD) y ejecución de la relación asociativa (art. 6.1.b RGPD).
          </p>
          <p>
            <strong>Conservación y cesiones:</strong> Los datos se conservarán mientras se mantenga
            la condición de socio o la tramitación de la solicitud, y durante los plazos legalmente
            exigibles. No se cederán a terceros salvo obligación legal.
          </p>
          <p>
            <strong>Derechos:</strong> Puedes ejercer tus derechos de acceso, rectificación,
            supresión, oposición, limitación y portabilidad acudiendo a Secretaría en Paseo de la
            Ribera s/n (Ayamonte) durante el horario de apertura ({horarioGeneral}).
          </p>
          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setRgpdModalOpen(false)}
              className="btn-primary"
            >
              Entendido
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal de inscripción pública */}
      <Modal
        open={Boolean(inscripcionAct)}
        onClose={() => setInscripcionAct(null)}
        title={inscripcionAct ? `Inscripción: ${inscripcionAct.titulo}` : 'Inscripción'}
      >
        {insOk ? (
          <div className="py-4 text-center">
            <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-forest-700" />
            <h3 className="font-display text-2xl font-semibold text-forest-950">
              ¡Inscripción confirmada!
            </h3>
            <p className="mt-1 text-sm text-earth-800">
              Hemos registrado tu plaza para <strong>{inscripcionAct?.titulo}</strong>.
            </p>
            <button
              type="button"
              onClick={() => setInscripcionAct(null)}
              className="btn-primary mt-5"
            >
              Cerrar
            </button>
          </div>
        ) : (
          <form onSubmit={handlePublicInscripcion} className="space-y-4">
            {insError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                {insError}
              </div>
            )}
            <div>
              <label className="label-field">Nombre completo</label>
              <input
                required
                minLength={2}
                maxLength={120}
                value={insForm.nombre}
                onChange={(e) => setInsForm({ ...insForm, nombre: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Correo electrónico</label>
              <input
                type="email"
                required
                value={insForm.email}
                onChange={(e) => setInsForm({ ...insForm, email: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Teléfono</label>
              <input
                required
                minLength={5}
                maxLength={30}
                value={insForm.telefono}
                onChange={(e) => setInsForm({ ...insForm, telefono: e.target.value })}
                className="input-field"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInscripcionAct(null)}
                className="btn-secondary"
              >
                Cancelar
              </button>
              <button type="submit" disabled={insSending} className="btn-primary">
                {insSending ? 'Enviando...' : 'Confirmar plaza'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Lightbox de fotografía */}
      {selectedFoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-forest-950/85 p-4 backdrop-blur-sm"
          onClick={() => setSelectedFoto(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-4xl overflow-hidden rounded-2xl bg-earth-50 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedFoto(null)}
              className="absolute right-3 top-3 z-10 rounded-full bg-forest-950/70 p-2 text-white hover:bg-forest-950"
              aria-label="Cerrar imagen"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={selectedFoto.imagenUrl}
              alt={selectedFoto.titulo}
              className="max-h-[70vh] w-full bg-forest-950 object-contain"
            />
            <div className="p-5">
              <span className="text-xs font-bold uppercase tracking-wider text-forest-700">
                {selectedFoto.categoria} · {formatDate(selectedFoto.fechaSubida)}
              </span>
              <h3 className="mt-1 font-display text-2xl font-semibold text-forest-950">
                {selectedFoto.titulo}
              </h3>
              {selectedFoto.descripcion && (
                <p className="mt-1 text-sm text-earth-800">{selectedFoto.descripcion}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
