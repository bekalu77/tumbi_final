import { ChangeEvent, useCallback, useEffect, useState } from 'react';
import { NewsArticle } from '../types';
import { Language, translations } from '../translations';
import { ChevronLeftIcon, NewspaperIcon, RefreshCwIcon } from './Icons';

type AdminNewsManagerProps = {
  apiUrl: string;
  language: Language;
  onBack: () => void;
};

function readMessage(payload: unknown): string | undefined {
  if (typeof payload !== 'object' || payload === null || !('message' in payload)) return undefined;
  const message = (payload as Record<string, unknown>).message;
  return typeof message === 'string' ? message : undefined;
}

async function readApiResponse(response: Response, fallbackMessage: string): Promise<unknown> {
  if (!response.headers.get('content-type')?.toLowerCase().includes('application/json')) {
    throw new Error(fallbackMessage);
  }
  try {
    return await response.json();
  } catch {
    throw new Error(fallbackMessage);
  }
}

function isNewsArticle(value: unknown): value is NewsArticle {
  if (typeof value !== 'object' || value === null) return false;
  const article = value as Record<string, unknown>;
  return typeof article.id === 'string'
    && typeof article.slug === 'string'
    && typeof article.title === 'string'
    && typeof article.summary === 'string'
    && typeof article.author === 'string'
    && typeof article.publishedAt === 'string'
    && (article.type === 'article' || article.type === 'news' || article.type === 'tender')
    && (article.image === undefined || typeof article.image === 'string');
}

