ALTER TABLE medrese.users ADD COLUMN recovery_email VARCHAR(255);
ALTER TABLE medrese.users ADD COLUMN recovery_phone VARCHAR(20);

-- Existing email logins can receive a proof-of-possession reset link.
UPDATE medrese.users SET recovery_email = LOWER(email) WHERE POSITION('@' IN email) > 1;
CREATE UNIQUE INDEX users_recovery_email_idx ON medrese.users (recovery_email);
CREATE UNIQUE INDEX users_recovery_phone_idx ON medrese.users (recovery_phone);

CREATE TABLE medrese.password_reset_tokens (
    token_hash VARCHAR(64) PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES medrese.users(id) ON DELETE CASCADE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    consumed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX password_reset_tokens_user_idx ON medrese.password_reset_tokens (user_id);
CREATE INDEX password_reset_tokens_expiry_idx ON medrese.password_reset_tokens (expires_at);

-- Shared limits survive container restarts and cannot be bypassed by load balancing.
CREATE TABLE medrese.auth_rate_limits (
    key_hash VARCHAR(64) PRIMARY KEY,
    hit_count INTEGER NOT NULL,
    expires_at BIGINT NOT NULL
);
CREATE INDEX auth_rate_limits_expiry_idx ON medrese.auth_rate_limits (expires_at);
