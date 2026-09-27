-- Private application data. Access is through the authenticated owner-only backend API.
-- Use the account id as the key; uploaded names and paths are never retained.
CREATE TABLE medrese.teacher_avatars (
    teacher_id BIGINT PRIMARY KEY REFERENCES medrese.users(id) ON DELETE CASCADE,
    image_data BYTEA NOT NULL CHECK (octet_length(image_data) BETWEEN 1 AND 2097152),
    content_type VARCHAR(32) NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png')),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

REVOKE ALL ON medrese.teacher_avatars FROM PUBLIC;
ALTER TABLE medrese.teacher_avatars ENABLE ROW LEVEL SECURITY;
-- No Data API policies: the JDBC schema owner performs all access after Spring authorization.
