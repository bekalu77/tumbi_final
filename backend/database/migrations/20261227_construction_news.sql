BEGIN;

CREATE TABLE IF NOT EXISTS news_articles (
    id BIGSERIAL PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    author TEXT NOT NULL DEFAULT 'Tumbi',
    published_at DATE NOT NULL,
    object_key TEXT NOT NULL UNIQUE CHECK (object_key LIKE 'news/%'),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_news_articles_published
    ON news_articles (published_at DESC, created_at DESC, id DESC);

COMMIT;
