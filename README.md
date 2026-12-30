# Tumbi Construction Marketplace

This project is a web application for a construction marketplace called Tumbi.

## Project Architecture

This project has been updated to a modern, serverless architecture:

- **Frontend:** A React-based single-page application, deployed to **Vercel**.
- **Backend:** A serverless API built with Hono and running on **Cloudflare Workers**.
- **Database:** A serverless PostgreSQL database hosted on **Neon**.
- **Media Storage:** Media uploads are handled by **Cloudflare R2**.

## Deployment

Your project is now configured for a streamlined, two-step deployment.

### 1. Backend Deployment (Cloudflare)

Your backend deployment is now automated. Your secrets are stored in the `backend/wrangler.toml` file, which is ignored by Git.

1.  **Navigate to the backend directory:**

    ```bash
    cd backend
    ```

2.  **Install Dependencies (if you haven't already):**

    ```bash
    npm install
    ```

3.  **Deploy:**

    ```bash
    npm run deploy
    ```
    *This single command will now build, upload, and set the secrets for your worker.*

### 2. Frontend Deployment (Vercel)

Once the backend is live, deploy your frontend.

1.  **Commit and Push to GitHub:** Make sure all your latest code is committed and pushed to your GitHub repository.

    ```bash
    git add .
    git commit -m "Prepare for frontend deployment"
    git push
    ```

2.  **Configure Vercel:**
    *   Connect your GitHub repository to a new Vercel project.
    *   Vercel will automatically detect your Vite project.

3.  **Add Environment Variable:**
    *   In your Vercel project settings, go to **Settings > Environment Variables**.
    *   Add: `VITE_API_URL` = The URL of your live Cloudflare Worker (e.g., `https://tumbi-backend.bekalu77.workers.dev`).

4.  **Deploy.**

Your site will now be live and fully functional.

### Sponsor ad management

Before deploying the backend, run `backend/database/migrations/20261227_sponsor_ads.sql` once against the Neon database. It creates the sponsor-ad table and seeds the current Tumbi address announcement. Admins can then open **Profile → Manage sponsor ads** to create, edit, activate, deactivate, and delete ads. Uploaded images are stored in the Cloudflare R2 `ads/` prefix.

### Tenders and Articles

The public feed and admin upload page read and write Markdown objects in the Cloudflare R2 `tumbi-assets` bucket under `articles/`. The backend uses the separate `ARTICLES_BUCKET` binding in `backend/wrangler.toml`, so marketplace images and ads continue using the existing `tumbiapp` bucket. Bind `ARTICLES_BUCKET` to `tumbi-assets` in the same Cloudflare account before deploying the Worker. No database migration is needed for this R2-backed feed.

Each `.md` object must begin with YAML front matter containing `title`, `date` (`YYYY-MM-DD`), and `summary`; `author`, `image`, and `type` are optional. Set `image` to an absolute HTTPS URL for the article’s social preview image, or omit it to use the first embedded Markdown image. Set `type: tender` or `type: news` to categorize it as a tender or news item. Missing or any other `type` value defaults to `article`, so existing Markdown files remain articles. The news page has an **All / Articles / News / Tenders** filter. See [content/news/sample-tender.md](./content/news/sample-tender.md) for a sample; it is a template and is not published unless uploaded. Admins can upload a valid file from **Profile → Manage tenders and articles**; the file is stored in `articles/`. Markdown is rendered without enabling raw HTML, and uploads are limited to 1 MB.

The daily Cloudflare Worker job also checks the public Telegram channel `@constructiontenders`, summarizes new tender posts with Gemini, and publishes valid, non-expired tenders to `articles/`. On its first run it records the latest channel post as a starting point and does not import historical posts. It stores its cursor separately in the R2 bucket at `automation/telegram-constructiontenders.json`; the same Telegram post is not processed twice, and repeated tenders with the same reference/title update the existing automated article. It processes up to 10 new posts per run and skips posts more than 30 days old. To enable it, add a Gemini API key as a Worker secret and deploy the backend:

```bash
npx wrangler secret put GEMINI_API_KEY --config backend/wrangler.toml
npm run deploy:backend
```

The existing daily cron runs at 06:00 UTC (9:00 AM Ethiopia time). The Telegram channel is read from its public web preview; no Telegram bot access to that channel is required. Gemini API quota or charges may apply. AI-generated tender details can be wrong or become outdated, so bidders should verify the source post and official procurement documents before acting. Check Cloudflare Worker logs for fetch, summarization, or publishing errors.

### PWA installation

The app serves its 192×192 and 512×512 install icons from `public/assets/`, referenced by `public/manifest.webmanifest`. The install banner uses the browser's native install prompt when available and otherwise shows browser-specific Add to Home Screen/Install instructions. PWA installation depends on HTTPS and support in the user's browser; browsers may label the install option differently.

### PWA push notifications

Run `backend/database/migrations/20261227_push_notifications.sql` once against Neon, then configure Web Push credentials in Cloudflare. Generate one VAPID key pair with `npx web-push generate-vapid-keys --json`; keep the private key secret and reuse the same pair across deployments so existing subscriptions continue working.

From the repository root, add the generated keys as Worker secrets (Wrangler will prompt for each value):

```bash
npx wrangler secret put VAPID_PUBLIC_KEY --config backend/wrangler.toml
npx wrangler secret put VAPID_PRIVATE_KEY --config backend/wrangler.toml
```

`VAPID_SUBJECT` is set to the Tumbi site URL in `backend/wrangler.toml`. Deploy the backend after the migration and secrets are in place. The configured Worker cron sends listing reminders daily at 06:00 UTC (9:00 AM Ethiopia time).

After sign-in, the app prompts users to enable both message alerts and the daily recent-listing reminder if either is off. Users must tap **Enable both** and allow notifications in the browser; browsers do not permit sites to grant notification permission silently. The prompt can be dismissed for the current visit and appears again on the next app load until both alerts are enabled. Users can also manage the alerts separately under **Profile → Push notification settings**. Push requires HTTPS, a supported browser, and permission; iOS support requires an installed PWA on iOS 16.4 or later.

### Search engine indexing

The site publishes a dynamic sitemap at `https://www.tumbi.com.et/sitemap.xml`, including active listing and seller pages, and references it from `robots.txt`. After deploying both the frontend and backend, submit that sitemap URL in Google Search Console and Bing Webmaster Tools. Listing and seller pages expose crawlable page content and structured data; indexing and ranking remain controlled by each search engine.

Legacy `?listing=` and `/listing(s)/:slug` URLs redirect to their clean category URLs, while `?seller=` redirects to `/seller/:id`. Listing cards expose crawlable links to the clean URLs, and the sitemap excludes query URLs and the Merchant Center feed.

Before deploying the backend category validation, run `backend/database/migrations/20261229_listing_category_defaults.sql` once against Neon. It assigns `other/misc` to existing listings missing either category and prevents future database rows from omitting them. Product structured data is emitted only when a listing has a positive price; seller pages link to their listings without duplicating incomplete Product markup. Submit the sitemap in Search Console and request indexing for priority listing URLs; Google does not guarantee indexing or search placement.

## Local Development

- **Backend:** `cd backend`, run `npm install`, then `npm run dev`.
- **Frontend:** From the root directory, run `npm install`, then `npm run dev`.
