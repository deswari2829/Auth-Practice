CREATE INDEX idx_email_verification_tokens_user_id
ON email_verification_tokens(user_id);

CREATE INDEX idx_password_reset_tokens_user_id
ON password_reset_tokens(user_id);

CREATE INDEX idx_sessions_user_id
ON sessions(user_id);