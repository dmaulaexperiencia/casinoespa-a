import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Image as ImageIcon, Link2, Plus, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { translateError } from '../lib/errorMessages';
import {
  createDocument,
  orderBy,
  removeDocument,
  subscribeCollection,
  updateDocument,
} from '../services/firestoreService';
import type { FotoGaleria } from '../types/domain';
import { EmptyState, formatDate, Modal, PageHeader } from '../components/ui';

export const MAX_GALERIA_FOTOS = 50;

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
        if (dataUrl.length > 900_000) {
          resolve(canvas.toDataURL('image/jpeg', 0.6));
        } else {
          resolve(dataUrl);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function GaleriaAdminPage() {
  const { profile, canWrite, canDelete, auditActor } = useAuth();
  const [fotos, setFotos] = useState<FotoGaleria[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [categoria, setCategoria] = useState('Vida Social');
  const [publica, setPublica] = useState(true);
  const [origen, setOrigen] = useState<'archivo' | 'enlace'>('archivo');
  const [imageUrl, setImageUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return subscribeCollection<FotoGaleria>('galeria', setFotos, undefined, [
      orderBy('fechaSubida', 'desc'),
    ]);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !auditActor) return;
    if (fotos.length >= MAX_GALERIA_FOTOS) {
      setError(
        `Has alcanzado el límite de ${MAX_GALERIA_FOTOS} fotografías en la galería. Elimina alguna antes de subir una nueva.`
      );
      return;
    }
    setError(null);
    setSaving(true);
    try {
      let finalUrl = '';
      if (origen === 'archivo') {
        if (!file) {
          setError('Selecciona una imagen.');
          setSaving(false);
          return;
        }
        finalUrl = await compressImageToDataUrl(file);
      } else {
        if (!imageUrl.trim()) {
          setError('Introduce la URL de la imagen.');
          setSaving(false);
          return;
        }
        finalUrl = imageUrl.trim();
      }

      await createDocument(
        'galeria',
        {
          titulo,
          descripcion,
          categoria,
          imagenUrl: finalUrl,
          publica,
          fechaSubida: new Date().toISOString(),
          subidoPorUid: profile.uid,
          subidoPorNombre: profile.displayName || profile.email,
        },
        {
          actor: auditActor,
          modulo: 'galeria',
          detalle: `Subida foto "${titulo}" a la galería (${publica ? 'pública' : 'oculta'})`,
        }
      );

      setModalOpen(false);
      setTitulo('');
      setDescripcion('');
      setImageUrl('');
      setFile(null);
    } catch (err) {
      setError(translateError(err, 'No se pudo guardar la fotografía.'));
    } finally {
      setSaving(false);
    }
  };

  const togglePublica = async (foto: FotoGaleria) => {
    if (!auditActor || !canWrite('galeria')) return;
    await updateDocument(
      'galeria',
      foto.id,
      { publica: !foto.publica },
      {
        actor: auditActor,
        modulo: 'galeria',
        detalle: `${!foto.publica ? 'Publicada' : 'Ocultada'} foto "${foto.titulo}"`,
      }
    );
  };

  const handleDelete = async (foto: FotoGaleria) => {
    if (!auditActor || !window.confirm(`¿Eliminar la foto "${foto.titulo}"?`)) return;
    await removeDocument('galeria', foto.id, {
      actor: auditActor,
      modulo: 'galeria',
      detalle: `Eliminada foto "${foto.titulo}" de la galería`,
    });
  };

  const limiteAlcanzado = fotos.length >= MAX_GALERIA_FOTOS;

  return (
    <div>
      <PageHeader
        title="Galería Fotográfica"
        subtitle={`Administra las fotografías mostradas en la web pública (${fotos.length} / ${MAX_GALERIA_FOTOS} imágenes)`}
        actions={
          canWrite('galeria') && (
            <button
              type="button"
              disabled={limiteAlcanzado}
              onClick={() => {
                setError(null);
                setModalOpen(true);
              }}
              className="btn-primary"
              title={
                limiteAlcanzado
                  ? `Límite de ${MAX_GALERIA_FOTOS} fotografías alcanzado`
                  : 'Subir fotografía'
              }
            >
              <Plus className="h-4 w-4" />
              Subir fotografía
            </button>
          )
        }
      />

      {limiteAlcanzado && (
        <div className="mb-5 rounded-xl border border-earth-300 bg-earth-100 px-4 py-3 text-sm text-forest-950">
          Has alcanzado el máximo recomendado de <strong>{MAX_GALERIA_FOTOS} fotografías</strong>{' '}
          para mantener el consumo dentro del plan gratuito. Elimina alguna imagen antigua si
          deseas subir una nueva.
        </div>
      )}

      {fotos.length === 0 ? (
        <EmptyState
          title="Galería vacía"
          description="Sube fotografías desde aquí para mostrarlas en la web pública de CasinoEspaña."
          icon={<ImageIcon className="h-6 w-6" />}
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {fotos.map((f) => (
            <div key={f.id} className="card-elegant overflow-hidden">
              <div className="aspect-[16/10] w-full overflow-hidden bg-earth-100">
                <img
                  src={f.imagenUrl}
                  alt={f.titulo}
                  className="h-full w-full object-cover transition duration-300 hover:scale-105"
                />
              </div>
              <div className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-forest-100 px-2.5 py-0.5 text-[11px] font-semibold text-forest-800">
                    {f.categoria}
                  </span>
                  <span className="text-xs text-earth-700">{formatDate(f.fechaSubida)}</span>
                </div>
                <h3 className="mt-2 font-display text-xl font-semibold text-forest-950">
                  {f.titulo}
                </h3>
                {f.descripcion && (
                  <p className="mt-1 line-clamp-2 text-xs text-earth-800">{f.descripcion}</p>
                )}

                {(canWrite('galeria') || canDelete('galeria')) && (
                  <div className="mt-4 flex items-center justify-between border-t border-earth-200 pt-3">
                    {canWrite('galeria') && (
                      <button
                        type="button"
                        onClick={() => togglePublica(f)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest-700 hover:underline"
                      >
                        {f.publica ? (
                          <>
                            <Eye className="h-3.5 w-3.5" /> Visible en web
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3.5 w-3.5 text-earth-600" /> Oculta
                          </>
                        )}
                      </button>
                    )}
                    {canDelete('galeria') && (
                      <button
                        type="button"
                        onClick={() => handleDelete(f)}
                        className="rounded-lg p-1.5 text-earth-700 hover:bg-red-50 hover:text-red-700"
                        title="Eliminar fotografía"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Subir fotografía a la galería">
        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {error}
          </div>
        )}
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="label-field">Título</label>
            <input
              required
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              className="input-field"
              placeholder="Ej. Concierto de Primavera en el Salón Noble"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-field">Categoría</label>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                className="input-field"
              >
                <option value="Vida Social">Vida Social</option>
                <option value="Cultura y Conferencias">Cultura y Conferencias</option>
                <option value="Instalaciones">Instalaciones</option>
                <option value="Historia">Historia</option>
                <option value="Celebraciones">Celebraciones</option>
              </select>
            </div>
            <div className="flex items-end pb-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-forest-900">
                <input
                  type="checkbox"
                  checked={publica}
                  onChange={(e) => setPublica(e.target.checked)}
                  className="h-4 w-4 rounded border-earth-300 text-forest-700 focus:ring-forest-600"
                />
                Publicar en la web principal
              </label>
            </div>
          </div>
          <div>
            <label className="label-field">Descripción (opcional)</label>
            <textarea
              rows={2}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Origen de la imagen</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setOrigen('archivo')}
                className={origen === 'archivo' ? 'btn-primary py-2 text-xs' : 'btn-secondary py-2 text-xs'}
              >
                <Upload className="h-3.5 w-3.5" />
                Subir archivo
              </button>
              <button
                type="button"
                onClick={() => setOrigen('enlace')}
                className={origen === 'enlace' ? 'btn-primary py-2 text-xs' : 'btn-secondary py-2 text-xs'}
              >
                <Link2 className="h-3.5 w-3.5" />
                Enlace URL
              </button>
            </div>
          </div>

          {origen === 'archivo' ? (
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-earth-300 bg-earth-50 p-5 text-sm text-forest-800 hover:bg-earth-100">
              <Upload className="h-4 w-4" />
              <span>{file ? file.name : 'Seleccionar fotografía (JPG, PNG, WebP)...'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="hidden"
              />
            </label>
          ) : (
            <div>
              <label className="label-field">URL de la imagen</label>
              <input
                type="url"
                required
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
                className="input-field"
              />
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Procesando...' : 'Guardar fotografía'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
