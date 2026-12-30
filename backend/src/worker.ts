import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { neon } from '@neondatabase/serverless';
import bcrypt from 'bcryptjs';
import { sign, verify } from 'hono/jwt';
import { buildPushPayload, type PushSubscription as WebPushSubscription, type VapidKeys } from '@block65/webcrypto-web-push';
import { ingestTelegramTenderPosts } from './telegramTenderIngestion.js';

type Bindings = {
    DATABASE_URL: string;
    JWT_SECRET: string;
    R2_BUCKET: R2Bucket;
    ARTICLES_BUCKET: R2Bucket;
    R2_PUBLIC_URL: string;
    ADMIN_PHONE: string;
    TELEGRAM_BOT_TOKEN: string;
    GEMINI_API_KEY?: string;
    VAPID_PUBLIC_KEY: string;
    VAPID_PRIVATE_KEY: string;
    VAPID_SUBJECT: string;
}

type Variables = {
    user: any;
}

const SITE_ORIGIN = 'https://www.tumbi.com.et';

function generateShareUrl(listing: any): string {
    const mainCat = (String(listing.main_category || listing.mainCategory || '').trim() || 'other').toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const subCat = (String(listing.sub_category || listing.subCategory || '').trim() || 'misc').toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const slug = listing.share_slug || listing.shareSlug || listing.id;
    return `${SITE_ORIGIN}/${encodeURIComponent(mainCat)}/${encodeURIComponent(subCat)}/${encodeURIComponent(slug)}`;
}

function hasListingCategories(mainCategory: unknown, subCategory: unknown): boolean {
    return typeof mainCategory === 'string'
        && mainCategory.trim().length > 0
        && mainCategory.trim().toLowerCase() !== 'all'
        && typeof subCategory === 'string'
        && subCategory.trim().length > 0
        && subCategory.trim().toLowerCase() !== 'all';
}

type SponsorAdFields = {
    title: string;
    description: string;
    sponsorUrl: string;
    isActive: boolean;
};

function parseSponsorAdFields(formData: FormData): { ok: true; fields: SponsorAdFields } | { ok: false; message: string } {
    const title = String(formData.get('title') || '').trim();
    const description = String(formData.get('description') || '').trim();
    const sponsorUrl = String(formData.get('sponsorUrl') || '').trim();
    const activeValue = formData.get('isActive');

    if (!title || title.length > 160) return { ok: false, message: 'Ad title is required and must be 160 characters or fewer.' };
    if (description.length > 1000) return { ok: false, message: 'Ad description must be 1000 characters or fewer.' };
    try {
        const destination = new URL(sponsorUrl);
        if (destination.protocol !== 'https:' && destination.protocol !== 'http:') {
            return { ok: false, message: 'Destination URL must use HTTP or HTTPS.' };
        }
    } catch {
        return { ok: false, message: 'Enter a valid destination URL.' };
    }
    if (activeValue !== 'true' && activeValue !== 'false') return { ok: false, message: 'Ad status is required.' };

    return { ok: true, fields: { title, description, sponsorUrl, isActive: activeValue === 'true' } };
}

function serializeSponsorAd(row: any, includeImageKey = false) {
    return {
        id: String(row.id),
        title: row.title,
        description: row.description,
        imageUrl: row.image_url,
        sponsorUrl: row.sponsor_url,
        isActive: row.is_active,
        ...(includeImageKey && row.image_key ? { imageKey: row.image_key } : {})
    };
}

type ParsedNewsArticle = {
    title: string;
    summary: string;
    author: string;
    publishedAt: string;
    content: string;
    type: 'article' | 'news' | 'tender';
    image?: string;
};

const NEWS_PAGE_SIZE = 12;
const MAX_NEWS_ARTICLE_SIZE = 1024 * 1024;

function parseNewsScalar(value: string): string {
    const trimmed = value.trim();
    if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
        try {
            return JSON.parse(trimmed) as string;
        } catch {
            return trimmed.slice(1, -1);
        }
    }
    if (trimmed.startsWith("'") && trimmed.endsWith("'")) {
        return trimmed.slice(1, -1).replace(/''/g, "'");
    }
    return trimmed;
}

function findFirstMarkdownImage(content: string): string | undefined {
    const match = content.match(/!\[[^\]]*\]\(\s*(?:<([^>\s]+)>|(https:\/\/[^\s)]+))(?:\s+["'][^)]*["'])?\s*\)/i);
    return match?.[1] || match?.[2];
}

function getTenderImage(title: string, summary: string, content: string): string {
    const text = `${title} ${summary} ${content}`.toLowerCase();
    const image = /\b(potato|agricultur|farm|irrigat|greenhouse|grain|crop|livestock)\b/.test(text)
        ? 'tender-agriculture.svg'
        : /\b(road|bridge|culvert|pavement|asphalt|drainage|water supply)\b/.test(text)
            ? 'tender-infrastructure.svg'
            : /\b(supply|equipment|machinery|vehicle|generator|solar|furniture|computer)\b/.test(text)
                ? 'tender-equipment.svg'
                : 'tender-construction.svg';
    return `${SITE_ORIGIN}/assets/news/${image}`;
}

function parseNewsMarkdown(markdown: string): { article: ParsedNewsArticle } | { error: string } {
    const match = markdown.replace(/^\uFEFF/, '').match(/^---\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n|$)([\s\S]*)$/);
    if (!match) return { error: 'Add YAML front matter between --- lines before the article.' };

    const fields: Record<string, string> = {};
    for (const line of match[1].split(/\r?\n/)) {
        const separator = line.indexOf(':');
        if (separator < 1) return { error: 'Each front matter field must use key: value format.' };
        const key = line.slice(0, separator).trim();
        if (!['title', 'date', 'summary', 'author', 'image', 'type'].includes(key)) return { error: `Unsupported front matter field: ${key}.` };
        if (key in fields) return { error: `Duplicate front matter field: ${key}.` };
        fields[key] = parseNewsScalar(line.slice(separator + 1));
    }

    const title = fields.title?.trim() || '';
    const summary = fields.summary?.trim() || '';
    const author = fields.author?.trim() || 'Tumbi';
    const publishedAt = fields.date?.trim() || '';
    const content = match[2].trim();
    const typeValue = fields.type?.trim().toLowerCase();
    const type: ParsedNewsArticle['type'] = typeValue === 'tender' || typeValue === 'news' ? typeValue : 'article';
    const imageSource = fields.image?.trim()
        || findFirstMarkdownImage(content)
        || (type === 'tender' ? getTenderImage(title, summary, content) : undefined);
    let image: string | undefined;
    const parsedDate = new Date(`${publishedAt}T00:00:00.000Z`);
    if (!title || title.length > 160) return { error: 'Article title is required and must be 160 characters or fewer.' };
    if (!summary || summary.length > 500) return { error: 'Article summary is required and must be 500 characters or fewer.' };
    if (!author || author.length > 120) return { error: 'Article author must be 120 characters or fewer.' };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(publishedAt) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== publishedAt) {
        return { error: 'Article date must be a valid date in YYYY-MM-DD format.' };
    }
    if (!content) return { error: 'Article content is required after the front matter.' };
    if (imageSource) {
        try {
            const parsedImage = new URL(imageSource);
            if (parsedImage.protocol !== 'https:' || imageSource.length > 2048) {
                return { error: 'Article image must be an HTTPS URL no longer than 2048 characters.' };
            }
            image = parsedImage.href;
        } catch {
            return { error: 'Article image must be a valid absolute HTTPS URL.' };
        }
    }
    return { article: { title, summary, author, publishedAt, content, type, ...(image ? { image } : {}) } };
}

function isUploadedNewsFile(value: unknown): value is { name: string; size: number; text: () => Promise<string> } {
    return typeof value === 'object'
        && value !== null
        && 'name' in value
        && typeof value.name === 'string'
        && 'size' in value
        && typeof value.size === 'number'
        && 'text' in value
        && typeof value.text === 'function';
}

function createNewsSlug(title: string): string {
    const base = title.normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 70) || 'article';
    return `${base}-${crypto.randomUUID().slice(0, 8)}`;
}

type NewsArticleResponse = {
    id: string;
    slug: string;
    title: string;
    summary: string;
    author: string;
    publishedAt: string;
    type: ParsedNewsArticle['type'];
    image?: string;
    content?: string;
};

function serializeNewsArticle(slug: string, article: ParsedNewsArticle, includeContent = false): NewsArticleResponse {
    return {
        id: slug,
        slug,
        title: article.title,
        summary: article.summary,
        author: article.author,
        publishedAt: article.publishedAt,
        type: article.type,
        ...(article.image ? { image: article.image } : {}),
        ...(includeContent ? { content: article.content } : {})
    };
}

function articleSlugFromObjectKey(key: string): string | null {
    if (!key.startsWith('articles/') || !key.endsWith('.md')) return null;
    const slug = key.slice('articles/'.length, -'.md'.length);
    return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ? slug : null;
}

async function listR2NewsArticles(bucket: R2Bucket): Promise<{ articles: NewsArticleResponse[]; invalidCount: number }> {
    const markdownObjects: R2Object[] = [];
    let cursor: string | undefined;
    do {
        const page = await bucket.list({ prefix: 'articles/', limit: 1000, ...(cursor ? { cursor } : {}) });
        markdownObjects.push(...page.objects.filter(object => object.key.toLowerCase().endsWith('.md')));
        cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);

    const articles: NewsArticleResponse[] = [];
    let invalidCount = 0;
    for (let offset = 0; offset < markdownObjects.length; offset += 20) {
        const batch = await Promise.all(markdownObjects.slice(offset, offset + 20).map(async object => {
            const slug = articleSlugFromObjectKey(object.key);
            if (!slug || object.size === 0 || object.size > MAX_NEWS_ARTICLE_SIZE) {
                invalidCount += 1;
                console.error(`Skipping invalid article Markdown object: ${object.key}`);
                return null;
            }

            const storedObject = await bucket.get(object.key);
            if (!storedObject) {
                invalidCount += 1;
                console.error(`Article Markdown object disappeared from R2: ${object.key}`);
                return null;
            }
            const parsed = parseNewsMarkdown(await storedObject.text());
            if ('error' in parsed) {
                invalidCount += 1;
                console.error(`Skipping invalid article Markdown object ${object.key}: ${parsed.error}`);
                return null;
            }
            return serializeNewsArticle(slug, parsed.article);
        }));
        articles.push(...batch.filter((article): article is NewsArticleResponse => article !== null));
    }

    articles.sort((left, right) => right.publishedAt.localeCompare(left.publishedAt) || right.slug.localeCompare(left.slug));
    return { articles, invalidCount };
}

