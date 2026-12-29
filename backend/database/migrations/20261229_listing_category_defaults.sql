BEGIN;

UPDATE listings
SET main_category = CASE
        WHEN main_category IS NULL OR BTRIM(main_category) = '' THEN 'other'
        ELSE main_category
    END,
    sub_category = CASE
        WHEN main_category IS NULL OR BTRIM(main_category) = ''
            OR sub_category IS NULL OR BTRIM(sub_category) = ''
        THEN CASE
            WHEN main_category IS NULL OR BTRIM(main_category) = '' THEN 'misc'
            ELSE 'other'
        END
        ELSE sub_category
    END
WHERE main_category IS NULL OR BTRIM(main_category) = ''
   OR sub_category IS NULL OR BTRIM(sub_category) = '';

ALTER TABLE listings
    ALTER COLUMN main_category SET DEFAULT 'other',
    ALTER COLUMN main_category SET NOT NULL,
    ALTER COLUMN sub_category SET DEFAULT 'misc',
    ALTER COLUMN sub_category SET NOT NULL;

COMMIT;
