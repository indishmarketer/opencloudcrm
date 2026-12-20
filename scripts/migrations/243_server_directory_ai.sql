CREATE TABLE server_ai_sessions (hash TEXT PRIMARY KEY, expires_at TIMESTAMPTZ NOT NULL);
CREATE TABLE server_ai_tokens (hash TEXT PRIMARY KEY, expires_at TIMESTAMPTZ NOT NULL);
CREATE TABLE server_ai_usage (bucket TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at TIMESTAMPTZ NOT NULL);
CREATE TABLE server_ai_cache (key TEXT PRIMARY KEY, ids JSONB, status TEXT NOT NULL CHECK(status IN ('pending','ready')), expires_at TIMESTAMPTZ NOT NULL);
CREATE TABLE server_ai_health (provider TEXT PRIMARY KEY, cooldown_until TIMESTAMPTZ NOT NULL);
CREATE TABLE server_ai_settings_audit (id BIGSERIAL PRIMARY KEY, settings JSONB NOT NULL, actor TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE INDEX server_ai_cache_expiry ON server_ai_cache(expires_at);
CREATE INDEX server_ai_usage_expiry ON server_ai_usage(expires_at);
