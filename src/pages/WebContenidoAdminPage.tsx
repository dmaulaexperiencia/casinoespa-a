import React, { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { Plus, RotateCcw, Save, Trash2, Upload } from 'lucide-react';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { translateError } from '../lib/errorMessages';
import { setDocumentWithId } from '../services/firestoreService';
import { DEFAULT_WEB_CONTENIDO } from '../data/defaultWebContent';
import type {
  ActividadDiaria,
  CapituloHistoria,
  FaqItem,
  PilarIcono,
  PilarWeb,
  WebContenido,
} from '../types/domain';
import { PageHeader } from '../components/ui';

function compressImageToDataUrl(file: File, maxDimension = 1280, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('El archivo no es una imagen válida.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo procesar la imagen.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl.length > 750_000 ? canvas.toDataURL('image/jpeg', 0.55) : dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

const ICON_OPTIONS: { value: PilarIcono; label: string }[] = [
  { value: 'landmark', label: 'Institución / Salón' },
  { value: 'users', label: 'Comunidad / Socios' },
  { value: 'book', label: 'Libro / Cultura' },
  { value: 'award', label: 'Premios / Torneos' },
  { value: 'calendar', label: 'Agenda / Eventos' },
  { value: 'sparkles', label: 'Destacado' },
];

export function WebContenidoAdminPage() {
  const { canWrite, auditActor } = useAuth();
  const editable = canWrite('web_contenido');

  const [form, setForm] = useState<Omit<WebContenido, 'id'>>(DEFAULT_WEB_CONTENIDO);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!db) return;
    const refDoc = doc(db, 'web_contenido', 'principal');
    return onSnapshot(refDoc, (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Partial<WebContenido>;
        setForm({
          nuestraCasaEyebrow: data.nuestraCasaEyebrow ?? DEFAULT_WEB_CONTENIDO.nuestraCasaEyebrow,
          nuestraCasaTitulo: data.nuestraCasaTitulo ?? DEFAULT_WEB_CONTENIDO.nuestraCasaTitulo,
          pilares:
            Array.isArray(data.pilares) && data.pilares.length > 0
              ? data.pilares
              : DEFAULT_WEB_CONTENIDO.pilares,
          historiaEyebrow: data.historiaEyebrow ?? DEFAULT_WEB_CONTENIDO.historiaEyebrow,
          historiaTitulo: data.historiaTitulo ?? DEFAULT_WEB_CONTENIDO.historiaTitulo,
          historiaSubtitulo: data.historiaSubtitulo ?? DEFAULT_WEB_CONTENIDO.historiaSubtitulo,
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
    });
  }, []);

  const updatePilar = (index: number, patch: Partial<PilarWeb>) => {
    setForm((prev) => {
      const next = [...prev.pilares];
      next[index] = { ...next[index], ...patch };
      return { ...prev, pilares: next };
    });
  };

  const addPilar = () => {
    setForm((prev) => ({
      ...prev,
      pilares: [
        ...prev.pilares,
        {
          id: `pilar-${Date.now()}`,
          titulo: 'Nuevo apartado',
          descripcion: 'Describe brevemente este apartado de Casino España.',
          icono: 'sparkles',
        },
      ],
    }));
  };

  const removePilar = (index: number) => {
    if (form.pilares.length <= 1) return;
    setForm((prev) => ({
      ...prev,
      pilares: prev.pilares.filter((_, i) => i !== index),
    }));
  };

  const updateCapitulo = (index: number, patch: Partial<CapituloHistoria>) => {
    setForm((prev) => {
      const next = [...prev.capitulosHistoria];
      next[index] = { ...next[index], ...patch };
      return { ...prev, capitulosHistoria: next };
    });
  };

  const addCapitulo = () => {
    setForm((prev) => ({
      ...prev,
      capitulosHistoria: [
        ...prev.capitulosHistoria,
        {
          id: `cap-${Date.now()}`,
          pestana: 'Nueva etapa',
          epoca: 'Año / Época',
          titulo: 'Título del capítulo histórico',
          contenido: 'Escribe aquí el relato histórico o cultural de esta etapa.',
          imagenUrl: '',
          pieFoto: '',
        },
      ],
    }));
  };

  const removeCapitulo = (index: number) => {
    if (form.capitulosHistoria.length <= 1) return;
    setForm((prev) => ({
      ...prev,
      capitulosHistoria: prev.capitulosHistoria.filter((_, i) => i !== index),
    }));
  };

  const handleCapituloImage = async (index: number, file: File | null) => {
    if (!file) return;
    const dataUrl = await compressImageToDataUrl(file);
    updateCapitulo(index, { imagenUrl: dataUrl });
  };

  const updateActividadDiaria = (index: number, patch: Partial<ActividadDiaria>) => {
    setForm((prev) => {
      const list = [...(prev.actividadesDiarias || [])];
      list[index] = { ...list[index], ...patch };
      return { ...prev, actividadesDiarias: list };
    });
  };

  const addActividadDiaria = () => {
    setForm((prev) => ({
      ...prev,
      actividadesDiarias: [
        ...(prev.actividadesDiarias || []),
        {
          id: `diaria-${Date.now()}`,
          titulo: 'Nueva actividad diaria',
          detalle: 'Descripción breve de la actividad en nuestros salones.',
          horario: 'Diario · 09:30 – 22:30',
          activa: true,
        },
      ],
    }));
  };

  const removeActividadDiaria = (index: number) => {
    setForm((prev) => ({
      ...prev,
      actividadesDiarias: (prev.actividadesDiarias || []).filter((_, i) => i !== index),
    }));
  };

  const updateFaq = (index: number, patch: Partial<FaqItem>) => {
    setForm((prev) => {
      const list = [...(prev.faqs || DEFAULT_WEB_CONTENIDO.faqs || [])];
      list[index] = { ...list[index], ...patch };
      return { ...prev, faqs: list };
    });
  };

  const addFaq = () => {
    setForm((prev) => ({
      ...prev,
      faqs: [
        ...(prev.faqs || DEFAULT_WEB_CONTENIDO.faqs || []),
        {
          id: `faq-${Date.now()}`,
          pregunta: '',
          respuesta: '',
          activa: true,
        },
      ],
    }));
  };

  const removeFaq = (index: number) => {
    setForm((prev) => ({
      ...prev,
      faqs: (prev.faqs || DEFAULT_WEB_CONTENIDO.faqs || []).filter((_, i) => i !== index),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auditActor || !editable) return;
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      await setDocumentWithId(
        'web_contenido',
        'principal',
        {
          ...form,
          updatedAt: new Date().toISOString(),
        },
        {
          actor: auditActor,
          modulo: 'web_contenido',
          detalle:
            'Actualizado contenido editorial de la web pública (Nuestra Casa, Historia, Actividades y FAQs)',
        }
      );
      setSavedMsg('Cambios publicados correctamente en la web principal.');
    } catch (err) {
      setError(translateError(err, 'No se pudieron guardar los cambios.'));
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (!window.confirm('¿Restaurar los textos e imágenes por defecto? (Pulsa Guardar para aplicar)')) {
      return;
    }
    setForm(DEFAULT_WEB_CONTENIDO);
  };

  return (
    <div>
      <PageHeader
        title="Contenido de la Web Pública"
        subtitle="Edita «Nuestra Casa», «Historia», actividades diarias y Preguntas Frecuentes (FAQ)"
        actions={
          editable && (
            <button type="button" onClick={handleReset} className="btn-secondary">
              <RotateCcw className="h-4 w-4" />
              Restaurar base
            </button>
          )
        }
      />

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </div>
      )}
      {savedMsg && (
        <div className="mb-4 rounded-xl border border-forest-300 bg-forest-50 p-3 text-sm font-medium text-forest-900">
          {savedMsg}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-8">
        {/* Sección 1: Nuestra Casa */}
        <section className="card-elegant p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-earth-200 pb-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-forest-950">
                1. Apartado «Nuestra Casa»
              </h2>
              <p className="text-xs text-earth-700">
                Tarjetas informativas principales de la página de inicio
              </p>
            </div>
            {editable && (
              <button type="button" onClick={addPilar} className="btn-secondary py-1.5 text-xs">
                <Plus className="h-3.5 w-3.5" />
                Añadir tarjeta
              </button>
            )}
          </div>

          <div className="mb-6 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-field">Antetítulo</label>
              <input
                disabled={!editable}
                value={form.nuestraCasaEyebrow}
                onChange={(e) => setForm({ ...form, nuestraCasaEyebrow: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Título de sección</label>
              <input
                disabled={!editable}
                value={form.nuestraCasaTitulo}
                onChange={(e) => setForm({ ...form, nuestraCasaTitulo: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {form.pilares.map((pilar, idx) => (
              <div key={pilar.id} className="rounded-2xl border border-earth-200 bg-earth-50/70 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-forest-800">
                    Tarjeta #{idx + 1}
                  </span>
                  {editable && form.pilares.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removePilar(idx)}
                      className="rounded-lg p-1 text-earth-700 hover:bg-red-50 hover:text-red-700"
                      title="Eliminar tarjeta"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <div>
                  <label className="label-field">Icono</label>
                  <select
                    disabled={!editable}
                    value={pilar.icono}
                    onChange={(e) => updatePilar(idx, { icono: e.target.value as PilarIcono })}
                    className="input-field"
                  >
                    {ICON_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label-field">Título</label>
                  <input
                    disabled={!editable}
                    required
                    value={pilar.titulo}
                    onChange={(e) => updatePilar(idx, { titulo: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-field">Descripción</label>
                  <textarea
                    disabled={!editable}
                    required
                    rows={3}
                    value={pilar.descripcion}
                    onChange={(e) => updatePilar(idx, { descripcion: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Sección 2: Historia con pestañas e imágenes */}
        <section className="card-elegant p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-earth-200 pb-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-forest-950">
                2. Apartado Destacado «Historia» (con pestañas e imágenes)
              </h2>
              <p className="text-xs text-earth-700">
                Cada capítulo aparece como una pestaña interactiva en la web principal
              </p>
            </div>
            {editable && (
              <button type="button" onClick={addCapitulo} className="btn-secondary py-1.5 text-xs">
                <Plus className="h-3.5 w-3.5" />
                Añadir pestaña / capítulo
              </button>
            )}
          </div>

          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label-field">Antetítulo</label>
              <input
                disabled={!editable}
                value={form.historiaEyebrow}
                onChange={(e) => setForm({ ...form, historiaEyebrow: e.target.value })}
                className="input-field"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label-field">Título principal de Historia</label>
              <input
                disabled={!editable}
                value={form.historiaTitulo}
                onChange={(e) => setForm({ ...form, historiaTitulo: e.target.value })}
                className="input-field"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="label-field">Subtítulo introductorio</label>
              <input
                disabled={!editable}
                value={form.historiaSubtitulo}
                onChange={(e) => setForm({ ...form, historiaSubtitulo: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div className="space-y-5">
            {form.capitulosHistoria.map((cap, idx) => (
              <div key={cap.id} className="rounded-2xl border border-earth-200 bg-earth-50/70 p-5">
                <div className="mb-4 flex items-center justify-between">
                  <span className="rounded-full bg-forest-900 px-3 py-1 text-xs font-semibold text-earth-100">
                    Pestaña #{idx + 1}: {cap.pestana || 'Sin nombre'}
                  </span>
                  {editable && form.capitulosHistoria.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeCapitulo(idx)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-earth-700 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Eliminar pestaña
                    </button>
                  )}
                </div>

                <div className="grid gap-4 lg:grid-cols-12">
                  <div className="space-y-3 lg:col-span-7">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="label-field">Nombre de la pestaña</label>
                        <input
                          disabled={!editable}
                          required
                          value={cap.pestana}
                          onChange={(e) => updateCapitulo(idx, { pestana: e.target.value })}
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="label-field">Época / Año</label>
                        <input
                          disabled={!editable}
                          required
                          value={cap.epoca}
                          onChange={(e) => updateCapitulo(idx, { epoca: e.target.value })}
                          className="input-field"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="label-field">Título del capítulo</label>
                      <input
                        disabled={!editable}
                        required
                        value={cap.titulo}
                        onChange={(e) => updateCapitulo(idx, { titulo: e.target.value })}
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="label-field">Relato histórico</label>
                      <textarea
                        disabled={!editable}
                        required
                        rows={4}
                        value={cap.contenido}
                        onChange={(e) => updateCapitulo(idx, { contenido: e.target.value })}
                        className="input-field"
                      />
                    </div>
                  </div>

                  <div className="space-y-3 lg:col-span-5">
                    <label className="label-field">Imagen del capítulo</label>
                    {cap.imagenUrl ? (
                      <div className="overflow-hidden rounded-xl border border-earth-200 bg-white">
                        <img
                          src={cap.imagenUrl}
                          alt={cap.titulo}
                          className="h-44 w-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-earth-300 bg-white text-xs text-earth-600">
                        Sin imagen asignada
                      </div>
                    )}
                    {editable && (
                      <div className="flex flex-wrap gap-2">
                        <label className="btn-secondary cursor-pointer py-1.5 text-xs">
                          <Upload className="h-3.5 w-3.5" />
                          Subir imagen
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleCapituloImage(idx, e.target.files?.[0] ?? null)}
                            className="hidden"
                          />
                        </label>
                        {cap.imagenUrl && (
                          <button
                            type="button"
                            onClick={() => updateCapitulo(idx, { imagenUrl: '' })}
                            className="text-xs font-semibold text-red-700 hover:underline"
                          >
                            Quitar imagen
                          </button>
                        )}
                      </div>
                    )}
                    <input
                      disabled={!editable}
                      value={cap.pieFoto || ''}
                      onChange={(e) => updateCapitulo(idx, { pieFoto: e.target.value })}
                      placeholder="Pie de foto (opcional)"
                      className="input-field text-xs"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Sección 3: Actividades Lúdicas Diarias */}
        <section className="card-elegant p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-earth-200 pb-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-forest-950">
                3. Actividades Lúdicas Diarias Permanentes
              </h2>
              <p className="text-xs text-earth-700">
                Se muestran en la sección Agenda cuando no hay eventos extraordinarios y en la franja inferior permanente
              </p>
            </div>
            {editable && (
              <button
                type="button"
                onClick={addActividadDiaria}
                className="btn-secondary py-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Añadir actividad diaria
              </button>
            )}
          </div>

          <div className="mb-5 max-w-xl">
            <label className="label-field">Horario general de apertura</label>
            <input
              disabled={!editable}
              value={form.horarioGeneralDiario || ''}
              onChange={(e) => setForm({ ...form, horarioGeneralDiario: e.target.value })}
              placeholder="Lunes a viernes: 09:00 – 14:00 y 16:00 – 20:00 · Sábados: 09:00 – 14:00"
              className="input-field"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {(form.actividadesDiarias || []).map((act, idx) => (
              <div
                key={act.id}
                className="space-y-3 rounded-2xl border border-earth-200 bg-earth-50/70 p-4"
              >
                <div className="flex items-center justify-between">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-forest-900">
                    <input
                      type="checkbox"
                      disabled={!editable}
                      checked={act.activa}
                      onChange={(e) => updateActividadDiaria(idx, { activa: e.target.checked })}
                      className="h-4 w-4 rounded border-earth-300 text-forest-700"
                    />
                    Visible en la web
                  </label>
                  {editable && (
                    <button
                      type="button"
                      onClick={() => removeActividadDiaria(idx)}
                      className="rounded-lg p-1 text-earth-700 hover:bg-red-50 hover:text-red-700"
                      title="Eliminar actividad diaria"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label-field">Título</label>
                    <input
                      disabled={!editable}
                      required
                      value={act.titulo}
                      onChange={(e) => updateActividadDiaria(idx, { titulo: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-field">Horario</label>
                    <input
                      disabled={!editable}
                      required
                      value={act.horario}
                      onChange={(e) => updateActividadDiaria(idx, { horario: e.target.value })}
                      className="input-field"
                    />
                  </div>
                </div>
                <div>
                  <label className="label-field">Descripción</label>
                  <textarea
                    disabled={!editable}
                    required
                    rows={2}
                    value={act.detalle}
                    onChange={(e) => updateActividadDiaria(idx, { detalle: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Sección 4: Preguntas Frecuentes (FAQ) */}
        <section className="card-elegant p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-earth-200 pb-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-forest-950">
                4. Preguntas Frecuentes (FAQ)
              </h2>
              <p className="text-xs text-earth-700">
                Gestiona las preguntas y respuestas visibles en la sección de ayuda para nuevos socios
              </p>
            </div>
            {editable && (
              <button
                type="button"
                onClick={addFaq}
                className="btn-secondary py-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Añadir pregunta
              </button>
            )}
          </div>

          {(form.faqs || []).length === 0 ? (
            <div className="rounded-2xl border border-dashed border-earth-300 bg-earth-50/60 p-6 text-center text-sm text-earth-700">
              No hay preguntas frecuentes configuradas. Pulsa «Añadir pregunta» para crear la primera.
            </div>
          ) : (
            <div className="space-y-4">
              {(form.faqs || []).map((faq, idx) => (
                <div
                  key={faq.id}
                  className="space-y-3 rounded-2xl border border-earth-200 bg-earth-50/70 p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-bold uppercase tracking-wider text-forest-800">
                        Pregunta #{idx + 1}
                      </span>
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-forest-900">
                        <input
                          type="checkbox"
                          disabled={!editable}
                          checked={faq.activa}
                          onChange={(e) => updateFaq(idx, { activa: e.target.checked })}
                          className="h-4 w-4 rounded border-earth-300 text-forest-700"
                        />
                        Visible en la web
                      </label>
                    </div>
                    {editable && (
                      <button
                        type="button"
                        onClick={() => removeFaq(idx)}
                        className="rounded-lg p-1 text-earth-700 hover:bg-red-50 hover:text-red-700"
                        title="Eliminar pregunta"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <div>
                    <label className="label-field">Pregunta</label>
                    <input
                      disabled={!editable}
                      required
                      value={faq.pregunta}
                      onChange={(e) => updateFaq(idx, { pregunta: e.target.value })}
                      placeholder="Ej.: ¿Cómo funciona la cuota de socio?"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-field">Respuesta</label>
                    <textarea
                      disabled={!editable}
                      required
                      rows={3}
                      value={faq.respuesta}
                      onChange={(e) => updateFaq(idx, { respuesta: e.target.value })}
                      placeholder="Escribe la respuesta clara y concisa para los socios..."
                      className="input-field"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {editable && (
          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="btn-primary px-6 py-3">
              <Save className="h-4 w-4" />
              {saving ? 'Publicando cambios...' : 'Guardar y publicar en la web'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
