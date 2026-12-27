import { FormEvent, useCallback, useEffect, useState } from 'react';
import { SponsorAd } from '../types';
import { Language, translations } from '../translations';
import { ChevronLeftIcon, PlusIcon, TrashIcon } from './Icons';

type AdminAdsManagerProps = {
  apiUrl: string;
  language: Language;
  onBack: () => void;
  onAdsChanged: () => Promise<void>;
};

type Feedback = {
  kind: 'success' | 'warning' | 'error';
  message: string;
};

function readMessage(payload: unknown, key: 'message' | 'warning'): string | undefined {
  if (typeof payload !== 'object' || payload === null || !(key in payload)) return undefined;
  const value = (payload as Record<string, unknown>)[key];
  return typeof value === 'string' ? value : undefined;
}

function isSponsorAd(value: unknown): value is SponsorAd {
  if (typeof value !== 'object' || value === null) return false;
  const ad = value as Record<string, unknown>;
  return typeof ad.id === 'string'
    && typeof ad.title === 'string'
    && typeof ad.description === 'string'
    && typeof ad.imageUrl === 'string'
    && typeof ad.sponsorUrl === 'string'
    && typeof ad.isActive === 'boolean';
}

async function readResponse(response: Response): Promise<unknown> {
  const payload: unknown = await response.json();
  if (!response.ok) {
    throw new Error(readMessage(payload, 'message') || `Request failed (${response.status}).`);
  }
  return payload;
}

