import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, FileText, Link2, Plus, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { translateError } from '../lib/errorMessages';
import { allowedDocumentVisibilities, canViewDocument } from '../lib/permissions';
import {
  createDocument,
  orderBy,
  removeDocument,
  subscribeCollection,
  where,
} from '../services/firestoreService';
import type { CategoriaDinamica, Documento, VisibilidadDocumento } from '../types/domain';
import { EmptyState, formatDate, Modal, PageHeader } from '../components/ui';

const MAX_INLINE_FILE_BYTES = 700 * 1024; // 700 KB para compatibilidad con plan Spark sin Blaze

const VISIBILIDAD_LABELS: Record<VisibilidadDocumento, string> = {
  socios: 'Socios (General)',
  junta: 'Junta Directiva',
  secretaria: 'Solo Secretaría',
  tesoreria: 'Solo Tesorería',
};

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });
}

export function DocumentacionPage() {
  const { profile, canWrite, canDelete, auditActor } = useAuth();
  const [docs, setDocs] = useState<Documento[]>([]);
  const [categorias, setCategorias] = useState<CategoriaDinamica[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [visibilidad, setVisibilidad] = useState<VisibilidadDocumento>('socios');
  const [origen, setOrigen] = useState<'archivo' | 'enlace'>('archivo');
  const [externalUrl, setExternalUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allowedVisibilities = useMemo(
    () => allowedDocumentVisibilities(profile?.role),
    [profile?.role]
  );

  useEffect(() => {
    if (
      allowedVisibilities.length > 0 &&
      !allowedVisibilities.includes(visibilidad)
    ) {
      setVisibilidad(allowedVisibilities[0]);
    }
  }, [allowedVisibilities, visibilidad]);

  useEffect(() => {
    if (allowedVisibilities.length === 0) {
      setDocs([]);
      return;
    }
    const u1 = subscribeCollection<Documento>('documentacion', setDocs, undefined, [
      where('visibilidad', 'in', allowedVisibilities),
      orderBy('fechaSubida', 'desc'),
    ]);
    const u2 = subscribeCollection<CategoriaDinamica>('categorias', (cats) =>
      setCategorias(cats.filter((c) => c.ambito === 'documentacion' && c.activa))
    );
    return () => {
      u1();
      u2();
    };
  }, [allowedVisibilities]);

  const visibleDocs = useMemo(
    () => docs.filter((d) => canViewDocument(profile?.role, d.visibilidad)),
    [docs, profile?.role]
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !auditActor) return;
    setError(null);
    if (!allowedVisibilities.includes(visibilidad)) {
      setError('Tu rol no tiene permiso para publicar documentos con esa visibilidad.');
      return;
    }
    setUploading(true);
    try {
      let archivoUrl = '';
      let archivoNombre = '';

      if (origen === 'archivo') {
        if (!file) {
          setError('Selecciona un archivo.');
          setUploading(false);
          return;
        }
        if (file.size > MAX_INLINE_FILE_BYTES) {
          setError(
            'El archivo supera los 700 KB permitidos en el plan gratuito. Usa la opción "Enlace externo" (Google Drive, etc.).'
          );
          setUploading(false);
          return;
        }
        archivoUrl = await readFileAsDataUrl(file);
        archivoNombre = file.name;
      } else {
        if (!externalUrl.trim()) {
          setError('Introduce la URL del documento.');
          setUploading(false);
          return;
        }
        archivoUrl = externalUrl.trim();
        archivoNombre = externalUrl.trim();
      }

      await createDocument(
        'documentacion',
        {
          titulo,
          descripcion,
          categoriaId,
          visibilidad,
          archivoUrl,
          archivoNombre,
          fechaSubida: new Date().toISOString(),
          subidoPorUid: profile.uid,
          subidoPorNombre: profile.displayName || profile.email,
        },
        {
          actor: auditActor,
          modulo: 'documentacion',
          detalle: `Publicado documento "${titulo}" (visibilidad: ${visibilidad})`,
        }
      );

      setModalOpen(false);
      setTitulo('');
      setDescripcion('');
      setExternalUrl('');
      setFile(null);
    } catch (err) {
      setError(translateError(err, 'Error al guardar el documento.'));
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (d: Documento) => {
    if (!auditActor || !canDelete('documentacion') || !window.confirm(`¿Eliminar el documento "${d.titulo}"?`)) return;
    await removeDocument('documentacion', d.id, {
      actor: auditActor,
      modulo: 'documentacion',
      detalle: `Eliminado documento "${d.titulo}"`,
    });
  };

  return (
    <div>
      <PageHeader
        title="Documentación Oficial"
        subtitle="Actas, estatutos, memorias y archivos protegidos por nivel de acceso"
        actions={
          canWrite('documentacion') && (
            <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
              <Plus className="h-4 w-4" />
              Publicar documento
            </button>
          )
        }
      />

      {visibleDocs.length === 0 ? (
        <EmptyState
          title="Sin documentos disponibles"
          description="No hay documentos visibles para tu rol en este momento."
          icon={<FileText className="h-6 w-6" />}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleDocs.map((d) => {
            const isInline = d.archivoUrl.startsWith('data:');
            return (
              <div key={d.id} className="card-elegant flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-forest-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-forest-800">
                      {d.visibilidad}
                    </span>
                    <span className="text-xs text-earth-700">{formatDate(d.fechaSubida)}</span>
                  </div>
                  <h3 className="mt-3 font-display text-xl font-semibold text-forest-950">
                    {d.titulo}
                  </h3>
                  <p className="mt-1 text-sm text-earth-800">{d.descripcion}</p>
                  <p className="mt-2 truncate text-xs text-earth-600">{d.archivoNombre}</p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-earth-200 pt-3">
                  <a
                    href={d.archivoUrl}
                    download={isInline ? d.archivoNombre : undefined}
                    target={isInline ? undefined : '_blank'}
                    rel={isInline ? undefined : 'noopener noreferrer'}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest-700 hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    {isInline ? 'Descargar archivo' : 'Abrir enlace'}
                  </a>
                  {canDelete('documentacion') && (
                    <button
                      type="button"
                      onClick={() => handleDelete(d)}
                      className="rounded-lg p-1.5 text-earth-700 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Publicar documento">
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
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-field">Visibilidad</label>
              <select
                value={visibilidad}
                onChange={(e) => setVisibilidad(e.target.value as VisibilidadDocumento)}
                className="input-field"
              >
                {allowedVisibilities.map((v) => (
                  <option key={v} value={v}>
                    {VISIBILIDAD_LABELS[v]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-field">Categoría</label>
              <select
                value={categoriaId}
                onChange={(e) => setCategoriaId(e.target.value)}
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
          </div>
          <div>
            <label className="label-field">Descripción</label>
            <textarea
              rows={2}
              required
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Origen del documento</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setOrigen('archivo')}
                className={origen === 'archivo' ? 'btn-primary py-2 text-xs' : 'btn-secondary py-2 text-xs'}
              >
                <Upload className="h-3.5 w-3.5" />
                Archivo (≤ 700 KB)
              </button>
              <button
                type="button"
                onClick={() => setOrigen('enlace')}
                className={origen === 'enlace' ? 'btn-primary py-2 text-xs' : 'btn-secondary py-2 text-xs'}
              >
                <Link2 className="h-3.5 w-3.5" />
                Enlace externo (Drive/URL)
              </button>
            </div>
          </div>

          {origen === 'archivo' ? (
            <div>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-earth-300 bg-earth-50 p-4 text-sm text-forest-800 hover:bg-earth-100">
                <Upload className="h-4 w-4" />
                <span>{file ? file.name : 'Seleccionar PDF, imagen o CSV (máx. 700 KB)...'}</span>
                <input
                  type="file"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
              </label>
            </div>
          ) : (
            <div>
              <label className="label-field">URL del documento</label>
              <input
                type="url"
                required
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="input-field"
              />
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={uploading} className="btn-primary">
              {uploading ? 'Guardando...' : 'Publicar documento'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
