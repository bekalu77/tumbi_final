BEGIN;

CREATE TABLE IF NOT EXISTS push_subscriptions (
    id BIGSERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    endpoint TEXT NOT NULL UNIQUE,
    subscription JSONB NOT NULL,
    notify_messages BOOLEAN NOT NULL DEFAULT FALSE,
    daily_listing_reminder BOOLEAN NOT NULL DEFAULT FALSE,
    language VARCHAR(2) NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'am')),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user
    ON push_subscriptions (user_id);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_daily_reminders
    ON push_subscriptions (daily_listing_reminder)
    WHERE daily_listing_reminder = TRUE;

COMMIT;
