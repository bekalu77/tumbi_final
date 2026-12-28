const API_URL = 'https://tumbi-backend.bekalu77.workers.dev';

type ArticlePreview = {
  title: string;
  summary: string;
  slug: string;
  image?: string;
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    };
    return entities[character];
  });
}

function replaceMeta(html: string, attribute: 'name' | 'property', key: string, value: string): string {
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`<meta\\s+${attribute}="${escapedKey}"\\s+content="[^"]*"\\s*\\/?>`, 'i');
  const replacement = `<meta ${attribute}="${key}" content="${escapeHtml(value)}" />`;
  return pattern.test(html)
    ? html.replace(pattern, replacement)
    : html.replace('</head>', `  ${replacement}\n  </head>`);
}

export const config = { runtime: 'edge' };

export default async function handler(request: Request): Promise<Response> {
  const requestUrl = new URL(request.url);
  const slug = requestUrl.pathname.split('/').filter(Boolean).pop() || '';
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return new Response('Article not found.', { status: 404 });
  }

  const articleResponse = await fetch(`${API_URL}/api/news/${encodeURIComponent(slug)}`);
  if (!articleResponse.ok) {
    return new Response('Article not found.', { status: articleResponse.status === 404 ? 404 : 502 });
  }
  const article = await articleResponse.json() as ArticlePreview;
  if (typeof article.title !== 'string'
    || typeof article.summary !== 'string'
    || article.slug !== slug
    || (article.image !== undefined && typeof article.image !== 'string')) {
    return new Response('Article preview data is invalid.', { status: 502 });
  }
  let previewImage = new URL('/assets/icon-512.png', requestUrl.origin).toString();
  if (article.image) {
    try {
      const imageUrl = new URL(article.image);
      if (imageUrl.protocol !== 'https:') return new Response('Article preview image must use HTTPS.', { status: 502 });
      previewImage = imageUrl.href;
    } catch {
      return new Response('Article preview image URL is invalid.', { status: 502 });
    }
  }

  const pageResponse = await fetch(new URL('/index.html', requestUrl.origin));
  if (!pageResponse.ok) {
    return new Response('The article page could not be loaded.', { status: 502 });
  }

  const canonicalUrl = `${requestUrl.origin}/news/${encodeURIComponent(slug)}`;
  const title = `${article.title} | Tumbi`;
  const description = article.summary;
  let html = await pageResponse.text();
  html = html.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(title)}</title>`);
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`
  );
  html = replaceMeta(html, 'name', 'description', description);
  html = replaceMeta(html, 'property', 'og:type', 'article');
  html = replaceMeta(html, 'property', 'og:title', title);
  html = replaceMeta(html, 'property', 'og:description', description);
  html = replaceMeta(html, 'property', 'og:url', canonicalUrl);
  html = replaceMeta(html, 'property', 'og:image', previewImage);
  html = replaceMeta(html, 'name', 'twitter:card', 'summary_large_image');
  html = replaceMeta(html, 'name', 'twitter:title', title);
  html = replaceMeta(html, 'name', 'twitter:description', description);
  html = replaceMeta(html, 'name', 'twitter:image', previewImage);

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=60'
    }
  });
}
