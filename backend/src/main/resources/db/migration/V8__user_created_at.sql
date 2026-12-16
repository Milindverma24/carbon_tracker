-- When each account was created. Also lets the demo cleanup find demo accounts older than a day.
ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;
CREATE INDEX IF NOT EXISTS idx_users_provider_created_at ON users(provider, created_at);
