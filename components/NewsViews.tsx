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

function articleTypeLabel(article: NewsArticle, language: Language): string {
  const t = translations[language];
  return article.type === 'tender' ? t.newsFilterTenders : article.type === 'news' ? t.newsFilterNews : t.newsFilterArticles;
}

function ArticleImage({ article, className = '' }: { article: NewsArticle; className?: string }) {
  const image = article.image || (article.type === 'tender' ? getTenderImage(article.title, article.summary) : undefined);
  return image ? (
    <img src={image} alt="" className={`h-full w-full object-cover ${className}`} loading="lazy" />
  ) : (
    <div className={`h-full w-full bg-gradient-to-br from-tumbi-800 via-tumbi-600 to-amber-500 ${className}`} aria-hidden="true" />
  );
}

function getTenderImage(title: string, summary: string): string {
  const text = `${title} ${summary}`.toLowerCase();
  const image = /\b(potato|agricultur|farm|irrigat|greenhouse|grain|crop|livestock)\b/.test(text)
    ? 'tender-agriculture.svg'
    : /\b(road|bridge|culvert|pavement|asphalt|drainage|water supply)\b/.test(text)
      ? 'tender-infrastructure.svg'
      : /\b(supply|equipment|machinery|vehicle|generator|solar|furniture|computer)\b/.test(text)
        ? 'tender-equipment.svg'
        : 'tender-construction.svg';
  return `/assets/news/${image}`;
}

