ALTER TABLE medrese.quran_progress
    ADD COLUMN page_numbers VARCHAR(2415);

ALTER TABLE medrese.quran_progress
    ADD COLUMN submitted_page_count NUMERIC(4, 1);

ALTER TABLE medrese.quran_progress
    ADD COLUMN whole_surah BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE medrese.quran_progress
    ADD CONSTRAINT quran_progress_submitted_page_count CHECK (
        submitted_page_count IS NULL OR (
            submitted_page_count BETWEEN 0.5 AND 604
            AND submitted_page_count * 2 = FLOOR(submitted_page_count * 2)
        )
    );

ALTER TABLE medrese.quran_progress
    ADD CONSTRAINT quran_progress_whole_surah CHECK (
        NOT whole_surah OR (
            page_numbers IS NULL AND page_from IS NULL AND page_to IS NULL AND juz IS NULL
        )
    );
