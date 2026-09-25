ALTER TABLE medrese.student_profiles
    ADD COLUMN IF NOT EXISTS reinforced_juz INTEGER NOT NULL DEFAULT 0 CHECK (reinforced_juz BETWEEN 0 AND 30),
    ADD COLUMN IF NOT EXISTS needs_revision_juz INTEGER NOT NULL DEFAULT 0 CHECK (needs_revision_juz BETWEEN 0 AND 30),
    ADD COLUMN IF NOT EXISTS target_years INTEGER CHECK (target_years BETWEEN 1 AND 20),
    ADD COLUMN IF NOT EXISTS photo_data BYTEA,
    ADD COLUMN IF NOT EXISTS photo_content_type VARCHAR(100);

ALTER TABLE medrese.student_profiles
    DROP CONSTRAINT IF EXISTS student_profiles_juz_breakdown_check;

ALTER TABLE medrese.student_profiles
    ADD CONSTRAINT student_profiles_juz_breakdown_check
    CHECK (reinforced_juz + needs_revision_juz <= memorized_juz);