const AD_IMAGE_EXTENSIONS: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp'
};
const MAX_AD_IMAGE_SIZE = 8 * 1024 * 1024;
const PUSH_ENDPOINT_HOSTS = [
    'fcm.googleapis.com',
    'push.services.mozilla.com',
    'push.apple.com',
    'notify.windows.com'
];

type PushSubscriptionRow = {
    id: number;
    endpoint: string;
    subscription: WebPushSubscription | string;
    language: string;
};

type PushNotificationData = {
    title: string;
    body: string;
    url: string;
    tag: string;
};

function isAllowedPushEndpoint(value: string): boolean {
    try {
        const endpoint = new URL(value);
        return endpoint.protocol === 'https:'
            && !endpoint.port
            && PUSH_ENDPOINT_HOSTS.some(host => endpoint.hostname === host || endpoint.hostname.endsWith(`.${host}`));
    } catch {
        return false;
    }
}

async function sendPush(env: Bindings, row: PushSubscriptionRow, data: PushNotificationData): Promise<void> {
    try {
        const subscription = typeof row.subscription === 'string'
            ? JSON.parse(row.subscription) as WebPushSubscription
            : row.subscription;
        const vapid: VapidKeys = {
            subject: env.VAPID_SUBJECT,
            publicKey: env.VAPID_PUBLIC_KEY,
            privateKey: env.VAPID_PRIVATE_KEY
        };
        const payload = await buildPushPayload({ data, options: { ttl: 3600, urgency: 'high' } }, subscription, vapid);
        const response = await fetch(subscription.endpoint, payload);

        if (response.status === 404 || response.status === 410) {
            const sql = neon(env.DATABASE_URL);
            await sql`DELETE FROM push_subscriptions WHERE id = ${row.id} AND endpoint = ${row.endpoint}`;
        } else if (!response.ok) {
            console.error(`Push delivery failed with status ${response.status} for subscription ${row.id}`);
        }
    } catch (error) {
        console.error(`Push delivery failed for subscription ${row.id}:`, error);
    }
}

async function sendPushToUser(
    env: Bindings,
    userId: number,
    preference: 'notify_messages' | 'daily_listing_reminder',
    createData: (language: 'en' | 'am') => PushNotificationData
): Promise<void> {
    if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) {
        console.error('Push delivery skipped: VAPID keys or subject are not configured.');
        return;
    }

    const sql = neon(env.DATABASE_URL);
    const rows = preference === 'notify_messages'
        ? await sql`SELECT id, endpoint, subscription, language FROM push_subscriptions WHERE user_id = ${userId} AND notify_messages = TRUE`
        : await sql`SELECT id, endpoint, subscription, language FROM push_subscriptions WHERE user_id = ${userId} AND daily_listing_reminder = TRUE`;
    const subscriptions = rows as PushSubscriptionRow[];

    await Promise.all(subscriptions.map(row => sendPush(env, row, createData(row.language === 'am' ? 'am' : 'en'))));
}

function validateSponsorAdImage(image: File): string | null {
    if (!AD_IMAGE_EXTENSIONS[image.type]) return 'Upload a JPEG, PNG, or WebP image.';
    if (image.size === 0 || image.size > MAX_AD_IMAGE_SIZE) return 'Image must be between 1 byte and 8 MB.';
    return null;
}

async function uploadSponsorAdImage(image: File, env: Bindings) {
    const imageKey = `ads/${crypto.randomUUID()}.${AD_IMAGE_EXTENSIONS[image.type]}`;
    await env.R2_BUCKET.put(imageKey, await image.arrayBuffer(), {
        httpMetadata: {
            contentType: image.type,
            cacheControl: 'public, max-age=31536000, immutable'
        }
    });
    const publicUrl = env.R2_PUBLIC_URL.replace(/\/+$/, '');
    return { imageKey, imageUrl: `${publicUrl}/${imageKey}` };
}


const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

const TELEGRAM_CHATS = [
    { id: '-1002512924994', name: '@tumbi_app' },
    { id: '-1002192283161', name: '@tumbi_conmart' }
];

// --- HELPERS ---
async function postToTelegram(listing: any, env: Bindings) {
    if (!env.TELEGRAM_BOT_TOKEN) return;

    let sellerName = listing.sellerName;
    let sellerCompanyName = listing.sellerCompanyName;
    
    if (!sellerName && listing.user_id) {
        try {
            const sql = neon(env.DATABASE_URL);
            const user = await sql`SELECT name, company_name FROM users WHERE id = ${listing.user_id}`;
            if (user.length) {
                sellerName = user[0].name;
                sellerCompanyName = user[0].company_name;
            }
        } catch (e) {
            console.error("Error fetching seller for Telegram post:", e);
        }
    }

    const header = sellerCompanyName || sellerName || 'Tumbi Marketplace';
    const firstImage = listing.imageUrls && listing.imageUrls.length > 0 ? listing.imageUrls[0] : null;
    const shareUrl = generateShareUrl(listing);
    
    const caption = `
🚀 *${header}*

*${listing.title}*
💰 *Price:* ${listing.price} ETB / ብር ${listing.unit ? `/ ${listing.unit}` : ''}
📏 *Format:* ${listing.unit || 'N/A'}
📍 *Location:* ${listing.location}
📞 *Contact:* ${listing.contact_phone || 'Contact via App'}

📝 *Description:*
${listing.description ? (listing.description.length > 150 ? listing.description.substring(0, 150) + '...' : listing.description) : 'No description provided.'}

🔗 *View Details:* [Click Here](${shareUrl})

#Tumbi #${listing.main_category?.replace(/[^a-zA-Z0-9]/g, '') || 'General'} #${listing.sub_category?.replace(/[^a-zA-Z0-9]/g, '') || 'General'} #Ethiopia
    `.trim();

    for (const chat of TELEGRAM_CHATS) {
        try {
            let endpoint = 'sendMessage';
            const body: any = {
                chat_id: chat.id,
                parse_mode: 'Markdown',
            };

            if (firstImage) {
                endpoint = 'sendPhoto';
                body.photo = firstImage;
                body.caption = caption;
            } else {
                body.text = caption;
            }

            const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });

            const data: any = await res.json();
            if (!data.ok) {
                console.error(`Telegram Post Failed (${chat.name}):`, data.description || data);
            }
        } catch (e) {
            console.error(`Telegram Post Error (${chat.name}):`, e);
        }
    }
}

function normalizePhoneForStorage(phone: any): string {
    const phoneStr = String(phone || '').trim();
    if (!phoneStr) return '';
    let clean = phoneStr.replace(/[^\d]/g, ''); 
    if (clean.length === 10 && clean.startsWith('0')) return '+251' + clean.substring(1);
    if (clean.length === 12 && clean.startsWith('251')) return '+' + clean;
    if (clean.length === 9 && (clean.startsWith('9') || clean.startsWith('7'))) return '+251' + clean;
    return phoneStr; 
}

function getLoginVariants(input: any): string[] {
    const inputStr = String(input || '').trim();
    if (!inputStr) return [];
    const clean = inputStr.replace(/\D/g, ''); 
    const variants = new Set<string>();
    
    if (inputStr.length >= 9) variants.add(inputStr);
    
    let base = '';
    if (clean.length === 10 && clean.startsWith('0')) base = clean.substring(1);
    else if (clean.length === 12 && clean.startsWith('251')) base = clean.substring(3);
    else if (clean.length === 9) base = clean;

    if (base) {
        variants.add(base);
        variants.add('0' + base);
        variants.add('251' + base);
        variants.add('+251' + base);
    }
    return Array.from(variants).filter(v => v.length >= 9);
}

function validateUsername(name: string): boolean {
    return /^[a-zA-Z0-9. ]+$/.test(name);
}

