CREATE INDEX IF NOT EXISTS quran_progress_date_student_type_idx
    ON medrese.quran_progress(progress_date, student_id, progress_type);