export default function AdminAdsManager({ apiUrl, language, onBack, onAdsChanged }: AdminAdsManagerProps) {
  const t = translations[language];
  const [ads, setAds] = useState<SponsorAd[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [busyAdId, setBusyAdId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingAd, setEditingAd] = useState<SponsorAd | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [sponsorUrl, setSponsorUrl] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const loadAds = useCallback(async () => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${apiUrl}/api/admin/ads`, {
        headers: { 'x-access-token': token || '' },
        cache: 'no-store'
      });
      const payload = await readResponse(response);
      if (!Array.isArray(payload) || !payload.every(isSponsorAd)) {
        throw new Error('The server returned an invalid ad list.');
      }
      setAds(payload);
      setError('');
    } catch (loadError) {
      console.error('Failed to load sponsor ads:', loadError);
      setError(loadError instanceof Error ? loadError.message : 'Failed to load sponsor ads.');
    } finally {
      setIsLoading(false);
    }
  }, [apiUrl]);

  useEffect(() => {
    void loadAds();
  }, [loadAds]);

  useEffect(() => {
    if (!imageFile) {
      setImagePreview(editingAd?.imageUrl || '');
      return;
    }
    const previewUrl = URL.createObjectURL(imageFile);
    setImagePreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [editingAd, imageFile]);

  const resetForm = () => {
    setEditingAd(null);
    setTitle('');
    setDescription('');
    setSponsorUrl('');
    setIsActive(true);
    setImageFile(null);
    setImagePreview('');
    setIsFormOpen(false);
  };

  const openNewAdForm = () => {
    resetForm();
    setIsFormOpen(true);
    setFeedback(null);
    setError('');
  };

  const openEditForm = (ad: SponsorAd) => {
    setEditingAd(ad);
    setTitle(ad.title);
    setDescription(ad.description);
    setSponsorUrl(ad.sponsorUrl);
    setIsActive(ad.isActive);
    setImageFile(null);
    setIsFormOpen(true);
    setFeedback(null);
    setError('');
  };

  const sendAdForm = async (formData: FormData, adId?: string, successMessage?: string, closeFormAfterSave = false) => {
    setIsSaving(true);
    setError('');
    setFeedback(null);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${apiUrl}/api/admin/ads${adId ? `/${encodeURIComponent(adId)}` : ''}`, {
        method: adId ? 'PUT' : 'POST',
        headers: { 'x-access-token': token || '' },
        body: formData
      });
      const payload = await readResponse(response);
      const warning = readMessage(payload, 'warning');
      setFeedback({
        kind: warning ? 'warning' : 'success',
        message: warning || successMessage || t.saveSponsorAd
      });
      if (closeFormAfterSave) resetForm();
      await Promise.all([loadAds(), onAdsChanged()]);
    } catch (saveError) {
      console.error('Failed to save sponsor ad:', saveError);
      setFeedback({
        kind: 'error',
        message: saveError instanceof Error ? saveError.message : t.saveSponsorAd
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingAd && !imageFile) {
      setFeedback({ kind: 'error', message: t.sponsorAdImageRequired });
      return;
    }
    const formData = new FormData();
    formData.set('title', title.trim());
    formData.set('description', description.trim());
    formData.set('sponsorUrl', sponsorUrl.trim());
    formData.set('isActive', String(isActive));
    if (imageFile) formData.set('image', imageFile, imageFile.name);
    await sendAdForm(
      formData,
      editingAd?.id,
      editingAd ? t.sponsorAdUpdated : t.sponsorAdCreated,
      true
    );
  };

  const handleToggle = async (ad: SponsorAd) => {
    const formData = new FormData();
    formData.set('title', ad.title);
    formData.set('description', ad.description);
    formData.set('sponsorUrl', ad.sponsorUrl);
    formData.set('isActive', String(!ad.isActive));
    setBusyAdId(ad.id);
    await sendAdForm(formData, ad.id, !ad.isActive ? t.sponsorAdTurnedOn : t.sponsorAdTurnedOff);
    setBusyAdId(null);
  };

  const handleDelete = async (ad: SponsorAd) => {
    if (!window.confirm(t.sponsorAdDeleteConfirm)) return;
    setBusyAdId(ad.id);
    setError('');
    setFeedback(null);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${apiUrl}/api/admin/ads/${encodeURIComponent(ad.id)}`, {
        method: 'DELETE',
        headers: { 'x-access-token': token || '' }
      });
      const payload = await readResponse(response);
      const warning = readMessage(payload, 'warning');
      setFeedback({
        kind: warning ? 'warning' : 'success',
        message: warning || t.sponsorAdDeleted
      });
      await Promise.all([loadAds(), onAdsChanged()]);
    } catch (deleteError) {
      console.error('Failed to delete sponsor ad:', deleteError);
      setFeedback({
        kind: 'error',
        message: deleteError instanceof Error ? deleteError.message : t.deleteSponsorAd
      });
    } finally {
      setBusyAdId(null);
    }
  };

  const inputClassName = 'w-full rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg px-4 py-3 text-sm text-gray-900 dark:text-dark-text outline-none focus:ring-2 focus:ring-tumbi-500';

  return (
    <section className="mx-auto max-w-5xl pb-24">
      <header className="mb-6 flex items-center gap-3">
        <button onClick={onBack} className="rounded-full p-2 text-gray-600 hover:bg-gray-100 dark:text-dark-text dark:hover:bg-dark-card" aria-label={t.back}>
          <ChevronLeftIcon className="h-6 w-6" />
        </button>
        <div className="flex-1">
          <h2 className="text-2xl font-black text-gray-900 dark:text-dark-text">{t.sponsorAdsTitle}</h2>
          <p className="text-sm text-gray-500 dark:text-dark-subtext">{t.manageSponsorAds}</p>
        </div>
        {!isFormOpen && (
          <button onClick={openNewAdForm} className="flex items-center gap-2 rounded-xl bg-tumbi-600 px-4 py-3 text-sm font-bold text-white hover:bg-tumbi-700">
            <PlusIcon className="h-5 w-5" />
            {t.addSponsorAd}
          </button>
        )}
      </header>

      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm font-medium text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p>}
      {feedback && (
        <p role="status" className={`mb-4 rounded-xl p-4 text-sm font-medium ${
          feedback.kind === 'error'
            ? 'bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-300'
            : feedback.kind === 'warning'
              ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300'
              : 'bg-green-50 text-green-700 dark:bg-green-950/30 dark:text-green-300'
        }`}>{feedback.message}</p>
      )}

      {isFormOpen && (
        <form onSubmit={handleSubmit} className="mb-8 grid gap-5 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm dark:border-dark-border dark:bg-dark-card md:grid-cols-2">
          <div className="space-y-4">
            <label className="block text-sm font-semibold text-gray-700 dark:text-dark-text">
              {t.sponsorAdTitle}
              <input className={`${inputClassName} mt-2`} value={title} onChange={event => setTitle(event.target.value)} maxLength={160} required />
            </label>
            <label className="block text-sm font-semibold text-gray-700 dark:text-dark-text">
              {t.sponsorAdDescription}
              <textarea className={`${inputClassName} mt-2 min-h-28 resize-y`} value={description} onChange={event => setDescription(event.target.value)} maxLength={1000} />
            </label>
            <label className="block text-sm font-semibold text-gray-700 dark:text-dark-text">
              {t.sponsorAdTargetUrl}
              <input className={`${inputClassName} mt-2`} type="url" value={sponsorUrl} onChange={event => setSponsorUrl(event.target.value)} required />
            </label>
            <label className="flex items-center gap-3 text-sm font-semibold text-gray-700 dark:text-dark-text">
              <input type="checkbox" checked={isActive} onChange={event => setIsActive(event.target.checked)} className="h-4 w-4 accent-tumbi-600" />
              {t.sponsorAdActive}
            </label>
          </div>

          <div className="space-y-3">
            <label className="block text-sm font-semibold text-gray-700 dark:text-dark-text">
              {t.sponsorAdImage}
              <span className="mt-2 block text-xs font-normal text-gray-500 dark:text-dark-subtext">{t.selectSponsorAdImage}</span>
              <input
                className="mt-2 block w-full text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-tumbi-50 file:px-4 file:py-2 file:font-semibold file:text-tumbi-700 dark:text-dark-subtext"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={event => setImageFile(event.target.files?.[0] || null)}
                required={!editingAd}
              />
            </label>
            <p className="text-xs text-gray-500 dark:text-dark-subtext">{t.sponsorAdImageHint}</p>
            {imagePreview && <img src={imagePreview} alt={title || t.sponsorAdImage} className="aspect-video w-full rounded-xl bg-gray-100 object-cover dark:bg-dark-bg" />}
            <div className="flex gap-3 pt-2">
              <button type="submit" disabled={isSaving} className="rounded-xl bg-tumbi-600 px-5 py-3 text-sm font-bold text-white hover:bg-tumbi-700 disabled:opacity-50">
                {isSaving ? t.submitting : t.saveSponsorAd}
              </button>
              <button type="button" onClick={resetForm} disabled={isSaving} className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-bold text-gray-600 hover:bg-gray-50 dark:border-dark-border dark:text-dark-text dark:hover:bg-dark-bg">
                {t.cancelSponsorAd}
              </button>
            </div>
          </div>
        </form>
      )}

      {isLoading ? (
        <p className="py-12 text-center text-sm text-gray-500 dark:text-dark-subtext">{t.loadingSponsorAds}</p>
      ) : ads.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 p-12 text-center text-gray-500 dark:border-dark-border dark:text-dark-subtext">{t.noSponsorAds}</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ads.map(ad => (
            <article key={ad.id} className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm dark:border-dark-border dark:bg-dark-card">
              <img src={ad.imageUrl} alt={ad.title} className="aspect-video w-full bg-gray-100 object-cover dark:bg-dark-bg" />
              <div className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-bold text-gray-900 dark:text-dark-text">{ad.title}</h3>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${ad.isActive ? 'bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-300' : 'bg-gray-100 text-gray-500 dark:bg-dark-bg dark:text-dark-subtext'}`}>
                    {ad.isActive ? t.sponsorAdActive : t.sponsorAdInactive}
                  </span>
                </div>
                {ad.description && <p className="line-clamp-3 text-sm text-gray-500 dark:text-dark-subtext">{ad.description}</p>}
                <a href={ad.sponsorUrl} target="_blank" rel="noopener noreferrer" className="block truncate text-sm text-tumbi-600 hover:underline dark:text-tumbi-400">{ad.sponsorUrl}</a>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button onClick={() => openEditForm(ad)} className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50 dark:border-dark-border dark:text-dark-text dark:hover:bg-dark-bg">
                    {t.editSponsorAd}
                  </button>
                  <button onClick={() => handleToggle(ad)} disabled={busyAdId === ad.id} className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-dark-border dark:text-dark-text dark:hover:bg-dark-bg">
                    {ad.isActive ? t.disableSponsorAd : t.enableSponsorAd}
                  </button>
                  <button onClick={() => handleDelete(ad)} disabled={busyAdId === ad.id} className="flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/50 dark:hover:bg-red-950/20">
                    <TrashIcon className="h-4 w-4" />
                    {t.deleteSponsorAd}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
