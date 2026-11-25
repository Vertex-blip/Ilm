-- Removing a teacher account must not remove the student's learning records.
-- An empty author identifies historical work whose account was removed.
ALTER TABLE medrese.daily_lessons
    ALTER COLUMN recorded_by DROP NOT NULL,
    DROP CONSTRAINT daily_lessons_recorded_by_fkey,
    ADD CONSTRAINT daily_lessons_recorded_by_fkey
        FOREIGN KEY (recorded_by) REFERENCES medrese.users(id) ON DELETE SET NULL;

ALTER TABLE medrese.quran_progress
    ALTER COLUMN recorded_by DROP NOT NULL,
    DROP CONSTRAINT quran_progress_recorded_by_fkey,
    ADD CONSTRAINT quran_progress_recorded_by_fkey
        FOREIGN KEY (recorded_by) REFERENCES medrese.users(id) ON DELETE SET NULL;

ALTER TABLE medrese.student_tasks
    ALTER COLUMN assigned_by DROP NOT NULL,
    DROP CONSTRAINT student_tasks_assigned_by_fkey,
    ADD CONSTRAINT student_tasks_assigned_by_fkey
        FOREIGN KEY (assigned_by) REFERENCES medrese.users(id) ON DELETE SET NULL;

ALTER TABLE medrese.teacher_notes
    ALTER COLUMN author_id DROP NOT NULL,
    DROP CONSTRAINT teacher_notes_author_id_fkey,
    ADD CONSTRAINT teacher_notes_author_id_fkey
        FOREIGN KEY (author_id) REFERENCES medrese.users(id) ON DELETE SET NULL;

ALTER TABLE medrese.study_plans
    ALTER COLUMN created_by DROP NOT NULL,
    DROP CONSTRAINT study_plans_created_by_fkey,
    ADD CONSTRAINT study_plans_created_by_fkey
        FOREIGN KEY (created_by) REFERENCES medrese.users(id) ON DELETE SET NULL;

ALTER TABLE medrese.ai_action_audit
    ALTER COLUMN actor_id DROP NOT NULL,
    DROP CONSTRAINT ai_action_audit_actor_id_fkey,
    ADD CONSTRAINT ai_action_audit_actor_id_fkey
        FOREIGN KEY (actor_id) REFERENCES medrese.users(id) ON DELETE SET NULL;

ALTER TABLE medrese.audit_logs
    DROP CONSTRAINT audit_logs_actor_id_fkey,
    ADD CONSTRAINT audit_logs_actor_id_fkey
        FOREIGN KEY (actor_id) REFERENCES medrese.users(id) ON DELETE SET NULL;
