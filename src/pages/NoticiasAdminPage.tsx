import React, { useEffect, useState } from 'react';
import { ExternalLink, Eye, EyeOff, Newspaper, Plus, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  createDocument,
  orderBy,
  removeDocument,
  subscribeCollection,
  updateDocument,
} from '../services/firestoreService';
import type { Noticia } from '../types/domain';
import { EmptyState, formatDate, Modal, PageHeader } from '../components/ui';

const FACEBOOK_PAGE_URL =
  'https://www.facebook.com/people/Asociaci%C3%B3n-Cultural-Casino-Espa%C3%B1a/61586673836986/';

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
        resolve(dataUrl.length > 800_000 ? canvas.toDataURL('image/jpeg', 0.55) : dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function NoticiasAdminPage() {
  const { profile, canWrite, canDelete, auditActor } = useAuth();
  const [noticias, setNoticias] = useState<Noticia[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [guiaOpen, setGuiaOpen] = useState(false);

  const [titulo, setTitulo] = useState('');
  const [resumen, setResumen] = useState('');
  const [fuente, setFuente] = useState<'casino' | 'facebook'>('facebook');
  const [enlaceExterno, setEnlaceExterno] = useState(FACEBOOK_PAGE_URL);
  const [imagenUrl, setImagenUrl] = useState('');
  const [publica, setPublica] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    return subscribeCollection<Noticia>('noticias', setNoticias, undefined, [
      orderBy('fechaPublicacion', 'desc'),
    ]);
  }, []);

  const handleImageSelect = async (file: File | null) => {
    if (!file) return;
    const compressed = await compressImageToDataUrl(file);
    setImagenUrl(compressed);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !auditActor) return;
    setSaving(true);
    try {
      await createDocument(
        'noticias',
        {
          titulo,
          resumen,
          fuente,
          enlaceExterno: enlaceExterno.trim(),
          imagenUrl: imagenUrl.trim(),
          publica,
          fechaPublicacion: new Date().toISOString(),
          creadoPorUid: profile.uid,
          creadoPorNombre: profile.displayName || profile.email,
        },
        {
          actor: auditActor,
          modulo: 'noticias',
          detalle: `Publicada noticia "${titulo}" (fuente: ${fuente})`,
        }
      );
      setModalOpen(false);
      setTitulo('');
      setResumen('');
      setImagenUrl('');
      setEnlaceExterno(FACEBOOK_PAGE_URL);
    } finally {
      setSaving(false);
    }
  };

  const togglePublica = async (n: Noticia) => {
    if (!auditActor || !canWrite('noticias')) return;
    await updateDocument(
      'noticias',
      n.id,
      { publica: !n.publica },
      {
        actor: auditActor,
        modulo: 'noticias',
        detalle: `${!n.publica ? 'Publicada' : 'Ocultada'} noticia "${n.titulo}"`,
      }
    );
  };

  const handleDelete = async (n: Noticia) => {
    if (!auditActor || !window.confirm(`¿Eliminar la noticia "${n.titulo}"?`)) return;
    await removeDocument('noticias', n.id, {
      actor: auditActor,
      modulo: 'noticias',
      detalle: `Eliminada noticia "${n.titulo}"`,
    });
  };

  return (
    <div>
      <PageHeader
        title="Noticias y Facebook"
        subtitle="Publica novedades y avisos integrados en la web pública con el diseño de CasinoEspaña"
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setGuiaOpen(true)} className="btn-secondary">
              <ExternalLink className="h-4 w-4" />
              Automatizar con Facebook
            </button>
            {canWrite('noticias') && (
              <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
                <Plus className="h-4 w-4" />
                Nueva noticia
              </button>
            )}
          </div>
        }
      />

      {noticias.length === 0 ? (
        <EmptyState
          title="Sin noticias publicadas"
          description="Publica aquí comunicados o novedades de vuestra Página de Facebook para mostrarlas en la portada."
          icon={<Newspaper className="h-6 w-6" />}
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {noticias.map((n) => (
            <div key={n.id} className="card-elegant flex flex-col justify-between overflow-hidden">
              <div>
                {n.imagenUrl && (
                  <div className="aspect-[16/9] w-full overflow-hidden bg-earth-100">
                    <img src={n.imagenUrl} alt={n.titulo} className="h-full w-full object-cover" />
                  </div>
                )}
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-forest-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-forest-800">
                      {n.fuente === 'facebook' ? 'Facebook' : 'CasinoEspaña'}
                    </span>
                    <span className="text-xs text-earth-700">{formatDate(n.fechaPublicacion)}</span>
                  </div>
                  <h3 className="mt-2 font-display text-xl font-semibold text-forest-950">
                    {n.titulo}
                  </h3>
                  <p className="mt-1 line-clamp-3 text-sm text-earth-800">{n.resumen}</p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-earth-200 px-5 py-3">
                {canWrite('noticias') ? (
                  <button
                    type="button"
                    onClick={() => togglePublica(n)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest-700 hover:underline"
                  >
                    {n.publica ? (
                      <>
                        <Eye className="h-3.5 w-3.5" /> Visible en web
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3.5 w-3.5 text-earth-600" /> Oculta
                      </>
                    )}
                  </button>
                ) : (
                  <span className="text-xs text-earth-700">
                    {n.publica ? 'Pública' : 'Oculta'}
                  </span>
                )}
                {canDelete('noticias') && (
                  <button
                    type="button"
                    onClick={() => handleDelete(n)}
                    className="rounded-lg p-1.5 text-earth-700 hover:bg-red-50 hover:text-red-700"
                    title="Eliminar noticia"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Publicar noticia">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="label-field">Titular</label>
            <input
              required
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              className="input-field"
              placeholder="Ej. Música y convivencia en el Casino"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-field">Origen</label>
              <select
                value={fuente}
                onChange={(e) => setFuente(e.target.value as 'casino' | 'facebook')}
                className="input-field"
              >
                <option value="facebook">Página de Facebook</option>
                <option value="casino">Comunicado CasinoEspaña</option>
              </select>
            </div>
            <div className="flex items-end pb-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-forest-900">
                <input
                  type="checkbox"
                  checked={publica}
                  onChange={(e) => setPublica(e.target.checked)}
                  className="h-4 w-4 rounded border-earth-300 text-forest-700"
                />
                Publicar en la web principal
              </label>
            </div>
          </div>
          <div>
            <label className="label-field">Texto de la noticia / publicación</label>
            <textarea
              rows={4}
              required
              value={resumen}
              onChange={(e) => setResumen(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Enlace a la publicación en Facebook (opcional)</label>
            <input
              type="url"
              value={enlaceExterno}
              onChange={(e) => setEnlaceExterno(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Imagen (opcional)</label>
            <div className="flex flex-wrap items-center gap-2">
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
                value={imagenUrl.startsWith('data:') ? '' : imagenUrl}
                onChange={(e) => setImagenUrl(e.target.value)}
                placeholder="O pega URL de imagen (https://...)"
                className="input-field flex-1"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Publicando...' : 'Publicar noticia'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={guiaOpen}
        onClose={() => setGuiaOpen(false)}
        title="Sincronizar automáticamente con Facebook (Make / Zapier)"
      >
        <div className="space-y-3 text-sm text-earth-900">
          <p>
            Vuestra Página oficial{' '}
            <a
              href={FACEBOOK_PAGE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-forest-800 underline"
            >
              Asociación Cultural Casino España
            </a>{' '}
            ya está enlazada desde el apartado <strong>Actualidad</strong> de la web.
          </p>
          <p>
            Si además quieres que cada nueva publicación en Facebook aparezca <strong>automáticamente</strong>{' '}
            como tarjeta de noticia con vuestro diseño verde y tierra:
          </p>
          <ol className="list-inside list-decimal space-y-1.5 text-xs text-earth-800">
            <li>
              Crea una cuenta gratuita en <strong>Make.com</strong> o <strong>Zapier</strong>.
            </li>
            <li>
              Elige como disparador: <strong>Facebook Pages → Watch Posts</strong> (conectando vuestra Página).
            </li>
            <li>
              Elige como acción: <strong>Google Cloud Firestore → Create a Document</strong> en la base{' '}
              <code>ai-studio-c1892a4b-a9d1-4970-83b3-ccceb7749258</code>, colección <code>noticias</code>.
            </li>
            <li>
              Mapea los campos: <code>titulo</code>, <code>resumen</code> (el mensaje del post),{' '}
              <code>fuente: "facebook"</code>, <code>enlaceExterno</code> (URL del post),{' '}
              <code>publica: true</code> y <code>fechaPublicacion</code>.
            </li>
          </ol>
          <div className="flex justify-end pt-2">
            <button type="button" onClick={() => setGuiaOpen(false)} className="btn-primary">
              Entendido
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
