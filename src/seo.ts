type PageSeo = {
  title: string;
  description: string;
  url: string;
  image?: string;
  type?: 'website' | 'article';
  structuredData?: Record<string, unknown>;
};

function setMeta(attribute: 'name' | 'property', key: string, value: string) {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attribute, key);
    document.head.appendChild(tag);
  }
  tag.content = value;
}

export function setPageSeo({ title, description, url, image, type, structuredData }: PageSeo) {
  document.title = title;
  setMeta('name', 'description', description);
  setMeta('property', 'og:title', title);
  setMeta('property', 'og:description', description);
  setMeta('property', 'og:url', url);
  setMeta('property', 'og:type', type || 'website');
  setMeta('property', 'og:image', image || 'https://pub-f4faac6ec4e94df08e2c56afbf983bf1.r2.dev/icon-512.png');
  setMeta('name', 'twitter:card', 'summary_large_image');
  setMeta('name', 'twitter:title', title);
  setMeta('name', 'twitter:description', description);
  setMeta('name', 'twitter:image', image || 'https://pub-f4faac6ec4e94df08e2c56afbf983bf1.r2.dev/icon-512.png');

  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.rel = 'canonical';
    document.head.appendChild(canonical);
  }
  canonical.href = url;

  let structuredDataTag = document.getElementById('tumbi-page-structured-data');
  if (structuredData) {
    if (!structuredDataTag) {
      structuredDataTag = document.createElement('script');
      structuredDataTag.id = 'tumbi-page-structured-data';
      structuredDataTag.setAttribute('type', 'application/ld+json');
      document.head.appendChild(structuredDataTag);
    }
    structuredDataTag.textContent = JSON.stringify(structuredData).replace(/</g, '\\u003c');
  } else {
    structuredDataTag?.remove();
  }
}