function generateShareSlug(title: string, id: number): string {
    const cleanTitle = title.toLowerCase()
        .replace(/[^a-z0-9]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');
    return `${cleanTitle}-${id}`;
}

function escapeHtml(value: unknown): string {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function seoJson(value: unknown): string {
    return JSON.stringify(value).replace(/</g, '\\u003c');
}

function seoPage(title: string, description: string, canonicalUrl: string, body: string, image?: string, structuredData?: unknown, robots = 'index,follow'): string {
    const safeTitle = escapeHtml(title);
    const safeDescription = escapeHtml(description);
    const safeImage = image ? `<meta property="og:image" content="${escapeHtml(image)}"><meta name="twitter:image" content="${escapeHtml(image)}">` : '';
    const jsonLd = structuredData ? `<script type="application/ld+json">${seoJson(structuredData)}</script>` : '';
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safeTitle}</title><meta name="description" content="${safeDescription}">
<link rel="canonical" href="${escapeHtml(canonicalUrl)}"><meta name="robots" content="${escapeHtml(robots)}">
<meta property="og:type" content="website"><meta property="og:title" content="${safeTitle}">
<meta property="og:description" content="${safeDescription}"><meta property="og:url" content="${escapeHtml(canonicalUrl)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${safeTitle}">
<meta name="twitter:description" content="${safeDescription}">${safeImage}${jsonLd}
<style>
body{font-family:Arial,sans-serif;line-height:1.6;margin:0;color:#1f2937;background:#f8fafc}
main{max-width:900px;margin:0 auto;padding:24px}
a{color:#c2410c}.brand{font-weight:700;color:#c2410c;text-decoration:none}
.card{background:white;border:1px solid #e5e7eb;border-radius:16px;padding:24px;margin:18px 0}
.hero{display:flex;gap:24px;flex-wrap:wrap}.hero img{width:min(100%,360px);height:280px;object-fit:cover;border-radius:12px}
.button{display:inline-block;background:#ea580c;color:white;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:700}
.listing{display:flex;gap:16px;align-items:center;text-decoration:none;color:inherit;padding:12px 0;border-top:1px solid #eee}
.listing img{width:88px;height:72px;object-fit:cover;border-radius:8px}.muted{color:#6b7280}
</style>
</head>
<body><main><a class="brand" href="${SITE_ORIGIN}/">Tumbi - Ethiopia's Construction Marketplace</a>${body}</main></body>
</html>`;
}

// --- MIDDLEWARE ---
app.use('/*', cors({
  origin: (origin) => origin,
  allowHeaders: ['Content-Type', 'x-access-token', 'Authorization', 'x-requested-with'],
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  exposeHeaders: ['Content-Length', 'X-Kuma-Revision'],
  maxAge: 600,
  credentials: true,
}));

app.onError((err, c) => {
  console.error(`Worker Error [${c.req.method} ${c.req.path}]: ${err.message}`);
  if (err.stack) console.error(err.stack);
  return c.json({ message: err.message || 'Internal Server Error', debug: isLocal ? err.stack : undefined }, 500);
});

// Auth Middleware
app.use('/api/*', async (c, next) => {
    const path = c.req.path;
    const method = c.req.method;
    
    const isPublic = 
        (path === '/api/register' && method === 'POST') ||
        (path === '/api/login' && method === 'POST') ||
        (path === '/api/ads' && method === 'GET') ||
        (path === '/api/news' && method === 'GET') ||
        (path.match(/^\/api\/news\/[a-z0-9-]+$/) && method === 'GET') ||
        (path === '/api/listings' && method === 'GET') ||
        (path.match(/^\/api\/listings\/\d+$/) && method === 'GET') ||
        (path.match(/^\/api\/share\/[a-z0-9-]+$/) && method === 'GET') || 
        (path === '/api/notifications/vapid-public-key' && method === 'GET') ||
        method === 'OPTIONS';

    if (isPublic) return await next();

    const authHeader = c.req.header('x-access-token');
    if (!authHeader) {
        console.log(`[AUTH FAIL] No token for ${method} ${path}`);
        return c.json({ message: 'No token provided' }, 401);
    }

    let decoded: any;
    try {
        decoded = await verify(authHeader, c.env.JWT_SECRET, 'HS256');
    } catch (err: any) {
        console.error(`[AUTH FAIL] JWT Verify error:`, err.message);
        return c.json({ message: `Invalid session: ${err.message}` }, 401);
    }

    try {
        const sql = neon(c.env.DATABASE_URL);
        const userId = parseInt(String(decoded.id));
        
        if (isNaN(userId)) {
            return c.json({ message: 'Invalid session data' }, 401);
        }

        const users = await sql`SELECT id, name, email, phone, location, company_name as "companyName", profile_image as "profileImage", is_verified as "isVerified", is_admin as "isAdmin" FROM users WHERE id = ${userId}`;
        
        if (!users.length) {
            console.log(`[AUTH FAIL] User ${decoded.id} not found in DB`);
            return c.json({ message: 'User account no longer exists' }, 401);
        }
        
        const userData = users[0];
        const adminPhones = [c.env.ADMIN_PHONE, '0912886217', '+251912886217'];
        const isManualAdmin = adminPhones.some(p => p && (userData.phone === p || getLoginVariants(userData.phone).includes(p)));
        const isAdmin = userData.isAdmin || isManualAdmin;
        
        c.set('user', { ...userData, id: String(userData.id), isAdmin });
        return await next();
    } catch (err: any) {
        console.error(`[DB ERROR] Auth middleware database error:`, err.message);
        return c.json({ message: 'Server connection error. Please try again.' }, 500);
    }
});

// --- ROOT & HEALTH ---
app.get('/', (c) => c.json({ status: 'ok', service: 'tumbi-backend' }));

app.get('/sitemap.xml', async (c) => {
    const sql = neon(c.env.DATABASE_URL);
    const rows = await sql`
        SELECT id, share_slug, user_id, main_category, sub_category
        FROM listings
        WHERE status = 'active'
        ORDER BY id DESC
    `;
    const urls = new Set<string>([`${SITE_ORIGIN}/`]);
    const sellers = new Set<string>();
    for (const row of rows) {
        const mainCat = (String(row.main_category || '').trim() || 'other').toLowerCase().replace(/[^a-z0-9]+/g, '_');
        const subCat = (String(row.sub_category || '').trim() || 'misc').toLowerCase().replace(/[^a-z0-9]+/g, '_');
        const slug = String(row.share_slug || row.id);
        urls.add(`${SITE_ORIGIN}/${encodeURIComponent(mainCat)}/${encodeURIComponent(subCat)}/${encodeURIComponent(slug)}`);
        if (row.user_id) sellers.add(String(row.user_id));
    }
    for (const sellerId of sellers) {
        urls.add(`${SITE_ORIGIN}/seller/${encodeURIComponent(sellerId)}`);
    }
    const entries = Array.from(urls, url => `<url><loc>${escapeHtml(url)}</loc></url>`).join('');
    return c.body(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</urlset>`, 200, {
        'Content-Type': 'application/xml; charset=UTF-8',
        'Cache-Control': 'public, max-age=300, s-maxage=300'
    });
});

app.get('/google-merchant.xml', async (c) => {
    const sql = neon(c.env.DATABASE_URL);
    const rows = await sql`
        SELECT l.*, u.name AS "sellerName", u.company_name AS "sellerCompanyName"
        FROM listings l
        LEFT JOIN users u ON l.user_id = u.id
        WHERE l.status = 'active'
        ORDER BY l.id DESC
        LIMIT 5000
    `;
    const items = rows.map((r: any) => {
        const link = generateShareUrl(r);
        const title = escapeHtml(r.title);
        const desc = escapeHtml(r.description || r.title);
        const price = Number(r.price);
        const priceStr = Number.isFinite(price) && price > 0 ? `${price.toFixed(2)} ETB` : '0.00 ETB';
        const image = String(r.image_url || '').split(',')[0].trim();
        const category = escapeHtml([r.main_category, r.sub_category].filter(Boolean).join(' > '));
        const condition = 'new';
        const availability = 'in stock';

        return `<item>
  <g:id>${r.id}</g:id>
  <g:title>${title}</g:title>
  <g:description>${desc}</g:description>
  <g:link>${escapeHtml(link)}</g:link>
  ${image ? `<g:image_link>${escapeHtml(image)}</g:image_link>` : ''}
  <g:condition>${condition}</g:condition>
  <g:availability>${availability}</g:availability>
  <g:price>${priceStr}</g:price>
  <g:brand>${escapeHtml(r.sellerCompanyName || r.sellerName || 'Tumbi Vendor')}</g:brand>
  <g:product_type>${category}</g:product_type>
</item>`;
    }).join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>Tumbi Construction Marketplace Products</title>
<link>${SITE_ORIGIN}</link>
<description>Ethiopia's construction marketplace products and materials feed</description>
${items}
</channel>
</rss>`;

    return c.body(xml, 200, {
        'Content-Type': 'application/xml; charset=UTF-8',
        'Cache-Control': 'public, max-age=300, s-maxage=300'
    });
});

app.get('/redirect/seller/:id', (c) => {
    const sellerId = c.req.param('id');
    if (!/^\d+$/.test(sellerId)) return c.text('Seller not found', 404);
    return c.redirect(`${SITE_ORIGIN}/seller/${encodeURIComponent(sellerId)}`, 301);
});

app.get('/listing/:slug', async (c) => {
    const slug = c.req.param('slug');
    const listingId = /^\d+$/.test(slug) ? Number(slug) : -1;
    const sql = neon(c.env.DATABASE_URL);
    const rows = await sql`
        SELECT main_category, sub_category, share_slug, id FROM listings WHERE status = 'active' AND (share_slug = ${slug} OR id = ${listingId}) LIMIT 1
    `;
    if (!rows.length) return c.redirect(`${SITE_ORIGIN}/`, 302);
    const row = rows[0];
    const mainCat = (String(row.main_category || '').trim() || 'other').toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const subCat = (String(row.sub_category || '').trim() || 'misc').toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const canonicalSlug = String(row.share_slug || row.id);
    return c.redirect(`${SITE_ORIGIN}/${encodeURIComponent(mainCat)}/${encodeURIComponent(subCat)}/${encodeURIComponent(canonicalSlug)}`, 301);
});

app.get('/seller/:id', async (c) => {
    const sellerId = c.req.param('id');
    if (!/^\d+$/.test(sellerId)) {
        return c.html(seoPage('Seller not found | Tumbi', 'This seller is not available.', `${SITE_ORIGIN}/seller/${encodeURIComponent(sellerId)}`, `<h1>Seller not found</h1><a class="button" href="${SITE_ORIGIN}/">Browse Tumbi</a>`, undefined, undefined, 'noindex,follow'), 404);
    }
    const sql = neon(c.env.DATABASE_URL);
    const rows = await sql`
        SELECT l.id, l.share_slug, l.title, l.description, l.price, l.unit, l.location, l.main_category, l.sub_category, l.image_url,
               u.name AS "sellerName", u.company_name AS "sellerCompanyName", u.phone AS "sellerPhone",
               u.profile_image AS "sellerImage", u.location AS "sellerLocation", u.is_verified AS "isVerified"
        FROM listings l
        JOIN users u ON l.user_id = u.id
        WHERE l.status = 'active' AND l.user_id = ${Number(sellerId)}
        ORDER BY l.created_at DESC
        LIMIT 100
    `;
    if (!rows.length) {
        return c.html(seoPage('Seller not found | Tumbi', 'This seller has no active listings.', `${SITE_ORIGIN}/seller/${sellerId}`, `<h1>Seller not found</h1><p>This seller has no active listings.</p><a class="button" href="${SITE_ORIGIN}/">Browse Tumbi</a>`, undefined, undefined, 'noindex,follow'), 404, {
            'Cache-Control': 'no-store'
        });
    }
    const first = rows[0];
    const name = first.sellerCompanyName || first.sellerName;
    const canonicalUrl = `${SITE_ORIGIN}/seller/${sellerId}`;
    const description = `${name}${first.sellerLocation ? ` in ${first.sellerLocation}` : ''} on Tumbi. Browse ${rows.length} active construction marketplace listings from this ${first.sellerCompanyName ? 'shop' : 'seller'} in Ethiopia.`;
    const listingRows = rows.map((listing: any) => {
        const mainCat = (String(listing.main_category || '').trim() || 'other').toLowerCase().replace(/[^a-z0-9]+/g, '_');
        const subCat = (String(listing.sub_category || '').trim() || 'misc').toLowerCase().replace(/[^a-z0-9]+/g, '_');
        const slug = String(listing.share_slug || listing.id);
        const image = String(listing.image_url || '').split(',')[0].trim();
        const href = `${SITE_ORIGIN}/${encodeURIComponent(mainCat)}/${encodeURIComponent(subCat)}/${encodeURIComponent(slug)}`;
        const price = Number(listing.price);
        return `<a class="listing" href="${href}">${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(listing.title)}">` : ''}<span><strong>${escapeHtml(listing.title)}</strong><br><span class="muted">${escapeHtml(listing.location || 'Ethiopia')} · ${Number.isFinite(price) && price > 0 ? `${escapeHtml(price.toLocaleString('en-ET'))} ETB` : 'Contact for price'}</span></span></a>`;
    }).join('');
    const body = `<section class="card"><h1>${escapeHtml(name)}</h1>${first.sellerCompanyName ? `<p>Owner: ${escapeHtml(first.sellerName)}</p>` : ''}
${first.sellerImage ? `<img src="${escapeHtml(first.sellerImage)}" alt="${escapeHtml(name)}" style="width:120px;height:120px;object-fit:cover;border-radius:50%">` : ''}
${first.sellerLocation ? `<p>${escapeHtml(first.sellerLocation)}, Ethiopia</p>` : '<p>Ethiopian construction marketplace seller</p>'}
${first.isVerified ? '<p>Verified seller on Tumbi</p>' : ''}${first.sellerPhone ? `<p><a class="button" href="tel:${escapeHtml(first.sellerPhone)}">Call seller</a></p>` : ''}
<h2>Products and services</h2>${listingRows}</section><p><a href="${SITE_ORIGIN}/seller/${encodeURIComponent(sellerId)}">Open this shop in Tumbi</a></p>`;
    const structuredData = {
        '@context': 'https://schema.org',
        '@type': first.sellerCompanyName ? 'Organization' : 'Person',
        '@id': canonicalUrl,
        name,
        description,
        url: canonicalUrl,
        image: first.sellerImage || undefined,
        telephone: first.sellerPhone || undefined,
        address: first.sellerLocation ? { '@type': 'PostalAddress', addressLocality: first.sellerLocation, addressCountry: 'ET' } : undefined,
        areaServed: { '@type': 'Country', name: 'Ethiopia' }
    };
    return c.html(seoPage(`${name} | Tumbi Seller`, description, canonicalUrl, body, first.sellerImage, structuredData), 200, {
        'Cache-Control': 'public, max-age=300, s-maxage=300'
    });
});

// --- AUTH ---
app.post('/api/register', async (c) => {
    try {
        const { name, email, phone, password, location, companyName, profileImage } = await c.req.json();
        const sql = neon(c.env.DATABASE_URL);
        
        if (!name || !phone || !password) {
            return c.json({ message: 'Name, phone, and password are required' }, 400);
        }

        if (!validateUsername(name)) {
            return c.json({ message: 'Username can only contain letters, numbers, spaces, and dots (.)' }, 400);
        }

        const normPhone = normalizePhoneForStorage(phone);
        const variants = getLoginVariants(phone);
        const cleanEmail = (email && String(email).trim() !== '') ? String(email).trim().toLowerCase() : null;
        
        if (variants.length > 0) {
            const phoneExisting = await sql`SELECT id FROM users WHERE phone = ANY(${variants}) OR phone = ${normPhone}`;
            if (phoneExisting && phoneExisting.length > 0) {
                return c.json({ message: `Phone number ${phone} is already in use.` }, 409);
            }
        }

        if (cleanEmail) {
            const emailExisting = await sql`SELECT id FROM users WHERE email IS NOT NULL AND LOWER(email) = ${cleanEmail}`;
            if (emailExisting && emailExisting.length > 0) {
                return c.json({ message: `Email ${cleanEmail} is already in use.` }, 409);
            }
        }
        
        const hashedPassword = await bcrypt.hash(String(password).trim(), 10);
        const result = await sql`
            INSERT INTO users (name, email, phone, password, location, company_name, profile_image) 
            VALUES (${name}, ${cleanEmail}, ${normPhone}, ${hashedPassword}, ${location}, ${companyName || null}, ${profileImage || null}) 
            RETURNING id
        `;
        
        const token = await sign({ id: String(result[0].id) }, c.env.JWT_SECRET, 'HS256');
        return c.json({ 
            auth: true, 
            token, 
            user: { id: String(result[0].id), name, email: cleanEmail, phone: normPhone, location, companyName, profileImage, isAdmin: false } 
        });
    } catch (e: any) {
        return c.json({ message: `Registration failed: ${e.message}` }, 500);
    }
});

app.post('/api/login', async (c) => {
    try {
        const body = await c.req.json();
        const password = String(body.password || '').trim();
        const input = String(body.identifier || body.email || body.phone || '').trim();
        if (!input || !password) return c.json({ message: 'Missing credentials' }, 400);
        
        const sql = neon(c.env.DATABASE_URL);
        const variants = getLoginVariants(input);
        const rows = await sql`
            SELECT id, name, email, phone, location, password, company_name as "companyName", profile_image as "profileImage", is_verified as "isVerified", is_admin as "isAdmin" FROM users 
            WHERE (email IS NOT NULL AND LOWER(email) = LOWER(${input})) 
               OR phone = ANY(${variants})
        `;
        
        if (rows.length === 0) return c.json({ message: 'Account not found' }, 401);
        
        const user = rows[0];
        if (!(await bcrypt.compare(password, user.password))) return c.json({ message: 'Incorrect password' }, 401);
        
        const token = await sign({ id: String(user.id) }, c.env.JWT_SECRET, 'HS256');
        const { password: _, ...userData } = user;
        
        const adminPhones = [c.env.ADMIN_PHONE, '0912886217', '+251912886217'];
        const isManualAdmin = adminPhones.some(p => p && (userData.phone === p || getLoginVariants(userData.phone).includes(p)));
        const isAdmin = userData.isAdmin || isManualAdmin;

        return c.json({ auth: true, token, user: { ...userData, id: String(userData.id), isAdmin } });
    } catch (e: any) {
        return c.json({ message: e.message }, 500);
    }
});

// --- LISTINGS ---
app.get('/api/listings', async (c) => {
    try {
        const sql = neon(c.env.DATABASE_URL);
        const limit = parseInt(c.req.query('limit') || '20');
        const offset = parseInt(c.req.query('offset') || '0');
        const mainCategory = c.req.query('mainCategory');
        const subCategory = c.req.query('subCategory');
        const city = c.req.query('city');
        const search = c.req.query('search');
        const sortBy = c.req.query('sortBy') || 'popular';
        const userId = c.req.query('userId');

        let query = `
            SELECT l.*, u.name as "sellerName", u.phone as "sellerPhone", u.profile_image as "sellerImage", u.company_name as "sellerCompanyName", u.is_verified as "isVerified"
            FROM listings l 
            LEFT JOIN users u ON l.user_id = u.id 
            WHERE l.status = 'active'
        `;
        const params: any[] = [];
        if (mainCategory && mainCategory !== 'all') { params.push(mainCategory); query += ` AND l.main_category = $${params.length}`; }
        if (subCategory && subCategory !== 'all') { params.push(subCategory); query += ` AND l.sub_category = $${params.length}`; }
        if (city && city !== 'All Cities') { params.push(city); query += ` AND l.location = $${params.length}`; }
        if (search) {
            params.push(`%${search.toLowerCase()}%`);
            query += ` AND (
                LOWER(l.title) LIKE $${params.length}
                OR LOWER(l.description) LIKE $${params.length}
                OR LOWER(u.company_name) LIKE $${params.length}
                OR LOWER(u.name) LIKE $${params.length}
            )`;
        }
        if (userId) { params.push(userId); query += ` AND l.user_id = $${params.length}`; }

        let orderClause = ` ORDER BY u.is_verified DESC`;
        if (sortBy === 'popular') orderClause += `, l.views DESC, l.id DESC`;
        else if (sortBy === 'price-asc') orderClause += `, l.price ASC`;
        else if (sortBy === 'price-desc') orderClause += `, l.price DESC`;
        else if (sortBy === 'date-asc') orderClause += `, l.id ASC`; 
        else orderClause += `, l.id DESC`; // date-desc (default fallback)

        query += orderClause;
        
        if (!userId) {
            params.push(limit); query += ` LIMIT $${params.length}`;
            params.push(offset); query += ` OFFSET $${params.length}`;
        }

        const rows = await sql(query, params);
        return c.json(rows.map(r => ({ 
            ...r, 
            id: String(r.id), 
            price: parseFloat(r.price), 
            imageUrls: r.image_url ? String(r.image_url).split(',') : [], 
            sellerId: String(r.user_id),
            sellerImage: r.sellerImage,
            sellerCompanyName: r.sellerCompanyName,
            isVerified: r.isVerified,
            contact_phone: r.contact_phone
        })));
    } catch (err: any) {
        console.error("Listings Fetch Error:", err.message);
        throw err; // Caught by onError
    }
});

app.get('/api/listings/:id', async (c) => {
    const id = c.req.param('id');
    const sql = neon(c.env.DATABASE_URL);
    
    const increments = [3, 5, 7, 9];
    const randomIncrement = increments[Math.floor(Math.random() * increments.length)];
    try { 
        await sql`
            UPDATE listings 
            SET views = views + (
                CASE 
                    WHEN u.is_verified = TRUE THEN ${randomIncrement}
                    ELSE 1 
                END
            )
            FROM users u 
            WHERE listings.user_id = u.id AND listings.id = ${parseInt(id)}
        `; 
    } catch (e) {}

    const rows = await sql`
        SELECT l.*, u.name as "sellerName", u.phone as "sellerPhone", u.profile_image as "sellerImage", u.company_name as "sellerCompanyName", u.is_verified as "isVerified"
        FROM listings l 
        LEFT JOIN users u ON l.user_id = u.id 
        WHERE l.id = ${parseInt(id)}
    `;
    if (!rows.length) return c.json({ message: 'Listing not found' }, 404);
    const r = rows[0];
    
    return c.json({ 
        ...r, 
        id: String(r.id), 
        price: parseFloat(r.price), 
        mainCategory: r.main_category,
        subCategory: r.sub_category,
        imageUrls: r.image_url ? String(r.image_url).split(',') : [],
        sellerId: String(r.user_id),
        sellerImage: r.sellerImage,
        sellerCompanyName: r.sellerCompanyName,
        isVerified: r.isVerified,
        contact_phone: r.contact_phone,
        shareSlug: r.share_slug
    });
});

app.get('/api/share/:slug', async (c) => {
    const slug = c.req.param('slug');
    const sql = neon(c.env.DATABASE_URL);
    const listingId = /^\d+$/.test(slug) ? Number(slug) : (slug.match(/-(\d+)$/)?.[1] ? Number(slug.match(/-(\d+)$/)?.[1]) : -1);
    const rows = await sql`SELECT id FROM listings WHERE share_slug = ${slug} OR id = ${listingId} LIMIT 1`;
    if (!rows.length) return c.json({ message: 'Not found' }, 404);
    return c.json({ id: String(rows[0].id) });
});

app.get('/api/ads', async (c) => {
    const sql = neon(c.env.DATABASE_URL);
    const rows = await sql`
        SELECT id, title, description, image_url, sponsor_url, is_active
        FROM sponsor_ads
        WHERE is_active = TRUE
        ORDER BY created_at DESC, id DESC
    `;
    c.header('Cache-Control', 'no-store');
    return c.json(rows.map(row => serializeSponsorAd(row)));
});

app.get('/api/news', async (c) => {
    const pageValue = c.req.query('page') ?? '0';
    const page = Number(pageValue);
    if (!/^\d+$/.test(pageValue) || !Number.isSafeInteger(page) || page > 10000) {
        return c.json({ message: 'Invalid news page.' }, 400);
    }
    const result = await listR2NewsArticles(c.env.ARTICLES_BUCKET);
    const start = page * NEWS_PAGE_SIZE;
    c.header('Cache-Control', 'public, max-age=60');
    return c.json({
        articles: result.articles.slice(start, start + NEWS_PAGE_SIZE),
        hasMore: start + NEWS_PAGE_SIZE < result.articles.length,
        invalidCount: result.invalidCount
    });
});

app.get('/api/news/:slug', async (c) => {
    const slug = c.req.param('slug');
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return c.json({ message: 'Article not found.' }, 404);
    const object = await c.env.ARTICLES_BUCKET.get(`articles/${slug}.md`);
    if (!object) {
        return c.json({ message: 'Article not found.' }, 404);
    }
    if (object.size === 0 || object.size > MAX_NEWS_ARTICLE_SIZE) {
        return c.json({ message: 'Article content is invalid or too large.' }, 422);
    }
    const parsed = parseNewsMarkdown(await object.text());
    if ('error' in parsed) return c.json({ message: parsed.error }, 422);
    c.header('Cache-Control', 'public, max-age=60');
    return c.json(serializeNewsArticle(slug, parsed.article, true));
});

app.get('/api/admin/news', async (c) => {
    if (!c.get('user')?.isAdmin) return c.json({ message: 'Not authorized' }, 403);
    const result = await listR2NewsArticles(c.env.ARTICLES_BUCKET);
    c.header('Cache-Control', 'no-store');
    return c.json(result);
});

app.post('/api/admin/news', async (c) => {
    if (!c.get('user')?.isAdmin) return c.json({ message: 'Not authorized' }, 403);
    const formData = await c.req.formData();
    const fileValue: unknown = formData.get('file');
    if (!isUploadedNewsFile(fileValue)) return c.json({ message: 'Choose a Markdown article file.' }, 400);
    const file = fileValue;
    if (!file.name.toLowerCase().endsWith('.md')) return c.json({ message: 'Upload a .md Markdown file.' }, 400);
    if (file.size === 0 || file.size > MAX_NEWS_ARTICLE_SIZE) {
        return c.json({ message: 'Article files must be between 1 byte and 1 MB.' }, 400);
    }
    const markdown = await file.text();
    const parsed = parseNewsMarkdown(markdown);
    if ('error' in parsed) return c.json({ message: parsed.error }, 400);

    const slug = createNewsSlug(parsed.article.title);
    const objectKey = `articles/${slug}.md`;
    await c.env.ARTICLES_BUCKET.put(objectKey, markdown, {
        httpMetadata: {
            contentType: 'text/markdown; charset=utf-8',
            cacheControl: 'public, max-age=60'
        }
    });
    return c.json({ article: serializeNewsArticle(slug, parsed.article) }, 201);
});

app.get('/api/admin/ads', async (c) => {
    if (!c.get('user')?.isAdmin) return c.json({ message: 'Not authorized' }, 403);
    const sql = neon(c.env.DATABASE_URL);
    const rows = await sql`
        SELECT id, title, description, image_url, image_key, sponsor_url, is_active
        FROM sponsor_ads
        ORDER BY created_at DESC, id DESC
    `;
    c.header('Cache-Control', 'no-store');
    return c.json(rows.map(row => serializeSponsorAd(row, true)));
});

app.post('/api/admin/ads', async (c) => {
    if (!c.get('user')?.isAdmin) return c.json({ message: 'Not authorized' }, 403);

    const formData = await c.req.formData();
    const parsedFields = parseSponsorAdFields(formData);
    if (!parsedFields.ok) return c.json({ message: parsedFields.message }, 400);

    const imageValue = formData.get('image');
    if (!imageValue || typeof imageValue === 'string') return c.json({ message: 'An ad image is required.' }, 400);
    const imageError = validateSponsorAdImage(imageValue);
    if (imageError) return c.json({ message: imageError }, 400);

    const uploadedImage = await uploadSponsorAdImage(imageValue, c.env);
    try {
        const sql = neon(c.env.DATABASE_URL);
        const rows = await sql`
            INSERT INTO sponsor_ads (title, description, image_url, image_key, sponsor_url, is_active)
            VALUES (${parsedFields.fields.title}, ${parsedFields.fields.description}, ${uploadedImage.imageUrl}, ${uploadedImage.imageKey}, ${parsedFields.fields.sponsorUrl}, ${parsedFields.fields.isActive})
            RETURNING id, title, description, image_url, image_key, sponsor_url, is_active
        `;
        return c.json({ ad: serializeSponsorAd(rows[0], true) }, 201);
    } catch (error) {
        try {
            await c.env.R2_BUCKET.delete(uploadedImage.imageKey);
        } catch (cleanupError) {
            console.error('Failed to remove ad image after create failed:', cleanupError);
        }
        throw error;
    }
});

app.put('/api/admin/ads/:id', async (c) => {
    if (!c.get('user')?.isAdmin) return c.json({ message: 'Not authorized' }, 403);
    const id = Number(c.req.param('id'));
    if (!Number.isSafeInteger(id) || id < 1) return c.json({ message: 'Invalid ad ID.' }, 400);

    const formData = await c.req.formData();
    const parsedFields = parseSponsorAdFields(formData);
    if (!parsedFields.ok) return c.json({ message: parsedFields.message }, 400);

    const imageValue = formData.get('image');
    if (typeof imageValue === 'string') return c.json({ message: 'Invalid ad image.' }, 400);
    const imageFile = imageValue || null;
    if (imageFile) {
        const imageError = validateSponsorAdImage(imageFile);
        if (imageError) return c.json({ message: imageError }, 400);
    }

    const sql = neon(c.env.DATABASE_URL);
    const existingRows = await sql`SELECT image_url, image_key FROM sponsor_ads WHERE id = ${id} LIMIT 1`;
    if (!existingRows.length) return c.json({ message: 'Ad not found.' }, 404);

    const existing = existingRows[0];
    const uploadedImage = imageFile ? await uploadSponsorAdImage(imageFile, c.env) : null;
    let updatedRows;
    try {
        updatedRows = await sql`
            UPDATE sponsor_ads
            SET title = ${parsedFields.fields.title},
                description = ${parsedFields.fields.description},
                image_url = ${uploadedImage?.imageUrl || existing.image_url},
                image_key = ${uploadedImage?.imageKey || existing.image_key},
                sponsor_url = ${parsedFields.fields.sponsorUrl},
                is_active = ${parsedFields.fields.isActive},
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ${id}
            RETURNING id, title, description, image_url, image_key, sponsor_url, is_active
        `;
    } catch (error) {
        if (uploadedImage) {
            try {
                await c.env.R2_BUCKET.delete(uploadedImage.imageKey);
            } catch (cleanupError) {
                console.error('Failed to remove replacement ad image after update failed:', cleanupError);
            }
        }
        throw error;
    }
    if (!updatedRows.length) {
        if (uploadedImage) await c.env.R2_BUCKET.delete(uploadedImage.imageKey);
        return c.json({ message: 'Ad not found.' }, 404);
    }

    let warning: string | undefined;
    if (uploadedImage && typeof existing.image_key === 'string' && existing.image_key.startsWith('ads/')) {
        try {
            await c.env.R2_BUCKET.delete(existing.image_key);
        } catch (error) {
            console.error('Ad updated, but its previous image could not be removed:', error);
            warning = 'Ad updated, but its previous image could not be removed from storage.';
        }
    }
    return c.json({ ad: serializeSponsorAd(updatedRows[0], true), warning });
});

app.delete('/api/admin/ads/:id', async (c) => {
    if (!c.get('user')?.isAdmin) return c.json({ message: 'Not authorized' }, 403);
    const id = Number(c.req.param('id'));
    if (!Number.isSafeInteger(id) || id < 1) return c.json({ message: 'Invalid ad ID.' }, 400);

    const sql = neon(c.env.DATABASE_URL);
    const rows = await sql`DELETE FROM sponsor_ads WHERE id = ${id} RETURNING image_key`;
    if (!rows.length) return c.json({ message: 'Ad not found.' }, 404);

    let warning: string | undefined;
    const imageKey = rows[0].image_key;
    if (typeof imageKey === 'string' && imageKey.startsWith('ads/')) {
        try {
            await c.env.R2_BUCKET.delete(imageKey);
        } catch (error) {
            console.error('Ad deleted, but its image could not be removed from storage:', error);
            warning = 'Ad deleted, but its image could not be removed from storage.';
        }
    }
    return c.json({ message: 'Ad deleted.', warning });
});

app.post('/api/listings', async (c) => {
    const user = c.get('user');
    const { title, price, unit, location, mainCategory, subCategory, description, imageUrls, contact_phone } = await c.req.json();
    if (!hasListingCategories(mainCategory, subCategory)) {
        return c.json({ message: 'A category and subcategory are required for every listing.' }, 400);
    }
    const sql = neon(c.env.DATABASE_URL);
    
    const imageString = Array.isArray(imageUrls) ? imageUrls.join(',') : '';

    const result = await sql`
        INSERT INTO listings (title, price, unit, location, main_category, sub_category, description, image_url, user_id, contact_phone) 
        VALUES (${title}, ${price}, ${unit}, ${location}, ${mainCategory}, ${subCategory}, ${description}, ${imageString}, ${parseInt(user.id)}, ${contact_phone || null}) 
        RETURNING id
    `;
    
    const newId = result[0].id;
    const shareSlug = generateShareSlug(title, newId);
    
    const final = await sql`UPDATE listings SET share_slug = ${shareSlug} WHERE id = ${newId} RETURNING *`;
    
    const fullListing = { 
        ...final[0], 
        imageUrls: Array.isArray(imageUrls) ? imageUrls : [], 
        price, 
        unit, 
        title, 
        location, 
        description, 
        contact_phone: contact_phone || user.phone,
        sellerName: user.name,
        sellerCompanyName: user.companyName
    };
    c.executionCtx.waitUntil(postToTelegram(fullListing, c.env));
    
    return c.json({ ...final[0], id: String(final[0].id) });
});

app.put('/api/listings/:id', async (c) => {
    const user = c.get('user');
    const id = c.req.param('id');
    const { title, price, unit, location, mainCategory, subCategory, description, imageUrls, status, contact_phone } = await c.req.json();
    if (!hasListingCategories(mainCategory, subCategory)) {
        return c.json({ message: 'A category and subcategory are required for every listing.' }, 400);
    }
    const sql = neon(c.env.DATABASE_URL);
    
    const shareSlug = generateShareSlug(title, parseInt(id));
    const imageString = Array.isArray(imageUrls) ? imageUrls.join(',') : '';

    let result;
    if (user.isAdmin) {
        result = await sql`
            UPDATE listings SET 
                title = ${title}, price = ${price}, unit = ${unit}, location = ${location}, 
                main_category = ${mainCategory}, sub_category = ${subCategory}, 
                description = ${description}, image_url = ${imageString},
                status = ${status || 'active'}, contact_phone = ${contact_phone || null},
                share_slug = ${shareSlug}
            WHERE id = ${parseInt(id)}
            RETURNING *
        `;
    } else {
        result = await sql`
            UPDATE listings SET 
                title = ${title}, price = ${price}, unit = ${unit}, location = ${location}, 
                main_category = ${mainCategory}, sub_category = ${subCategory}, 
                description = ${description}, image_url = ${imageString},
                status = ${status || 'active'}, contact_phone = ${contact_phone || null},
                share_slug = ${shareSlug}
            WHERE id = ${parseInt(id)} AND user_id = ${parseInt(user.id)} 
            RETURNING *
        `;
    }

    if (!result.length) return c.json({ message: 'Not authorized' }, 403);
    
    if (result[0].status === 'active') {
        const fullListing = { 
            ...result[0], 
            imageUrls: result[0].image_url ? result[0].image_url.split(',') : [], 
            price: result[0].price, 
            unit: result[0].unit, 
            title: result[0].title, 
            location: result[0].location, 
            description: result[0].description, 
            contact_phone: result[0].contact_phone,
            sellerName: user.id === String(result[0].user_id) ? user.name : null,
            sellerCompanyName: user.id === String(result[0].user_id) ? user.companyName : null
        };
        c.executionCtx.waitUntil(postToTelegram(fullListing, c.env));
    }
    
    return c.json({ ...result[0], id: String(result[0].id) });
});

app.delete('/api/listings/:id', async (c) => {
    const user = c.get('user');
    const id = c.req.param('id');
    const sql = neon(c.env.DATABASE_URL);

    let result;
    if (user.isAdmin) {
        result = await sql`DELETE FROM listings WHERE id = ${parseInt(id)} RETURNING id`;
    } else {
        result = await sql`DELETE FROM listings WHERE id = ${parseInt(id)} AND user_id = ${parseInt(user.id)} RETURNING id`;
    }

    if (!result.length) return c.json({ message: 'Not authorized' }, 403);
    return c.json({ message: 'Deleted' });
});

// --- SAVED ---
app.get('/api/saved', async (c) => {
    const user = c.get('user');
    const sql = neon(c.env.DATABASE_URL);
    const rows = await sql`SELECT listing_id FROM saved_listings WHERE user_id = ${parseInt(user.id)}`;
    return c.json(rows.map(r => String(r.listing_id)));
});

app.post('/api/saved/:id', async (c) => {
    const user = c.get('user');
    const id = c.req.param('id');
    const sql = neon(c.env.DATABASE_URL);
    await sql`INSERT INTO saved_listings (user_id, listing_id) VALUES (${parseInt(user.id)}, ${parseInt(id)}) ON CONFLICT DO NOTHING`;
    return c.json({ message: 'Saved' });
});

app.delete('/api/saved/:id', async (c) => {
    const user = c.get('user');
    const id = c.req.param('id');
    const sql = neon(c.env.DATABASE_URL);
    await sql`DELETE FROM saved_listings WHERE user_id = ${parseInt(user.id)} AND listing_id = ${parseInt(id)}`;
    return c.json({ message: 'Unsaved' });
});

// --- PROFILE ---
app.get('/api/users/me', async (c) => c.json(c.get('user')));
app.put('/api/users/me', async (c) => {
    try {
        const user = c.get('user');
        const { name, email, phone, location, profileImage, companyName } = await c.req.json();
        const sql = neon(c.env.DATABASE_URL);
        const userId = parseInt(String(user.id));

        if (name && !validateUsername(name)) {
            return c.json({ message: 'Username can only contain letters, numbers, spaces, and dots (.)' }, 400);
        }

        const cleanEmail = (email && String(email).trim() !== '') ? String(email).trim().toLowerCase() : null;
        if (cleanEmail) {
            const emailExisting = await sql`SELECT id FROM users WHERE email IS NOT NULL AND LOWER(email) = ${cleanEmail} AND id != ${userId}`;
            if (emailExisting.length) return c.json({ message: 'Email already in use by another account' }, 409);
        }

        const normPhone = normalizePhoneForStorage(phone);
        if (normPhone) {
            const variants = getLoginVariants(phone);
            const phoneExisting = await sql`SELECT id FROM users WHERE (phone = ANY(${variants}) OR phone = ${normPhone}) AND id != ${userId}`;
            if (phoneExisting.length) return c.json({ message: 'Phone number already in use by another account' }, 409);
        }

        await sql`
            UPDATE users SET 
                name = ${name}, 
                email = ${cleanEmail}, 
                phone = ${normPhone || user.phone}, 
                location = ${location}, 
                profile_image = ${profileImage}, 
                company_name = ${companyName} 
            WHERE id = ${userId}
        `;
        
        return c.json({ message: 'Updated' });
    } catch (e: any) {
        return c.json({ message: e.message || 'Update failed' }, 500);
    }
});

// --- UPLOAD ---
app.post('/api/upload', async (c) => {
    try {
        const formData = await c.req.formData();
        const rawPhotos = formData.getAll('photos');
        const user = c.get('user');
        const userId = user?.id || 'anonymous';
        const publicUrl = c.env.R2_PUBLIC_URL.endsWith('/') 
            ? c.env.R2_PUBLIC_URL.slice(0, -1) 
            : c.env.R2_PUBLIC_URL;

        const imageUrls: string[] = [];
        for (const item of (rawPhotos as any[])) {
            if (typeof item === 'string') continue;
            const fileName = String(item.name || 'image');
            const fileType = String(item.type || 'image/jpeg');
            const key = `${userId}-${Date.now()}-${fileName.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
            await c.env.R2_BUCKET.put(key, item, { httpMetadata: { contentType: fileType } });
            imageUrls.push(`${publicUrl}/${key}`);
        }

        if (rawPhotos.length === 0) return c.json({ message: 'No files' }, 400);
        return c.json({ urls: imageUrls, imageUrls });
    } catch (e: any) { return c.json({ message: e.message }, 500); }
});

// --- PUSH NOTIFICATIONS ---
app.get('/api/notifications/vapid-public-key', (c) => {
    if (!c.env.VAPID_PUBLIC_KEY) return c.json({ message: 'Push notifications are not configured.' }, 503);
    return c.json({ publicKey: c.env.VAPID_PUBLIC_KEY });
});

app.get('/api/notifications/preferences', async (c) => {
    const endpoint = c.req.query('endpoint') || '';
    if (endpoint.length > 2048 || !isAllowedPushEndpoint(endpoint)) {
        return c.json({ message: 'Invalid push subscription endpoint.' }, 400);
    }

    const user = c.get('user');
    const sql = neon(c.env.DATABASE_URL);
    const rows = await sql`
        SELECT notify_messages, daily_listing_reminder
        FROM push_subscriptions
        WHERE user_id = ${parseInt(String(user.id))} AND endpoint = ${endpoint}
        LIMIT 1
    `;
    return c.json({
        notifyMessages: rows[0]?.notify_messages || false,
        dailyListingReminder: rows[0]?.daily_listing_reminder || false
    });
});

app.post('/api/notifications/subscriptions', async (c) => {
    const user = c.get('user');
    const body = await c.req.json();
    const rawSubscription = body?.subscription;
    const endpoint = typeof rawSubscription?.endpoint === 'string' ? rawSubscription.endpoint : '';
    const authKey = rawSubscription?.keys?.auth;
    const publicKey = rawSubscription?.keys?.p256dh;
    const notifyMessages = body?.notifyMessages === true;
    const dailyListingReminder = body?.dailyListingReminder === true;
    const language = body?.language;

    if (endpoint.length > 2048 || !isAllowedPushEndpoint(endpoint)) {
        return c.json({ message: 'Invalid push subscription endpoint.' }, 400);
    }
    if (typeof authKey !== 'string' || authKey.length < 8 || authKey.length > 128 || typeof publicKey !== 'string' || publicKey.length < 40 || publicKey.length > 256) {
        return c.json({ message: 'Invalid push subscription keys.' }, 400);
    }
    if (language !== 'en' && language !== 'am') return c.json({ message: 'Invalid notification language.' }, 400);
    if (!notifyMessages && !dailyListingReminder) {
        return c.json({ message: 'At least one notification type must be enabled.' }, 400);
    }

    const subscription: WebPushSubscription = {
        endpoint,
        expirationTime: typeof rawSubscription.expirationTime === 'number' ? rawSubscription.expirationTime : null,
        keys: { auth: authKey, p256dh: publicKey }
    };
    const sql = neon(c.env.DATABASE_URL);
    const owner = await sql`SELECT user_id FROM push_subscriptions WHERE endpoint = ${endpoint} LIMIT 1`;
    if (owner.length && String(owner[0].user_id) !== String(user.id)) {
        return c.json({ message: 'This push subscription is already linked to another account.' }, 409);
    }

    const saved = await sql`
        INSERT INTO push_subscriptions (user_id, endpoint, subscription, notify_messages, daily_listing_reminder, language)
        VALUES (${parseInt(String(user.id))}, ${endpoint}, ${JSON.stringify(subscription)}::jsonb, ${notifyMessages}, ${dailyListingReminder}, ${language})
        ON CONFLICT (endpoint) DO UPDATE SET
            subscription = EXCLUDED.subscription,
            notify_messages = EXCLUDED.notify_messages,
            daily_listing_reminder = EXCLUDED.daily_listing_reminder,
            language = EXCLUDED.language,
            updated_at = CURRENT_TIMESTAMP
        WHERE push_subscriptions.user_id = EXCLUDED.user_id
        RETURNING id
    `;
    if (!saved.length) return c.json({ message: 'This push subscription is already linked to another account.' }, 409);
    return c.json({ message: 'Notification preferences saved.' });
});

app.delete('/api/notifications/subscriptions', async (c) => {
    const user = c.get('user');
    const body = await c.req.json();
    const endpoint = typeof body?.endpoint === 'string' ? body.endpoint : '';
    if (endpoint.length > 2048 || !isAllowedPushEndpoint(endpoint)) {
        return c.json({ message: 'Invalid push subscription endpoint.' }, 400);
    }

    const sql = neon(c.env.DATABASE_URL);
    await sql`DELETE FROM push_subscriptions WHERE user_id = ${parseInt(String(user.id))} AND endpoint = ${endpoint}`;
    return c.json({ message: 'Notification subscription removed.' });
});

// --- CHAT ---
app.post('/api/conversations', async (c) => {
    try {
        const user = c.get('user');
        const body = await c.req.json();
        const { listingId } = body;
        
        if (!listingId) return c.json({ message: 'Listing ID is required' }, 400);

        const sql = neon(c.env.DATABASE_URL);
        const lId = parseInt(String(listingId));
        if (isNaN(lId)) return c.json({ message: 'Invalid Listing ID' }, 400);

        const listing = await sql`SELECT user_id FROM listings WHERE id = ${lId}`;
        if (!listing.length) return c.json({ message: 'Listing not found' }, 404);
        
        const sellerId = listing[0].user_id;
        const buyerId = parseInt(String(user.id));

        if (buyerId === sellerId) return c.json({ message: 'You cannot start a chat with yourself' }, 400);

        const existing = await sql`
            SELECT id FROM conversations 
            WHERE listing_id = ${lId} 
            AND buyer_id = ${buyerId} 
            AND seller_id = ${sellerId}
        `;
        
        if (existing.length) return c.json({ id: String(existing[0].id) });

        const res = await sql`
            INSERT INTO conversations (listing_id, buyer_id, seller_id) 
            VALUES (${lId}, ${buyerId}, ${sellerId}) 
            RETURNING id
        `;
        
        return c.json({ id: String(res[0].id) });
    } catch (e: any) {
        console.error("Conversation creation error:", e.message);
        return c.json({ message: e.message || 'Failed to create conversation' }, 500);
    }
});

app.get('/api/conversations', async (c) => {
    const user = c.get('user');
    const sql = neon(c.env.DATABASE_URL);
    const rows = await sql`
        SELECT c.id as conversation_id, c.listing_id, l.title as listing_title, l.image_url,
               CASE WHEN c.buyer_id = ${parseInt(user.id)} THEN c.seller_id ELSE c.buyer_id END as other_user_id,
               CASE WHEN c.buyer_id = ${parseInt(user.id)} THEN u_seller.name ELSE u_buyer.name END as other_user_name,
               CASE WHEN c.buyer_id = ${parseInt(user.id)} THEN u_seller.profile_image ELSE u_buyer.profile_image END as other_user_image,
               m.content as last_message, 
               COALESCE(m.created_at, c.created_at) as last_message_date,
               (SELECT COUNT(*) FROM messages WHERE conversation_id = c.id AND receiver_id = ${parseInt(user.id)} AND is_read = false) as unread_count
        FROM conversations c
        LEFT JOIN listings l ON c.listing_id = l.id
        LEFT JOIN users u_buyer ON c.buyer_id = u_buyer.id
        LEFT JOIN users u_seller ON c.seller_id = u_seller.id
        LEFT JOIN messages m ON c.id = m.conversation_id AND m.id = (SELECT MAX(id) FROM messages WHERE conversation_id = c.id)
        WHERE c.buyer_id = ${parseInt(user.id)} OR c.seller_id = ${parseInt(user.id)}
        ORDER BY last_message_date DESC NULLS LAST, c.id DESC
    `;
    return c.json(rows.map(r => ({ 
        conversationId: String(r.conversation_id), 
        listingId: String(r.listing_id), 
        listingTitle: r.listing_title || 'Unknown Listing', 
        listingImage: r.image_url ? r.image_url.split(',')[0] : '', 
        otherUserId: String(r.other_user_id), 
        otherUserName: r.other_user_name || 'Deleted User', 
        otherUserImage: r.other_user_image,
        lastMessage: r.last_message || '', 
        lastMessageDate: r.last_message_date || new Date(), 
        unreadCount: parseInt(r.unread_count) 
    })));
});

app.post('/api/conversations/:id/read', async (c, next) => {
    const user = c.get('user');
    const cid = c.req.param('id');
    const sql = neon(c.env.DATABASE_URL);
    await sql`UPDATE messages SET is_read = true WHERE conversation_id = ${parseInt(cid)} AND receiver_id = ${parseInt(user.id)}`;
    return c.json({ message: 'Marked as read' });
});

app.get('/api/conversations/:id/messages', async (c) => {
    const user = c.get('user');
    const cid = c.req.param('id');
    const sql = neon(c.env.DATABASE_URL);
    const conv = await sql`SELECT id FROM conversations WHERE id = ${parseInt(cid)} AND (buyer_id = ${parseInt(user.id)} OR seller_id = ${parseInt(user.id)})`;
    if (!conv.length) return c.json({ message: 'Not found' }, 404);
    
    await sql`UPDATE messages SET is_read = true WHERE conversation_id = ${parseInt(cid)} AND receiver_id = ${parseInt(user.id)}`;
    
    const rows = await sql`SELECT id, conversation_id, sender_id, receiver_id, content, created_at FROM messages WHERE conversation_id = ${parseInt(cid)} ORDER BY created_at ASC`;
    return c.json(rows.map(r => ({ ...r, id: String(r.id), conversation_id: String(r.conversation_id), sender_id: String(r.sender_id), receiver_id: String(r.receiver_id), timestamp: r.created_at })));
});

app.post('/api/messages', async (c) => {
    try {
        const user = c.get('user');
        const body = await c.req.json();
        const { conversationId, receiverId, content } = body;
        
        if (!conversationId || !receiverId || !content) {
            return c.json({ message: 'Missing required fields' }, 400);
        }

        const sql = neon(c.env.DATABASE_URL);
        const convId = parseInt(String(conversationId));
        const senderId = parseInt(String(user.id));
        const recvId = parseInt(String(receiverId));

        if (isNaN(convId) || isNaN(senderId) || isNaN(recvId)) {
            return c.json({ message: 'Invalid ID format' }, 400);
        }

        const convCheck = await sql`SELECT buyer_id, seller_id FROM conversations WHERE id = ${convId}`;
        if (!convCheck.length) return c.json({ message: 'Conversation not found' }, 404);
        if (convCheck[0].buyer_id !== senderId && convCheck[0].seller_id !== senderId) return c.json({ message: 'Unauthorized' }, 403);
        if ((senderId === convCheck[0].buyer_id && recvId !== convCheck[0].seller_id) || (senderId === convCheck[0].seller_id && recvId !== convCheck[0].buyer_id)) return c.json({ message: 'Invalid receiver' }, 400);

        const result = await sql`
            INSERT INTO messages (conversation_id, sender_id, receiver_id, content) 
            VALUES (${convId}, ${senderId}, ${recvId}, ${content}) 
            RETURNING id, created_at
        `;
        
        if (result.length === 0) throw new Error('Insert failed');

        c.executionCtx.waitUntil(
            sendPushToUser(c.env, recvId, 'notify_messages', language => ({
                title: language === 'am' ? 'አዲስ መልዕክት በቱምቢ' : 'New message on Tumbi',
                body: language === 'am'
                    ? `${user.name || 'Tumbi'} መልዕክት ልከዋል።`
                    : `${user.name || 'Someone'} sent you a message.`,
                url: `${SITE_ORIGIN}/?open=messages`,
                tag: `message-${convId}`
            })).catch(error => console.error('Failed to queue new-message push notification:', error))
        );

        return c.json({ 
            ...result[0], 
            id: String(result[0].id), 
            conversation_id: String(convId), 
            sender_id: String(senderId), 
            receiver_id: String(recvId), 
            content, 
            timestamp: result[0].created_at 
        });
    } catch (e: any) {
        console.error("Message send error:", e.message);
        return c.json({ message: e.message || 'Failed to send message' }, 500);
    }
});

app.post('/api/admin/post-all-listings', async (c) => {
    const user = c.get('user');
    if (!user.isAdmin) return c.json({ message: 'Not authorized' }, 403);
    
    const sql = neon(c.env.DATABASE_URL);
    const listings = await sql`
        SELECT l.*, u.name as "sellerName", u.company_name as "sellerCompanyName"
        FROM listings l
        JOIN users u ON l.user_id = u.id
        WHERE l.status = 'active' 
        ORDER BY l.created_at DESC
    `;
    
    for (const listing of listings) {
        const fullListing = { 
            ...listing, 
            imageUrls: listing.image_url ? listing.image_url.split(',') : [],
            sellerName: listing.sellerName,
            sellerCompanyName: listing.sellerCompanyName
        };
        c.executionCtx.waitUntil(postToTelegram(fullListing, c.env));
    }
    
    return c.json({ message: 'Posting all listings to Telegram in background' });
});

app.get('/:mainCategory/:subCategory/:slug', async (c) => {
    const mainCategory = c.req.param('mainCategory');
    const subCategory = c.req.param('subCategory');
    const slug = c.req.param('slug');
    const listingId = /^\d+$/.test(slug) ? Number(slug) : -1;
    const sql = neon(c.env.DATABASE_URL);
    const rows = await sql`
        SELECT l.*, u.name AS "sellerName", u.company_name AS "sellerCompanyName", u.is_verified AS "isVerified"
        FROM listings l
        LEFT JOIN users u ON l.user_id = u.id
        WHERE l.status = 'active' AND (l.share_slug = ${slug} OR l.id = ${listingId})
        LIMIT 1
    `;
    if (!rows.length) {
        return c.html(seoPage('Listing not found | Tumbi', 'This listing is no longer available.', `${SITE_ORIGIN}/${encodeURIComponent(mainCategory)}/${encodeURIComponent(subCategory)}/${encodeURIComponent(slug)}`, `<h1>Listing not found</h1><p>This listing may have been removed or is no longer active.</p><a class="button" href="${SITE_ORIGIN}/">Browse Tumbi</a>`, undefined, undefined, 'noindex,follow'), 404, {
            'Cache-Control': 'no-store'
        });
    }

    const listing = rows[0];
    const canonicalUrl = generateShareUrl(listing);
    const appUrl = canonicalUrl;
    const sellerName = listing.sellerCompanyName || listing.sellerName || 'Tumbi seller';
    const isService = String(listing.main_category || '').toLowerCase().includes('service');
    const description = String(listing.description || `${listing.title} available in ${listing.location || 'Ethiopia'}.`);
    const images = String(listing.image_url || '').split(',').map((url: string) => url.trim()).filter(Boolean);
    const price = Number(listing.price);
    const imageHtml = images[0] ? `<img src="${escapeHtml(images[0])}" alt="${escapeHtml(listing.title)}">` : '';
    const category = [listing.main_category, listing.sub_category].filter(Boolean).map(escapeHtml).join(' / ');
    const body = `<article class="card"><h1>${escapeHtml(listing.title)}</h1><div class="hero">${imageHtml}<div>
<p><strong>${Number.isFinite(price) && price > 0 ? `${escapeHtml(price.toLocaleString('en-ET'))} ETB${listing.unit ? ` / ${escapeHtml(listing.unit)}` : ''}` : 'Contact seller for price'}</strong></p>
<p>${escapeHtml(listing.location || 'Ethiopia')}</p><p>Seller: ${listing.user_id ? `<a href="${SITE_ORIGIN}/seller/${encodeURIComponent(String(listing.user_id))}">${escapeHtml(sellerName)}</a>` : escapeHtml(sellerName)}${listing.isVerified ? ' · Verified seller' : ''}</p>
<p class="muted">${category}</p><a class="button" href="${appUrl}">View listing and contact seller on Tumbi</a></div></div>
<h2>About this ${isService ? 'service' : 'listing'}</h2><p>${escapeHtml(description)}</p></article>
<p><a href="${SITE_ORIGIN}/">Browse construction materials, services, tools, equipment and rentals on Tumbi.</a></p>`;
    const structuredData = isService || (Number.isFinite(price) && price > 0) ? {
        '@context': 'https://schema.org',
        '@type': isService ? 'Service' : 'Product',
        name: listing.title,
        description,
        category: listing.sub_category || listing.main_category || undefined,
        image: images,
        url: canonicalUrl,
        ...(isService ? {
            provider: { '@type': listing.sellerCompanyName ? 'Organization' : 'Person', name: sellerName }
        } : Number.isFinite(price) && price > 0 ? {
            offers: {
                '@type': 'Offer',
                price,
                priceCurrency: 'ETB',
                availability: 'https://schema.org/InStock',
                url: canonicalUrl,
                seller: { '@type': listing.sellerCompanyName ? 'Organization' : 'Person', name: sellerName }
            }
        } : {})
    } : undefined;
    return c.html(seoPage(`${listing.title} | Tumbi`, description, canonicalUrl, body, images[0], structuredData), 200, {
        'Cache-Control': 'public, max-age=300, s-maxage=300'
    });
});

const isLocal = true; // Temporary flag for local dev check in onError

const DAILY_REMINDER_CRON = '0 6 * * *';

async function sendDailyListingReminders(env: Bindings): Promise<void> {
    if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) {
        console.error('Daily listing reminders skipped: VAPID keys or subject are not configured.');
        return;
    }

    const sql = neon(env.DATABASE_URL);
    const subscriptions = await sql`
        SELECT id, endpoint, subscription, language
        FROM push_subscriptions
        WHERE daily_listing_reminder = TRUE
    ` as PushSubscriptionRow[];
    if (!subscriptions.length) return;

    const listingCount = await sql`
        SELECT COUNT(*) AS count
        FROM listings
        WHERE status = 'active' AND created_at >= NOW() - INTERVAL '24 hours'
    `;
    const recentCount = Number(listingCount[0]?.count || 0);

    for (let index = 0; index < subscriptions.length; index += 25) {
        const batch = subscriptions.slice(index, index + 25);
        await Promise.all(batch.map(row => sendPush(env, row, {
            title: row.language === 'am' ? 'አዳዲስ ዝርዝሮች በቱምቢ' : 'Recent listings on Tumbi',
            body: row.language === 'am'
                ? recentCount > 0
                    ? `ባለፉት 24 ሰዓታት ${recentCount} አዳዲስ ማስታወቂያዎች ተጨምረዋል።`
                    : 'ዛሬ በቱምቢ ያሉትን አዳዲስ ዝርዝሮች ይመልከቱ።'
                : recentCount > 0
                    ? `${recentCount} new listings were added in the past 24 hours.`
                    : 'See the latest tools, materials, and services on Tumbi.',
            url: `${SITE_ORIGIN}/?open=recent`,
            tag: 'daily-recent-listings'
        })));
    }
}

async function runDailyDatabaseBackup(env: Bindings): Promise<void> {
    console.log('Starting daily database backup...');
    
    try {
        const sql = neon(env.DATABASE_URL);
        
        const users = await sql`SELECT id, name, company_name, email, phone, location, profile_image, is_verified, is_admin, created_at FROM users`;
        const listings = await sql`SELECT id, user_id, title, description, price, unit, location, contact_phone, main_category, sub_category, image_url, status, views, share_slug, created_at FROM listings`;
        const conversations = await sql`SELECT id, listing_id, buyer_id, seller_id, created_at FROM conversations`;
        const messages = await sql`SELECT id, conversation_id, sender_id, receiver_id, content, is_read, created_at FROM messages`;
        const saved_listings = await sql`SELECT user_id, listing_id, created_at FROM saved_listings`;
        
        const backupData = {
            users,
            listings,
            conversations,
            messages,
            saved_listings,
            timestamp: new Date().toISOString()
        };
        
        const backupJson = JSON.stringify(backupData, null, 2);
        const backupKey = `backup-${new Date().toISOString().split('T')[0]}.json`;
        
        await env.R2_BUCKET.put(backupKey, backupJson, {
            httpMetadata: { contentType: 'application/json' }
        });
        
        console.log(`✅ Daily backup completed: ${backupKey}`);
    } catch (error) {
        console.error('❌ Daily backup failed:', error);
    }
}

export default {
    fetch: app.fetch,
    async scheduled(event: ScheduledEvent, env: Bindings, _ctx: ExecutionContext) {
        if (event.cron === DAILY_REMINDER_CRON) {
            try {
                await sendDailyListingReminders(env);
            } catch (error) {
                console.error('Daily listing reminders failed:', error);
            }
            try {
                await ingestTelegramTenderPosts(env.ARTICLES_BUCKET, env.GEMINI_API_KEY, parseNewsMarkdown);
            } catch (error) {
                console.error('Daily Telegram tender ingestion failed:', error);
            }
            return;
        }
        await runDailyDatabaseBackup(env);
    }
};
