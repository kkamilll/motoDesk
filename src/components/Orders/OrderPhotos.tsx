import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Trash2, X, Loader2 } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useWorkshop } from '../../context/WorkshopContext';
import type { OrderPhoto } from '../../types/workshop';

/** Zmniejsza zdjęcie w przeglądarce do JPEG o zadanym dłuższym boku. */
async function resizeImage(file: File, maxSide: number, quality: number): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Przeglądarka nie obsługuje przetwarzania zdjęć.');
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', quality);
}

export const OrderPhotos: React.FC<{ orderId: string }> = ({ orderId }) => {
  const { showToast, currentUser } = useWorkshop();
  const [photos, setPhotos] = useState<OrderPhoto[]>([]);
  const [uploading, setUploading] = useState(0);
  const [preview, setPreview] = useState<OrderPhoto | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const canDelete = currentUser?.role === 'admin' || currentUser?.role === 'doradca';

  const load = useCallback(() => {
    apiRequest<OrderPhoto[]>(`/api/orders/${orderId}/photos`)
      .then(setPhotos)
      .catch(() => setPhotos([]));
  }, [orderId]);

  useEffect(load, [load]);

  const onFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const list = Array.from(files).filter(f => f.type.startsWith('image/'));
    setUploading(list.length);
    for (const file of list) {
      try {
        const [image, thumb] = await Promise.all([resizeImage(file, 1600, 0.8), resizeImage(file, 320, 0.7)]);
        const created = await apiRequest<OrderPhoto>(`/api/orders/${orderId}/photos`, {
          method: 'POST',
          body: JSON.stringify({ image, thumb })
        });
        setPhotos(prev => [...prev, created]);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Nie udało się dodać zdjęcia.', 'error');
      } finally {
        setUploading(n => n - 1);
      }
    }
    if (inputRef.current) inputRef.current.value = '';
  };

  const remove = async (p: OrderPhoto) => {
    if (!window.confirm('Usunąć to zdjęcie?')) return;
    try {
      await apiRequest(`/api/photos/${p.id}`, { method: 'DELETE' });
      setPhotos(prev => prev.filter(x => x.id !== p.id));
      setPreview(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Nie udało się usunąć zdjęcia.', 'error');
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
          <Camera className="w-4 h-4 text-brand-600" /> Zdjęcia ({photos.length})
        </h4>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading > 0}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-xs font-bold rounded-lg"
        >
          {uploading > 0 ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
          {uploading > 0 ? `Wysyłanie (${uploading})` : 'Dodaj zdjęcie'}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          multiple
          className="hidden"
          onChange={e => void onFiles(e.target.files)}
        />
      </div>

      {photos.length === 0 ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-full py-6 border-2 border-dashed border-slate-200 rounded-xl text-xs text-slate-500 hover:border-brand-300 hover:text-brand-600"
        >
          Zrób zdjęcia uszkodzeń przy przyjęciu auta
        </button>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2">
          {photos.map(p => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreview(p)}
              className="aspect-square rounded-xl overflow-hidden bg-slate-100 ring-1 ring-slate-200 hover:ring-brand-400 transition"
              title={`${p.uploadedBy}, ${new Date(p.createdAt).toLocaleString('pl-PL')}`}
            >
              <img src={p.thumb} alt="Zdjęcie z protokołu" className="w-full h-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}

      {preview && (
        <div
          className="modal-overlay fixed inset-0 z-[60] bg-slate-950/90 flex flex-col items-center justify-center p-4"
          onClick={() => setPreview(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Podgląd zdjęcia"
        >
          <div className="w-full max-w-4xl flex items-center justify-between text-white text-xs mb-2" onClick={e => e.stopPropagation()}>
            <span>
              {preview.uploadedBy} • {new Date(preview.createdAt).toLocaleString('pl-PL', { dateStyle: 'medium', timeStyle: 'short' })}
            </span>
            <div className="flex items-center gap-2">
              {canDelete && (
                <button
                  onClick={() => void remove(preview)}
                  className="p-2 rounded-full bg-white/10 hover:bg-rose-600"
                  aria-label="Usuń zdjęcie"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button onClick={() => setPreview(null)} className="p-2 rounded-full bg-white/10 hover:bg-white/20" aria-label="Zamknij">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <img
            src={preview.image ?? `/api/photos/${preview.id}`}
            alt="Zdjęcie z protokołu"
            className="max-w-full max-h-[80vh] rounded-xl object-contain"
            onClick={e => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};
