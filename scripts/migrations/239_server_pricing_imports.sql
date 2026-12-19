CREATE TABLE server_price_sources (
  id SERIAL PRIMARY KEY,
  provider_id INTEGER NOT NULL REFERENCES server_providers(id),
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 200),
  adapter TEXT NOT NULL CHECK (adapter IN ('normalized_json', 'mapped_json')),
  endpoint_url TEXT NOT NULL,
  pricing_url TEXT NOT NULL,
  credential_env TEXT,
  auth_header TEXT NOT NULL DEFAULT 'bearer' CHECK (auth_header IN ('bearer', 'x-api-key')),
  adapter_config JSONB NOT NULL DEFAULT '{}',
  enabled BOOLEAN NOT NULL DEFAULT false,
  auto_apply BOOLEAN NOT NULL DEFAULT false,
  notify_email BOOLEAN NOT NULL DEFAULT false,
  interval_minutes INTEGER NOT NULL DEFAULT 1440 CHECK (interval_minutes BETWEEN 5 AND 10080),
  fresh_minutes INTEGER NOT NULL DEFAULT 2880,
  expiry_minutes INTEGER NOT NULL DEFAULT 10080,
  max_change_percent INTEGER NOT NULL DEFAULT 20 CHECK (max_change_percent BETWEEN 0 AND 50),
  next_run_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_success_at TIMESTAMPTZ,
  failure_count INTEGER NOT NULL DEFAULT 0 CHECK (failure_count >= 0),
  alert_generation INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (fresh_minutes >= interval_minutes + 5 AND fresh_minutes <= 20160),
  CHECK (expiry_minutes > fresh_minutes AND expiry_minutes <= 43200)
);

CREATE TABLE server_import_runs (
  id BIGSERIAL PRIMARY KEY,
  source_id INTEGER NOT NULL REFERENCES server_price_sources(id),
  source_version INTEGER NOT NULL,
  preview BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'retry', 'succeeded', 'failed', 'cancelled')),
  attempt_count INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  lease_token TEXT,
  lease_expires_at TIMESTAMPTZ,
  fetched_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  item_count INTEGER NOT NULL DEFAULT 0,
  applied_count INTEGER NOT NULL DEFAULT 0,
  review_count INTEGER NOT NULL DEFAULT 0,
  error_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX server_one_active_import ON server_import_runs(source_id)
  WHERE status IN ('queued', 'running', 'retry');
CREATE INDEX server_due_imports ON server_import_runs(next_attempt_at, id)
  WHERE status IN ('queued', 'running', 'retry');

CREATE TABLE server_offer_import_links (
  id SERIAL PRIMARY KEY,
  source_id INTEGER NOT NULL REFERENCES server_price_sources(id),
  external_id TEXT NOT NULL CHECK (length(external_id) BETWEEN 1 AND 200),
  offer_id INTEGER NOT NULL UNIQUE REFERENCES server_offers(id),
  enabled BOOLEAN NOT NULL DEFAULT true,
  auto_update BOOLEAN NOT NULL DEFAULT false,
  manual_paused_at TIMESTAMPTZ,
  missing_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(source_id, external_id)
);

CREATE TABLE server_import_candidates (
  id BIGSERIAL PRIMARY KEY,
  source_id INTEGER NOT NULL REFERENCES server_price_sources(id),
  run_id BIGINT NOT NULL REFERENCES server_import_runs(id),
  source_version INTEGER NOT NULL,
  external_id TEXT NOT NULL,
  offer_id INTEGER REFERENCES server_offers(id),
  base_version INTEGER,
  kind TEXT NOT NULL CHECK (kind IN ('price', 'missing')),
  payload JSONB,
  before_pricing JSONB,
  reasons JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'applied', 'rejected', 'superseded', 'conflict')),
  fetched_at TIMESTAMPTZ NOT NULL,
  decided_at TIMESTAMPTZ,
  decided_by TEXT,
  decision_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(run_id, external_id)
);
CREATE INDEX server_pending_candidates ON server_import_candidates(source_id, id DESC) WHERE status = 'pending';

ALTER TABLE server_price_observations
  ADD COLUMN origin TEXT NOT NULL DEFAULT 'manual' CHECK (origin IN ('manual', 'import')),
  ADD COLUMN import_source_id INTEGER REFERENCES server_price_sources(id),
  ADD COLUMN import_run_id BIGINT REFERENCES server_import_runs(id),
  ADD COLUMN fresh_until TIMESTAMPTZ,
  ADD COLUMN expires_at TIMESTAMPTZ,
  ADD CONSTRAINT server_import_observation_policy CHECK (
    (origin = 'manual' AND import_source_id IS NULL AND import_run_id IS NULL AND fresh_until IS NULL AND expires_at IS NULL)
    OR (origin = 'import' AND import_source_id IS NOT NULL AND import_run_id IS NOT NULL
      AND verified_at IS NOT NULL AND fresh_until IS NOT NULL AND expires_at IS NOT NULL
      AND fresh_until > verified_at AND expires_at > fresh_until)
  );
CREATE UNIQUE INDEX server_import_observation_once ON server_price_observations(import_run_id, offer_id) WHERE import_run_id IS NOT NULL;

CREATE FUNCTION server_pause_import_on_manual_price() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.origin = 'manual' THEN
    UPDATE server_offer_import_links SET auto_update = false, manual_paused_at = now(), updated_at = now()
      WHERE offer_id = NEW.offer_id AND auto_update = true;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER server_manual_price_protection AFTER INSERT ON server_price_observations
  FOR EACH ROW EXECUTE FUNCTION server_pause_import_on_manual_price();

CREATE TABLE server_import_scheduler_state (
  singleton BOOLEAN PRIMARY KEY DEFAULT true CHECK (singleton),
  last_tick_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE server_import_config_audit (
  id BIGSERIAL PRIMARY KEY,
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  source_id INTEGER REFERENCES server_price_sources(id),
  details JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE server_import_alert_states (
  source_id INTEGER NOT NULL REFERENCES server_price_sources(id),
  category TEXT NOT NULL CHECK (category IN ('failure', 'overdue', 'expired', 'scheduler')),
  active BOOLEAN NOT NULL DEFAULT false,
  generation INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(source_id, category)
);