export function NewsHomeSection({ apiUrl, language, onOpenArticle, onOpenNews }: Pick<NewsViewsProps, 'apiUrl' | 'language' | 'onOpenArticle'> & { onOpenNews: () => void }) {
  const t = translations[language];
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const loadArticles = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const response = await fetch(`${apiUrl}/api/news?page=0`, { cache: 'no-store' });
      const payload = await readApiResponse(response, t.newsBackendUnavailable);
      if (!response.ok) throw new Error(readMessage(payload) || `Request failed (${response.status}).`);
      if (typeof payload !== 'object' || payload === null || !('articles' in payload)) {
        throw new Error('The server returned an invalid news page.');
      }
      const result = payload as NewsPage;
      if (!Array.isArray(result.articles) || !result.articles.every(isNewsArticle)) {
        throw new Error('The server returned an invalid news page.');
      }
      setArticles(result.articles.slice(0, 4));
    } catch (loadError) {
      console.error('Failed to load homepage news:', loadError);
      setError(loadError instanceof Error ? loadError.message : t.newsLoadError);
    } finally {
      setIsLoading(false);
    }
  }, [apiUrl, t.newsBackendUnavailable, t.newsLoadError]);

  useEffect(() => {
    void loadArticles();
  }, [loadArticles]);

  if (!isLoading && !error && articles.length === 0) return null;

  const featuredArticle = articles[0];
  const supportingArticles = articles.slice(1, 4);

  return (
    <section className="mb-9 overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm dark:border-dark-border dark:bg-dark-card">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-gray-100 px-5 py-4 dark:border-dark-border sm:px-6">
        <div>
          <p className="mb-1 text-[10px] font-black uppercase tracking-[0.2em] text-tumbi-600 dark:text-tumbi-400">{t.newsFilterNews} · {t.newsFilterTenders}</p>
          <h2 className="text-xl font-black text-gray-900 dark:text-dark-text">{t.constructionNews}</h2>
        </div>
        <button onClick={onOpenNews} className="rounded-full px-3 py-2 text-sm font-bold text-tumbi-700 transition hover:bg-tumbi-50 dark:text-tumbi-400 dark:hover:bg-dark-bg">
          {t.loadMoreNews} →
        </button>
      </header>

      {isLoading ? (
        <div className="flex min-h-48 items-center justify-center">
          <RefreshCwIcon className="h-6 w-6 animate-spin text-tumbi-600" />
        </div>
      ) : error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 p-5 text-sm text-red-700 dark:text-red-300">
          <span>{error}</span>
          <button onClick={() => void loadArticles()} className="font-bold underline">{t.retry}</button>
        </div>
      ) : featuredArticle ? (
        <div className="grid gap-4 p-4 lg:grid-cols-5 lg:gap-5 lg:p-5">
          <button onClick={() => onOpenArticle(featuredArticle.slug)} className="group relative min-h-64 overflow-hidden rounded-2xl bg-gray-900 text-left lg:col-span-3 lg:min-h-[330px]">
            <ArticleImage article={featuredArticle} className="absolute inset-0 transition-transform duration-700 group-hover:scale-105" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-black/5" />
            <div className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-7">
              <span className="mb-3 inline-flex rounded-full bg-tumbi-500 px-3 py-1 text-[10px] font-black uppercase tracking-wider">{articleTypeLabel(featuredArticle, language)}</span>
              <h3 className="max-w-2xl text-2xl font-black leading-tight sm:text-3xl">{featuredArticle.title}</h3>
              <p className="mt-2 line-clamp-2 max-w-2xl text-sm leading-6 text-white/80">{featuredArticle.summary}</p>
              <time className="mt-4 block text-xs font-semibold text-white/70">{formatDate(featuredArticle.publishedAt, language)}</time>
            </div>
          </button>
          <div className="grid gap-3 lg:col-span-2 lg:grid-rows-3">
            {supportingArticles.map(article => (
              <button key={article.id} onClick={() => onOpenArticle(article.slug)} className="group flex min-h-24 items-center gap-3 overflow-hidden rounded-xl border border-gray-100 text-left transition hover:border-tumbi-200 hover:bg-tumbi-50/50 dark:border-dark-border dark:hover:bg-dark-bg md:min-h-0">
                <div className="h-24 w-28 flex-shrink-0 overflow-hidden bg-gray-100 dark:bg-dark-bg lg:h-full lg:w-32">
                  <ArticleImage article={article} className="transition-transform duration-500 group-hover:scale-105" />
                </div>
                <div className="min-w-0 py-2 pr-3">
                  <span className="text-[9px] font-black uppercase tracking-wider text-tumbi-600 dark:text-tumbi-400">{articleTypeLabel(article, language)}</span>
                  <h3 className="mt-1 line-clamp-2 text-sm font-bold leading-5 text-gray-900 group-hover:text-tumbi-700 dark:text-dark-text dark:group-hover:text-tumbi-400">{article.title}</h3>
                  <time className="mt-1 block text-[10px] text-gray-500 dark:text-dark-subtext">{formatDate(article.publishedAt, language)}</time>
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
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

  const renderArticleCard = (article: NewsArticle, featured = false) => (
    <button
      key={article.id}
      onClick={() => onOpenArticle(article.slug)}
      className={`group overflow-hidden rounded-2xl border border-gray-100 bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:border-tumbi-200 hover:shadow-md dark:border-dark-border dark:bg-dark-card ${featured ? 'md:col-span-2 md:row-span-2' : ''}`}
    >
      <div className={`relative overflow-hidden bg-gray-100 dark:bg-dark-bg ${featured ? 'h-72 md:h-[430px]' : 'h-44'}`}>
        <ArticleImage article={article} className="transition-transform duration-700 group-hover:scale-105" />
        <div className={`absolute inset-0 ${featured ? 'bg-gradient-to-t from-black/90 via-black/10 to-transparent' : 'bg-gradient-to-t from-black/60 via-transparent to-transparent'}`} />
        <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-tumbi-700 dark:bg-dark-card dark:text-tumbi-400">{articleTypeLabel(article, language)}</span>
        {featured && (
          <div className="absolute inset-x-0 bottom-0 p-6 text-white">
            <time className="text-xs font-semibold text-white/70">{formatDate(article.publishedAt, language)}</time>
            <h3 className="mt-2 text-3xl font-black leading-tight">{article.title}</h3>
            <p className="mt-2 line-clamp-2 text-sm leading-6 text-white/80">{article.summary}</p>
          </div>
        )}
      </div>
      {!featured && (
        <div className="p-4">
          <time className="text-[10px] font-bold uppercase tracking-wide text-tumbi-700 dark:text-tumbi-400">{formatDate(article.publishedAt, language)}</time>
          <h3 className="mt-2 line-clamp-2 text-base font-bold leading-6 text-gray-900 group-hover:text-tumbi-700 dark:text-dark-text dark:group-hover:text-tumbi-400">{article.title}</h3>
          <p className="mt-2 line-clamp-2 text-sm leading-6 text-gray-600 dark:text-dark-subtext">{article.summary}</p>
        </div>
      )}
    </button>
  );

  return (
    <section className="mx-auto max-w-6xl pb-24">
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
        <label className="flex items-center gap-2 text-sm font-semibold text-gray-600 dark:text-dark-subtext lg:hidden">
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

      <div className="mb-6 hidden flex-wrap gap-2 lg:flex" aria-label={t.newsFilterLabel}>
        {(['all', 'tender', 'news', 'article'] as const).map(type => (
          <button
            key={type}
            onClick={() => setSelectedType(type)}
            aria-pressed={selectedType === type}
            className={`rounded-full border px-4 py-2 text-sm font-bold transition ${selectedType === type ? 'border-tumbi-600 bg-tumbi-600 text-white' : 'border-gray-200 bg-white text-gray-600 hover:border-tumbi-300 hover:text-tumbi-700 dark:border-dark-border dark:bg-dark-card dark:text-dark-subtext dark:hover:text-tumbi-400'}`}
          >
            {type === 'all' ? t.newsFilterAll : type === 'tender' ? t.newsFilterTenders : type === 'news' ? t.newsFilterNews : t.newsFilterArticles}
          </button>
        ))}
      </div>

      {visibleArticles.length > 0 && (
        <>
          <div className="hidden gap-5 lg:grid lg:grid-cols-4 lg:auto-rows-fr">
            {visibleArticles.map((article, index) => renderArticleCard(article, index === 0))}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:hidden">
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
        </>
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
          {(article.image || article.type === 'tender') && (
            <div className="mb-7 h-56 overflow-hidden rounded-2xl bg-gray-100 sm:h-80 dark:bg-dark-bg">
              <ArticleImage article={article} />
            </div>
          )}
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
