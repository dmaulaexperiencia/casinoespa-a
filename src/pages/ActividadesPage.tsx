import React, { useEffect, useState } from 'react';
import { Activity, CalendarOff, Check, Edit3, Plus, Repeat, RotateCcw, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isStaffRole } from '../lib/permissions';
import {
  createDocument,
  limit,
  orderBy,
  removeDocument,
  subscribeCollection,
  updateDocument,
  where,
} from '../services/firestoreService';
import { DIAS_SEMANA, getNextActiveOccurrence, getPeriodicidadLabel } from '../lib/recurrence';
import type { Actividad, CategoriaDinamica, Inscripcion } from '../types/domain';
import {
  EmptyState,
  formatCurrency,
  formatDate,
  formatDateTime,
  Modal,
  PageHeader,
  StatusBadge,
} from '../components/ui';

function compressImageToDataUrl(file: File, maxDimension = 1200, quality = 0.78): Promise<string> {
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
        resolve(dataUrl.length > 850_000 ? canvas.toDataURL('image/jpeg', 0.55) : dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function toDateTimeInput(val?: string): string {
  if (!val) return new Date().toISOString().slice(0, 16);
  if (val.length === 10) return `${val}T19:00`;
  return val.slice(0, 16);
}

const DEFAULT_FORM: Omit<Actividad, 'id'> = {
  titulo: '',
  descripcion: '',
  categoriaId: '',
  fechaInicio: new Date().toISOString().slice(0, 16),
  fechaFin: new Date().toISOString().slice(0, 16),
  ubicacion: 'Salón Principal',
  aforoMaximo: 40,
  precioSocio: 0,
  estado: 'publicada',
  accesoInscripcion: 'todos',
  periodicidad: 'unica',
  diaSemana: 4,
  horaInicio: '19:00',
  horaFin: '21:00',
  fechasSuspendidas: [],
  imagenUrl: '',
  responsable: '',
};

export function ActividadesPage() {
  const { profile, canWrite, canDelete, auditActor } = useAuth();
  const canViewAllInscripciones = isStaffRole(profile?.role);
  const canInscribirse = canWrite('inscripciones');
  const [actividades, setActividades] = useState<Actividad[]>([]);
  const [categorias, setCategorias] = useState<CategoriaDinamica[]>([]);
  const [inscripciones, setInscripciones] = useState<Inscripcion[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Actividad, 'id'>>(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const uid = profile?.uid;
    if (!uid) return;
    const activityConstraints = canViewAllInscripciones
      ? [orderBy('fechaInicio', 'desc'), limit(200)]
      : [where('estado', '==', 'publicada'), orderBy('fechaInicio', 'desc'), limit(120)];
    const inscriptionConstraints = canViewAllInscripciones
      ? [limit(500)]
      : [where('socioUid', '==', uid), limit(200)];

    const u1 = subscribeCollection<Actividad>(
      'actividades',
      setActividades,
      undefined,
      activityConstraints
    );
    const u2 = subscribeCollection<CategoriaDinamica>('categorias', (cats) =>
      setCategorias(cats.filter((c) => c.ambito === 'actividades' && c.activa))
    );
    const u3 = subscribeCollection<Inscripcion>(
      'inscripciones',
      setInscripciones,
      undefined,
      inscriptionConstraints
    );
    return () => {
      u1();
      u2();
      u3();
    };
  }, [profile?.uid, canViewAllInscripciones]);

  const openCreate = () => {
    setEditingId(null);
    setForm(DEFAULT_FORM);
    setModalOpen(true);
  };

  const openEdit = (act: Actividad) => {
    setEditingId(act.id);
    setForm({
      titulo: act.titulo,
      descripcion: act.descripcion,
      categoriaId: act.categoriaId || '',
      fechaInicio: toDateTimeInput(act.fechaInicio),
      fechaFin: toDateTimeInput(act.fechaFin),
      ubicacion: act.ubicacion,
      aforoMaximo: act.aforoMaximo,
      precioSocio: act.precioSocio,
      estado: act.estado,
      accesoInscripcion: act.accesoInscripcion || 'todos',
      periodicidad: act.periodicidad || 'unica',
      diaSemana: typeof act.diaSemana === 'number' ? act.diaSemana : 4,
      horaInicio: act.horaInicio || '19:00',
      horaFin: act.horaFin || '21:00',
      fechasSuspendidas: act.fechasSuspendidas || [],
      imagenUrl: act.imagenUrl || '',
      responsable: act.responsable || '',
    });
    setModalOpen(true);
  };

  const handleImageSelect = async (file: File | null) => {
    if (!file) return;
    const compressed = await compressImageToDataUrl(file);
    setForm((prev) => ({ ...prev, imagenUrl: compressed }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auditActor) return;
    setSaving(true);
    try {
      if (editingId) {
        await updateDocument('actividades', editingId, form, {
          actor: auditActor,
          modulo: 'actividades',
          detalle: `Actualizada actividad "${form.titulo}" (inscripción: ${form.accesoInscripcion})`,
        });
      } else {
        await createDocument('actividades', form, {
          actor: auditActor,
          modulo: 'actividades',
          detalle: `Creada actividad "${form.titulo}" (inscripción: ${form.accesoInscripcion})`,
        });
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleInscribirse = async (act: Actividad) => {
    if (!profile || !auditActor || !canInscribirse) return;
    const confirmadas = canViewAllInscripciones
      ? inscripciones.filter((i) => i.actividadId === act.id && i.estado === 'confirmada').length
      : 0;
    const estado =
      canViewAllInscripciones && confirmadas >= act.aforoMaximo ? 'lista_espera' : 'confirmada';

    await createDocument(
      'inscripciones',
      {
        actividadId: act.id,
        actividadTitulo: act.titulo,
        socioUid: profile.uid,
        socioId: profile.socioId ?? null,
        socioNombre: profile.displayName || profile.email,
        estado,
        pagado: act.precioSocio === 0,
        importe: act.precioSocio,
        fechaInscripcion: new Date().toISOString(),
      },
      {
        actor: auditActor,
        modulo: 'inscripciones',
        detalle: `Inscripción (${estado}) de ${profile.displayName} en "${act.titulo}"`,
      }
    );
  };

  const handleDelete = async (act: Actividad) => {
    if (!auditActor || !window.confirm(`¿Eliminar la actividad "${act.titulo}"?`)) return;
    await removeDocument('actividades', act.id, {
      actor: auditActor,
      modulo: 'actividades',
      detalle: `Eliminada actividad "${act.titulo}"`,
    });
  };

  const handleSuspenderFecha = async (act: Actividad, fechaKey: string) => {
    if (!auditActor || !canWrite('actividades')) return;
    const prev = act.fechasSuspendidas || [];
    if (prev.includes(fechaKey)) return;
    await updateDocument(
      'actividades',
      act.id,
      { fechasSuspendidas: [...prev, fechaKey].sort() },
      {
        actor: auditActor,
        modulo: 'actividades',
        detalle: `Suspendida sesión del ${fechaKey} en actividad "${act.titulo}"`,
      }
    );
  };

  const handleReactivarFecha = async (act: Actividad, fechaKey: string) => {
    if (!auditActor || !canWrite('actividades')) return;
    const next = (act.fechasSuspendidas || []).filter((f) => f !== fechaKey);
    await updateDocument(
      'actividades',
      act.id,
      { fechasSuspendidas: next },
      {
        actor: auditActor,
        modulo: 'actividades',
        detalle: `Reactivada sesión del ${fechaKey} en actividad "${act.titulo}"`,
      }
    );
  };

  return (
    <div>
      <PageHeader
        title="Actividades Culturales y Sociales"
        subtitle="Programación de talleres, tertulias, torneos y encuentros del Casino"
        actions={
          canWrite('actividades') && (
            <button type="button" onClick={openCreate} className="btn-primary">
              <Plus className="h-4 w-4" />
              Nueva actividad
            </button>
          )
        }
      />

      {actividades.length === 0 ? (
        <EmptyState
          title="Sin actividades"
          description="Aún no se han publicado actividades."
          icon={<Activity className="h-6 w-6" />}
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {actividades.map((act) => {
            const yaInscrito = inscripciones.some(
              (i) =>
                i.actividadId === act.id &&
                i.socioUid === profile?.uid &&
                i.estado !== 'cancelada'
            );
            const ocupadas = inscripciones.filter(
              (i) => i.actividadId === act.id && i.estado === 'confirmada'
            ).length;
            const acceso = act.accesoInscripcion || 'todos';
            const periodicidadLabel = getPeriodicidadLabel(act);
            const nextOcc = getNextActiveOccurrence(act);
            const suspendidas = act.fechasSuspendidas || [];

            return (
              <div key={act.id} className="card-elegant flex flex-col justify-between overflow-hidden">
                <div>
                  {act.imagenUrl && (
                    <div className="aspect-[16/9] w-full overflow-hidden bg-earth-100">
                      <img
                        src={act.imagenUrl}
                        alt={act.titulo}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                  <div className="p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={act.estado} />
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            acceso === 'socios'
                              ? 'bg-forest-900 text-earth-100'
                              : 'bg-earth-100 text-forest-900'
                          }`}
                        >
                          {acceso === 'socios' ? 'Reservada a socios' : 'Abierta a todos'}
                        </span>
                        {periodicidadLabel && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-forest-100 px-2.5 py-0.5 text-[11px] font-semibold text-forest-800">
                            <Repeat className="h-3 w-3" />
                            {periodicidadLabel}
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-semibold text-forest-800">
                        {act.precioSocio === 0 ? 'Gratuita' : formatCurrency(act.precioSocio)}
                      </span>
                    </div>
                    <h3 className="mt-3 font-display text-2xl font-semibold text-forest-950">
                      {act.titulo}
                    </h3>
                    <p className="mt-1 text-sm text-earth-800">{act.descripcion}</p>
                    <div className="mt-4 space-y-1 text-xs text-earth-700">
                      <p>
                        {periodicidadLabel ? 'Próxima sesión: ' : 'Fecha y hora: '}
                        {nextOcc ? formatDateTime(nextOcc.fechaInicio) : formatDateTime(act.fechaInicio)}
                      </p>
                      <p>Lugar: {act.ubicacion}</p>
                      <p>
                        {canViewAllInscripciones
                          ? `Plazas: ${ocupadas} / ${act.aforoMaximo}`
                          : `Aforo: ${act.aforoMaximo} plazas`}
                      </p>
                    </div>

                    {periodicidadLabel && canWrite('actividades') && (
                      <div className="mt-3 space-y-2 rounded-xl border border-earth-200 bg-earth-50 p-3 text-xs">
                        {nextOcc && (
                          <button
                            type="button"
                            onClick={() => handleSuspenderFecha(act, nextOcc.fechaKey)}
                            className="inline-flex items-center gap-1.5 font-semibold text-earth-800 hover:text-red-700"
                          >
                            <CalendarOff className="h-3.5 w-3.5" />
                            Suspender próxima ({formatDate(nextOcc.fechaKey)})
                          </button>
                        )}
                        {suspendidas.length > 0 && (
                          <div className="space-y-1 border-t border-earth-200 pt-2">
                            <p className="text-[11px] font-semibold text-earth-700">
                              Días suspendidos:
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {suspendidas.map((f) => (
                                <button
                                  key={f}
                                  type="button"
                                  onClick={() => handleReactivarFecha(act, f)}
                                  className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-800 hover:bg-red-100"
                                  title="Pulsa para reactivar este día"
                                >
                                  {formatDate(f)}
                                  <RotateCcw className="h-2.5 w-2.5" />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-earth-200 px-5 py-3">
                  {act.estado === 'publicada' ? (
                    !canInscribirse ? (
                      <span className="text-xs text-earth-600">Solo lectura</span>
                    ) : yaInscrito ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-forest-700">
                        <Check className="h-4 w-4" />
                        Inscrito
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleInscribirse(act)}
                        className="btn-primary py-1.5 text-xs"
                      >
                        Inscribirme
                      </button>
                    )
                  ) : (
                    <span className="text-xs text-earth-600">Inscripción no disponible</span>
                  )}

                  <div className="flex items-center gap-1">
                    {canWrite('actividades') && (
                      <button
                        type="button"
                        onClick={() => openEdit(act)}
                        className="rounded-lg p-1.5 text-forest-700 hover:bg-forest-100"
                        title="Editar actividad"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                    )}
                    {canDelete('actividades') && (
                      <button
                        type="button"
                        onClick={() => handleDelete(act)}
                        className="rounded-lg p-1.5 text-earth-700 hover:bg-red-50 hover:text-red-700"
                        title="Eliminar actividad"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Editar actividad' : 'Nueva actividad'}
      >
        <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label-field">Título</label>
            <input
              required
              value={form.titulo}
              onChange={(e) => setForm({ ...form, titulo: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Inscripción</label>
            <select
              value={form.accesoInscripcion}
              onChange={(e) =>
                setForm({ ...form, accesoInscripcion: e.target.value as 'todos' | 'socios' })
              }
              className="input-field"
            >
              <option value="todos">Abierta a todos</option>
              <option value="socios">Reservada a socios</option>
            </select>
          </div>
          <div>
            <label className="label-field">Estado</label>
            <select
              value={form.estado}
              onChange={(e) => setForm({ ...form, estado: e.target.value as Actividad['estado'] })}
              className="input-field"
            >
              <option value="borrador">Borrador</option>
              <option value="publicada">Publicada</option>
              <option value="cerrada">Cerrada</option>
              <option value="cancelada">Cancelada</option>
            </select>
          </div>
          <div>
            <label className="label-field">Periodicidad</label>
            <select
              value={form.periodicidad || 'unica'}
              onChange={(e) =>
                setForm({
                  ...form,
                  periodicidad: e.target.value as 'unica' | 'semanal' | 'mensual',
                })
              }
              className="input-field"
            >
              <option value="unica">Fecha única</option>
              <option value="semanal">Semanal (todas las semanas)</option>
              <option value="mensual">Mensual (todos los meses)</option>
            </select>
          </div>
          {form.periodicidad === 'semanal' ? (
            <>
              <div>
                <label className="label-field">Día de la semana</label>
                <select
                  value={typeof form.diaSemana === 'number' ? form.diaSemana : 4}
                  onChange={(e) => setForm({ ...form, diaSemana: Number(e.target.value) })}
                  className="input-field"
                >
                  {DIAS_SEMANA.map((d) => (
                    <option key={d.value} value={d.value}>
                      Todos los {d.label.toLowerCase()}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-field">Hora inicio</label>
                <input
                  type="time"
                  required
                  value={form.horaInicio || '19:00'}
                  onChange={(e) => setForm({ ...form, horaInicio: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-field">Hora fin</label>
                <input
                  type="time"
                  required
                  value={form.horaFin || '21:00'}
                  onChange={(e) => setForm({ ...form, horaFin: e.target.value })}
                  className="input-field"
                />
              </div>
            </>
          ) : form.periodicidad === 'mensual' ? (
            <>
              <div>
                <label className="label-field">Día de referencia</label>
                <input
                  type="date"
                  required
                  value={(form.fechaInicio || '').slice(0, 10)}
                  onChange={(e) => setForm({ ...form, fechaInicio: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-field">Hora inicio</label>
                <input
                  type="time"
                  required
                  value={form.horaInicio || '19:00'}
                  onChange={(e) => setForm({ ...form, horaInicio: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-field">Hora fin</label>
                <input
                  type="time"
                  required
                  value={form.horaFin || '21:00'}
                  onChange={(e) => setForm({ ...form, horaFin: e.target.value })}
                  className="input-field"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="label-field">Fecha y hora inicio</label>
                <input
                  type="datetime-local"
                  required
                  value={form.fechaInicio}
                  onChange={(e) => setForm({ ...form, fechaInicio: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-field">Fecha y hora fin</label>
                <input
                  type="datetime-local"
                  required
                  value={form.fechaFin}
                  onChange={(e) => setForm({ ...form, fechaFin: e.target.value })}
                  className="input-field"
                />
              </div>
            </>
          )}
          <div>
            <label className="label-field">Categoría</label>
            <select
              value={form.categoriaId}
              onChange={(e) => setForm({ ...form, categoriaId: e.target.value })}
              className="input-field"
            >
              <option value="">General</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-field">Ubicación</label>
            <input
              required
              value={form.ubicacion}
              onChange={(e) => setForm({ ...form, ubicacion: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Aforo máximo</label>
            <input
              type="number"
              min={1}
              required
              value={form.aforoMaximo}
              onChange={(e) => setForm({ ...form, aforoMaximo: Number(e.target.value) })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Precio socio (€)</label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={form.precioSocio}
              onChange={(e) => setForm({ ...form, precioSocio: Number(e.target.value) })}
              className="input-field"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label-field">Imagen de la actividad (opcional)</label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <label className="btn-secondary cursor-pointer py-2 text-xs">
                <Upload className="h-3.5 w-3.5" />
                Subir imagen
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageSelect(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
              </label>
              <input
                type="url"
                value={form.imagenUrl?.startsWith('data:') ? '' : form.imagenUrl || ''}
                onChange={(e) => setForm({ ...form, imagenUrl: e.target.value })}
                placeholder="O pega una URL de imagen (https://...)"
                className="input-field flex-1"
              />
              {form.imagenUrl && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, imagenUrl: '' })}
                  className="text-xs font-semibold text-red-700 hover:underline"
                >
                  Quitar
                </button>
              )}
            </div>
            {form.imagenUrl && (
              <img
                src={form.imagenUrl}
                alt="Vista previa"
                className="mt-2 h-32 w-full rounded-xl object-cover"
              />
            )}
          </div>
          <div className="sm:col-span-2">
            <label className="label-field">Descripción</label>
            <textarea
              rows={3}
              required
              value={form.descripcion}
              onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Publicar actividad'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