export default function AdminNewsManager({ apiUrl, language, onBack }: AdminNewsManagerProps) {
  const t = translations[language];
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [invalidArticleCount, setInvalidArticleCount] = useState(0);

  const loadArticles = useCallback(async () => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${apiUrl}/api/admin/news`, {
        headers: { 'x-access-token': token || '' },
        cache: 'no-store'
      });
      const payload = await readApiResponse(response, t.newsBackendUnavailable);
      if (!response.ok) throw new Error(readMessage(payload) || `Request failed (${response.status}).`);
      if (typeof payload !== 'object' || payload === null || !('articles' in payload) || !('invalidCount' in payload)) {
        throw new Error('The server returned an invalid article list.');
      }
      const result = payload as { articles: unknown; invalidCount: unknown };
      const invalidCount = result.invalidCount;
      if (!Array.isArray(result.articles)
        || !result.articles.every(isNewsArticle)
        || typeof invalidCount !== 'number'
        || !Number.isSafeInteger(invalidCount)
        || invalidCount < 0) {
        throw new Error('The server returned an invalid article list.');
      }
      setArticles(result.articles);
      setInvalidArticleCount(invalidCount);
      setError('');
    } catch (loadError) {
      console.error('Failed to load tenders and articles:', loadError);
      setError(loadError instanceof Error ? loadError.message : t.newsAdminLoadError);
    } finally {
      setIsLoading(false);
    }
  }, [apiUrl, t.newsAdminLoadError, t.newsBackendUnavailable]);

  useEffect(() => {
    void loadArticles();
  }, [loadArticles]);

  const uploadArticle = async (file: File) => {
    setIsUploading(true);
    setError('');
    setFeedback('');
    try {
      const formData = new FormData();
      formData.set('file', file, file.name);
      const token = localStorage.getItem('token');
      const response = await fetch(`${apiUrl}/api/admin/news`, {
        method: 'POST',
        headers: { 'x-access-token': token || '' },
        body: formData
      });
      const payload = await readApiResponse(response, t.newsBackendUnavailable);
      if (!response.ok) throw new Error(readMessage(payload) || `Request failed (${response.status}).`);
      if (typeof payload !== 'object' || payload === null || !('article' in payload) || !isNewsArticle(payload.article)) {
        throw new Error('The server returned an invalid uploaded article.');
      }
      setFeedback(t.newsArticleUploaded);
      setSelectedFile(null);
      const input = document.getElementById('news-markdown-file') as HTMLInputElement | null;
      if (input) input.value = '';
      await loadArticles();
    } catch (uploadError) {
      console.error('Failed to upload Markdown article:', uploadError);
      setError(uploadError instanceof Error ? uploadError.message : t.newsArticleUploadError);
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    setSelectedFile(event.target.files?.[0] || null);
    setError('');
    setFeedback('');
  };

  return (
    <section className="mx-auto max-w-5xl pb-24">
      <div className="mb-6 flex items-center gap-3">
        <button onClick={onBack} aria-label={t.back} className="rounded-full p-2 text-gray-600 transition-colors hover:bg-gray-100 dark:text-dark-text dark:hover:bg-dark-bg">
          <ChevronLeftIcon className="h-6 w-6" />
        </button>
        <div>
          <h2 className="text-2xl font-black text-gray-900 dark:text-dark-text">{t.manageConstructionNews}</h2>
          <p className="text-sm text-gray-500 dark:text-dark-subtext">{t.newsAdminDescription}</p>
        </div>
      </div>

      <div className="mb-6 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm dark:border-dark-border dark:bg-dark-card">
        <h3 className="mb-2 font-bold text-gray-900 dark:text-dark-text">{t.uploadNewsArticle}</h3>
        <p className="mb-4 text-sm leading-6 text-gray-600 dark:text-dark-subtext">{t.newsMarkdownInstructions}</p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            id="news-markdown-file"
            type="file"
            accept=".md,text/markdown,text/plain"
            onChange={handleFileChange}
            className="block w-full text-sm text-gray-600 file:mr-4 file:rounded-lg file:border-0 file:bg-tumbi-50 file:px-4 file:py-2 file:font-bold file:text-tumbi-700 dark:text-dark-subtext dark:file:bg-tumbi-900/30 dark:file:text-tumbi-300"
          />
          <button
            type="button"
            disabled={!selectedFile || isUploading}
            onClick={() => selectedFile && void uploadArticle(selectedFile)}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-tumbi-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-tumbi-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isUploading && <RefreshCwIcon className="h-4 w-4 animate-spin" />}
            {isUploading ? t.uploadingNewsArticle : t.uploadNewsArticle}
          </button>
        </div>
        {selectedFile && <p className="mt-2 truncate text-xs text-gray-500 dark:text-dark-subtext">{selectedFile.name}</p>}
      </div>

      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-300">
          <p>{error}</p>
          <button onClick={() => void loadArticles()} className="mt-2 font-bold underline">{t.retry}</button>
        </div>
      )}
      {invalidArticleCount > 0 && (
        <p role="status" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-200">{t.newsInvalidMarkdownFiles}</p>
      )}
      {feedback && <p role="status" className="mb-4 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700 dark:border-green-900/40 dark:bg-green-950/20 dark:text-green-300">{feedback}</p>}

      <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm dark:border-dark-border dark:bg-dark-card">
        <div className="border-b border-gray-100 px-5 py-4 dark:border-dark-border">
          <h3 className="font-bold text-gray-900 dark:text-dark-text">{t.publishedNewsArticles}</h3>
        </div>
        {isLoading ? (
          <div className="flex justify-center p-8"><RefreshCwIcon className="h-6 w-6 animate-spin text-tumbi-600" /></div>
        ) : articles.length === 0 && !error ? (
          <p className="p-5 text-sm text-gray-500 dark:text-dark-subtext">{t.noNewsArticles}</p>
        ) : articles.length > 0 ? (
          <ul className="divide-y divide-gray-100 dark:divide-dark-border">
            {articles.map(article => (
              <li key={article.id} className="flex items-start gap-3 p-4">
                <NewspaperIcon className="mt-0.5 h-5 w-5 shrink-0 text-tumbi-600 dark:text-tumbi-400" />
                <div className="min-w-0">
                  <p className="font-semibold text-gray-900 dark:text-dark-text">{article.title}</p>
                  <p className="mt-1 text-xs text-gray-500 dark:text-dark-subtext">{article.publishedAt} · {article.author}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
