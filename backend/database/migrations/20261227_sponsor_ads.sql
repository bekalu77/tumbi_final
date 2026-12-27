BEGIN;

CREATE TABLE IF NOT EXISTS sponsor_ads (
    id SERIAL PRIMARY KEY,
    title VARCHAR(160) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL,
    image_key TEXT,
    sponsor_url TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_sponsor_ads_active_created
    ON sponsor_ads (is_active, created_at DESC);

INSERT INTO sponsor_ads (title, description, image_url, sponsor_url, is_active)
SELECT
    'We are moving from Tumbi.app to Tumbi.com.et',
    'Tumbi is moving from tumbi.app to tumbi.com.et. Your listings, sellers, and marketplace are staying with us at our new address.',
    'https://img.magnific.com/free-vector/relocation-service-isometric-banner-set-with-moving-company-relocating-people-isolated-vector-illustration_1284-83278.jpg?semt=ais_hybrid&w=740&q=80',
    'https://www.tumbi.com.et/',
    TRUE
WHERE NOT EXISTS (SELECT 1 FROM sponsor_ads);

COMMIT;
