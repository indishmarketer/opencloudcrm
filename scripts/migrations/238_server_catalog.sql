-- Independent manual catalog for VPS and GPU research.
CREATE TABLE server_providers (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 200),
  slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  website_url TEXT,
  affiliate_url TEXT,
  affiliate_approved BOOLEAN NOT NULL DEFAULT false,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (status <> 'published' OR (affiliate_approved AND affiliate_url IS NOT NULL AND website_url IS NOT NULL))
);

CREATE TABLE server_plans (
  id SERIAL PRIMARY KEY,
  provider_id INTEGER NOT NULL REFERENCES server_providers(id),
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 200),
  slug TEXT NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  category TEXT NOT NULL CHECK (category IN ('vps', 'gpu')),
  description TEXT NOT NULL DEFAULT '',
  vcpu INTEGER CHECK (vcpu BETWEEN 1 AND 100000),
  ram_gb NUMERIC(12,3) CHECK (ram_gb > 0),
  storage_gb NUMERIC(12,3) CHECK (storage_gb > 0),
  storage_type TEXT NOT NULL DEFAULT 'unknown' CHECK (storage_type IN ('unknown', 'ssd', 'nvme', 'hdd')),
  architecture TEXT NOT NULL DEFAULT 'unknown' CHECK (architecture IN ('unknown', 'x86_64', 'arm64')),
  cpu_allocation TEXT NOT NULL DEFAULT 'unknown' CHECK (cpu_allocation IN ('unknown', 'shared', 'dedicated')),
  management TEXT NOT NULL DEFAULT 'unknown' CHECK (management IN ('unknown', 'self_managed', 'managed')),
  gpu_model TEXT,
  gpu_count INTEGER CHECK (gpu_count BETWEEN 1 AND 10000),
  vram_gb NUMERIC(12,3) CHECK (vram_gb > 0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (provider_id, slug),
  CHECK (category = 'gpu' OR (gpu_model IS NULL AND gpu_count IS NULL AND vram_gb IS NULL)),
  CHECK (status <> 'published' OR (vcpu IS NOT NULL AND ram_gb IS NOT NULL AND storage_gb IS NOT NULL)),
  CHECK (status <> 'published' OR category <> 'gpu' OR (gpu_model IS NOT NULL AND gpu_count IS NOT NULL AND vram_gb IS NOT NULL))
);

CREATE TABLE server_offers (
  id SERIAL PRIMARY KEY,
  plan_id INTEGER NOT NULL REFERENCES server_plans(id),
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 200),
  region TEXT NOT NULL CHECK (length(trim(region)) BETWEEN 1 AND 160),
  country_code TEXT CHECK (country_code ~ '^[A-Z]{2}$'),
  rental_type TEXT NOT NULL DEFAULT 'on_demand' CHECK (rental_type IN ('on_demand', 'interruptible')),
  availability TEXT NOT NULL DEFAULT 'unknown' CHECK (availability IN ('unknown', 'available', 'unavailable')),
  availability_checked_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  current_price_id BIGINT,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE server_price_observations (
  id BIGSERIAL PRIMARY KEY,
  offer_id INTEGER NOT NULL REFERENCES server_offers(id),
  pricing JSONB NOT NULL CHECK (jsonb_typeof(pricing) = 'object' AND pricing ? 'schema_version' AND pricing->>'schema_version' = '1'),
  source_url TEXT,
  source_note TEXT NOT NULL DEFAULT '',
  verified_at TIMESTAMPTZ,
  verified_by TEXT,
  verification_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (offer_id, id),
  CHECK ((verified_at IS NULL AND verified_by IS NULL) OR
         (verified_at IS NOT NULL AND verified_by IS NOT NULL AND source_url IS NOT NULL AND length(trim(verification_note)) > 0))
);

ALTER TABLE server_offers ADD CONSTRAINT server_offer_current_price_fk
  FOREIGN KEY (id, current_price_id) REFERENCES server_price_observations(offer_id, id);

CREATE TABLE server_audit_events (
  id BIGSERIAL PRIMARY KEY,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('providers', 'plans', 'offers')),
  entity_id INTEGER NOT NULL,
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('created', 'updated', 'verified')),
  before_data JSONB,
  after_data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX server_plans_provider_idx ON server_plans(provider_id);
CREATE INDEX server_plans_category_status_idx ON server_plans(category, status);
CREATE INDEX server_offers_plan_idx ON server_offers(plan_id);
CREATE INDEX server_offers_status_idx ON server_offers(status);
CREATE INDEX server_prices_history_idx ON server_price_observations(offer_id, created_at DESC, id DESC);
CREATE INDEX server_audit_entity_idx ON server_audit_events(entity_type, entity_id, id DESC);
