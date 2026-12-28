import { useCallback, useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { NewsArticle } from '../types';
import { Language, translations } from '../translations';
import { ChevronLeftIcon, NewspaperIcon, RefreshCwIcon, ShareIcon } from './Icons';
import { Share } from '@capacitor/share';
import { setPageSeo } from '../src/seo';

type NewsViewsProps = {
  apiUrl: string;
  language: Language;
  onBack: () => void;
  onOpenArticle: (slug: string) => void;
};

type NewsArticleViewProps = {
  apiUrl: string;
  language: Language;
  slug: string;
  onBack: () => void;
};

type NewsPage = {
  articles: NewsArticle[];
  hasMore: boolean;
  invalidCount: number;
};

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

function readMessage(payload: unknown): string | undefined {
  if (typeof payload !== 'object' || payload === null || !('message' in payload)) return undefined;
  const message = (payload as Record<string, unknown>).message;
  return typeof message === 'string' ? message : undefined;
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

function formatDate(date: string, language: Language): string {
  const parsed = new Date(`${date.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat(language === 'am' ? 'am-ET' : 'en-ET', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  }).format(parsed);
}

export function NewsListView({ apiUrl, language, onBack, onOpenArticle }: NewsViewsProps) {
  const t = translations[language];
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState('');
  const [selectedType, setSelectedType] = useState<'all' | NewsArticle['type']>('all');
  const [invalidArticleCount, setInvalidArticleCount] = useState(0);
  const inFlight = useRef(false);
  const nextPage = useRef(0);
  const hasMoreRef = useRef(true);

  const loadArticles = useCallback(async (reset = false) => {
    if (inFlight.current || (!reset && !hasMoreRef.current)) return;
    inFlight.current = true;
    setIsLoading(true);
    setError('');
    const page = reset ? 0 : nextPage.current;
    try {
      const response = await fetch(`${apiUrl}/api/news?page=${page}`, { cache: 'no-store' });
      const payload = await readApiResponse(response, t.newsBackendUnavailable);
      if (!response.ok) throw new Error(readMessage(payload) || `Request failed (${response.status}).`);
      if (typeof payload !== 'object' || payload === null || !('articles' in payload) || !('hasMore' in payload)) {
        throw new Error('The server returned an invalid news page.');
      }
      const result = payload as NewsPage;
      if (!Array.isArray(result.articles)
        || !result.articles.every(isNewsArticle)
        || typeof result.hasMore !== 'boolean'
        || !Number.isSafeInteger(result.invalidCount)
        || result.invalidCount < 0) {
        throw new Error('The server returned an invalid news page.');
      }
      setArticles(current => reset ? result.articles : [...current, ...result.articles]);
      setInvalidArticleCount(result.invalidCount);
      nextPage.current = page + 1;
      hasMoreRef.current = result.hasMore;
      setHasMore(result.hasMore);
    } catch (loadError) {
      console.error('Failed to load tenders and articles:', loadError);
      if (reset) {
        setArticles([]);
        setInvalidArticleCount(0);
        hasMoreRef.current = false;
        setHasMore(false);
      }
      setError(loadError instanceof Error ? loadError.message : t.newsLoadError);
    } finally {
      inFlight.current = false;
      setIsLoading(false);
    }
  }, [apiUrl, t.newsBackendUnavailable, t.newsLoadError]);

  useEffect(() => {
    void loadArticles(true);
  }, [loadArticles]);

  useEffect(() => {
    if (!hasMore || isLoading || error) return;
    const sentinel = document.getElementById('news-list-sentinel');
    if (!sentinel) return;
    const observer = new IntersectionObserver(entries => {
      if (entries[0]?.isIntersecting) void loadArticles();
    }, { rootMargin: '300px' });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [error, hasMore, isLoading, loadArticles]);

  const visibleArticles = articles.filter(article => selectedType === 'all' || article.type === selectedType);

  return (
    <section className="mx-auto max-w-5xl pb-24">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <button onClick={onBack} aria-label={t.back} className="rounded-full p-2 text-gray-600 transition-colors hover:bg-gray-100 dark:text-dark-text dark:hover:bg-dark-bg">
            <ChevronLeftIcon className="h-6 w-6" />
          </button>
          <div>
            <h2 className="text-2xl font-black text-gray-900 dark:text-dark-text">{t.constructionNews}</h2>
            <p className="text-sm text-gray-500 dark:text-dark-subtext">{t.constructionNewsDescription}</p>
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold text-gray-600 dark:text-dark-subtext">
          <span>{t.newsFilterLabel}</span>
          <select
            value={selectedType}
            onChange={event => {
              const value = event.currentTarget.value;
              if (value === 'all' || value === 'article' || value === 'news' || value === 'tender') {
                setSelectedType(value);
              }
            }}
            className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-800 outline-none focus:border-tumbi-500 dark:border-dark-border dark:bg-dark-card dark:text-dark-text"
          >
            <option value="all">{t.newsFilterAll}</option>
            <option value="article">{t.newsFilterArticles}</option>
            <option value="news">{t.newsFilterNews}</option>
            <option value="tender">{t.newsFilterTenders}</option>
          </select>
        </label>
      </div>

      {visibleArticles.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {visibleArticles.map(article => (
            <button
              key={article.id}
              onClick={() => onOpenArticle(article.slug)}
              className="group flex min-h-48 flex-col rounded-2xl border border-gray-100 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-tumbi-200 hover:shadow-md dark:border-dark-border dark:bg-dark-card"
            >
              <div className="mb-3 flex items-center gap-2 text-tumbi-600 dark:text-tumbi-400">
                <NewspaperIcon className="h-5 w-5" />
                <time className="text-xs font-bold uppercase tracking-wide">{formatDate(article.publishedAt, language)}</time>
                <span className="ml-auto rounded-full bg-tumbi-50 px-2 py-1 text-[10px] font-bold uppercase text-tumbi-700 dark:bg-tumbi-900/30 dark:text-tumbi-400">
                  {article.type === 'tender' ? t.newsFilterTenders : article.type === 'news' ? t.newsFilterNews : t.newsFilterArticles}
                </span>
              </div>
              <h3 className="mb-2 text-lg font-bold text-gray-900 group-hover:text-tumbi-700 dark:text-dark-text dark:group-hover:text-tumbi-400">{article.title}</h3>
              <p className="mb-4 flex-1 text-sm leading-6 text-gray-600 dark:text-dark-subtext">{article.summary}</p>
              <span className="text-xs font-semibold text-gray-500 dark:text-dark-subtext">{article.author}</span>
            </button>
          ))}
        </div>
      )}

      {invalidArticleCount > 0 && (
        <p role="status" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-200">{t.newsInvalidMarkdownFiles}</p>
      )}
      {error && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-300">
          <p>{error}</p>
          <button onClick={() => void loadArticles(articles.length === 0)} className="mt-3 font-bold underline">{t.retry}</button>
        </div>
      )}
      {!isLoading && !error && articles.length === 0 && (
        <div className="rounded-2xl border border-dashed border-gray-200 bg-white p-10 text-center dark:border-dark-border dark:bg-dark-card">
          <NewspaperIcon className="mx-auto mb-3 h-8 w-8 text-gray-400" />
          <p className="font-semibold text-gray-700 dark:text-dark-text">{t.noNewsArticles}</p>
        </div>
      )}
      {!isLoading && !error && articles.length > 0 && visibleArticles.length === 0 && (
        <div className="rounded-2xl border border-dashed border-gray-200 bg-white p-10 text-center dark:border-dark-border dark:bg-dark-card">
          <p className="font-semibold text-gray-700 dark:text-dark-text">{t.newsFilterEmpty}</p>
        </div>
      )}
      <div id="news-list-sentinel" className="flex min-h-16 items-center justify-center" aria-live="polite">
        {isLoading && <RefreshCwIcon className="h-6 w-6 animate-spin text-tumbi-600" />}
        {!isLoading && hasMore && !error && articles.length > 0 && (
          <button onClick={() => void loadArticles()} className="text-sm font-bold text-tumbi-700 hover:underline dark:text-tumbi-400">{t.loadMoreNews}</button>
        )}
      </div>
    </section>
  );
}

export function NewsArticleView({ apiUrl, language, slug, onBack }: NewsArticleViewProps) {
  const t = translations[language];
  const [article, setArticle] = useState<NewsArticle | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadArticle = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const response = await fetch(`${apiUrl}/api/news/${encodeURIComponent(slug)}`, { cache: 'no-store' });
      const payload = await readApiResponse(response, t.newsBackendUnavailable);
      if (!response.ok) throw new Error(readMessage(payload) || `Request failed (${response.status}).`);
      if (!isNewsArticle(payload) || typeof payload.content !== 'string') {
        throw new Error('The server returned an invalid article.');
      }
      setArticle(payload);
    } catch (loadError) {
      console.error('Failed to load article:', loadError);
      setError(loadError instanceof Error ? loadError.message : t.newsArticleLoadError);
    } finally {
      setIsLoading(false);
    }
  }, [apiUrl, slug, t.newsArticleLoadError, t.newsBackendUnavailable]);

  useEffect(() => {
    void loadArticle();
  }, [loadArticle, slug]);

  useEffect(() => {
    if (!article) return;
    const url = `${window.location.origin}/news/${encodeURIComponent(article.slug)}`;
    setPageSeo({
      title: `${article.title} | Tumbi`,
      description: article.summary,
      url,
      image: article.image,
      type: 'article',
      structuredData: {
        '@context': 'https://schema.org',
        '@type': 'NewsArticle',
        headline: article.title,
        description: article.summary,
        image: article.image ? [article.image] : undefined,
        datePublished: article.publishedAt,
        author: { '@type': 'Person', name: article.author },
        mainEntityOfPage: url
      }
    });
  }, [article]);

  const handleShare = async () => {
    if (!article) return;
    const url = `${window.location.origin}/news/${encodeURIComponent(article.slug)}`;
    try {
      await Share.share({
        title: article.title,
        text: article.summary,
        url,
        dialogTitle: t.shareArticle
      });
    } catch (error) {
      console.error('Article sharing failed:', error);
    }
  };

  return (
    <article className="mx-auto max-w-4xl pb-24">
      <button onClick={onBack} className="mb-5 inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold text-gray-600 transition hover:bg-gray-100 dark:text-dark-text dark:hover:bg-dark-bg">
        <ChevronLeftIcon className="h-5 w-5" />
        {t.backToNews}
      </button>
      {isLoading && <div className="flex justify-center py-20"><RefreshCwIcon className="h-8 w-8 animate-spin text-tumbi-600" /></div>}
      {error && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-300">
          <p>{error}</p>
          <button onClick={() => void loadArticle()} className="mt-3 font-bold underline">{t.retry}</button>
        </div>
      )}
      {!isLoading && article && (
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-8 dark:border-dark-border dark:bg-dark-card">
          <header className="mb-8 border-b border-gray-100 pb-6 dark:border-dark-border">
            <div className="flex items-start justify-between gap-4">
              <div>
                <time className="text-sm font-bold text-tumbi-700 dark:text-tumbi-400">{formatDate(article.publishedAt, language)}</time>
                <h1 className="mt-3 text-3xl font-black leading-tight text-gray-900 dark:text-dark-text sm:text-4xl">{article.title}</h1>
              </div>
              <button
                type="button"
                onClick={() => void handleShare()}
                aria-label={t.shareArticle}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-gray-200 px-4 py-2 text-sm font-bold text-gray-700 transition hover:bg-gray-50 dark:border-dark-border dark:text-dark-text dark:hover:bg-dark-bg"
              >
                <ShareIcon className="h-5 w-5" />
                <span>{t.shareArticle}</span>
              </button>
            </div>
            <p className="mt-4 text-lg leading-7 text-gray-600 dark:text-dark-subtext">{article.summary}</p>
            <p className="mt-4 text-sm font-semibold text-gray-500 dark:text-dark-subtext">{article.author}</p>
          </header>
          <div className="max-w-none break-words text-gray-800 dark:text-dark-text [&_a]:font-semibold [&_a]:text-tumbi-700 [&_a]:underline dark:[&_a]:text-tumbi-400 [&_blockquote]:my-5 [&_blockquote]:border-l-4 [&_blockquote]:border-tumbi-500 [&_blockquote]:pl-4 [&_blockquote]:italic [&_h1]:mb-4 [&_h1]:mt-8 [&_h1]:text-3xl [&_h1]:font-black [&_h2]:mb-3 [&_h2]:mt-8 [&_h2]:text-2xl [&_h2]:font-bold [&_h3]:mb-2 [&_h3]:mt-6 [&_h3]:text-xl [&_h3]:font-bold [&_hr]:my-8 [&_li]:my-1 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-4 [&_p]:leading-7 [&_pre]:my-5 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-gray-100 [&_pre]:p-4 dark:[&_pre]:bg-dark-bg [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-6">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                table: ({ children }) => <div className="my-5 overflow-x-auto"><table className="min-w-full border-collapse text-sm">{children}</table></div>,
                th: ({ children }) => <th className="border border-gray-200 bg-gray-50 px-3 py-2 text-left font-bold dark:border-dark-border dark:bg-dark-bg">{children}</th>,
                td: ({ children }) => <td className="border border-gray-200 px-3 py-2 dark:border-dark-border">{children}</td>,
                a: ({ children, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer">{children}</a>
              }}
            >
              {article.content}
            </ReactMarkdown>
          </div>
        </div>
      )}
    </article>
  );
}
