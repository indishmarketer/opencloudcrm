-- Editorial products are browsable independently of regional price observations.
ALTER TABLE server_providers ADD COLUMN content JSONB NOT NULL DEFAULT '{}';
ALTER TABLE server_plans ADD COLUMN content JSONB NOT NULL DEFAULT '{}';
ALTER TABLE server_plans DROP CONSTRAINT server_plans_category_check;
ALTER TABLE server_plans ADD CONSTRAINT server_plans_category_check CHECK (category IN ('vps','gpu','cloud'));
DO $$ DECLARE item RECORD; BEGIN
  FOR item IN SELECT conname FROM pg_constraint WHERE conrelid='server_plans'::regclass AND contype='c' AND pg_get_constraintdef(oid) LIKE '%status%' LOOP
    EXECUTE format('ALTER TABLE server_plans DROP CONSTRAINT %I', item.conname);
  END LOOP;
END $$;
ALTER TABLE server_plans ADD CONSTRAINT server_plan_status CHECK(status IN ('draft','published','archived'));

CREATE TABLE server_directory_documents (
  plan_id INTEGER PRIMARY KEY REFERENCES server_plans(id),
  document JSONB NOT NULL,
  search_vector TSVECTOR NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX server_directory_document_search ON server_directory_documents USING GIN(search_vector);
CREATE TABLE server_directory_version (id INTEGER PRIMARY KEY CHECK(id=1), version BIGINT NOT NULL DEFAULT 1);
INSERT INTO server_directory_version(id) VALUES(1);

CREATE FUNCTION refresh_server_directory_product(product_id INTEGER) RETURNS void LANGUAGE plpgsql AS $$
DECLARE doc JSONB;
BEGIN
  SELECT jsonb_build_object('id', p.id, 'name', p.name, 'slug', p.slug,
    'provider_id', v.id, 'provider_name', v.name, 'provider_slug', v.slug,
    'logo_url', v.logo_url, 'category', p.category,
    'summary', left(coalesce(nullif(p.content->>'summary',''),p.description),400),
    'aliases', p.search_keywords, 'tags', coalesce(p.content->'tags','[]'::jsonb),
    'vcpu', p.vcpu, 'ram_gb', p.ram_gb, 'storage_gb', p.storage_gb,
    'storage_type', p.storage_type, 'management', p.management,
    'gpu_model', p.gpu_model, 'gpu_count', p.gpu_count, 'vram_gb', p.vram_gb,
    'price', p.content->'manual_price', 'version', p.version,
    'path', '/servers/plans/'||v.slug||'/'||p.slug) INTO doc
  FROM server_plans p JOIN server_providers v ON v.id=p.provider_id
  WHERE p.id=product_id AND p.status='published' AND v.status='published'
    AND v.affiliate_approved AND v.affiliate_url IS NOT NULL;
  IF doc IS NULL THEN DELETE FROM server_directory_documents WHERE plan_id=product_id;
  ELSE
    INSERT INTO server_directory_documents(plan_id,document,search_vector)
    VALUES(product_id,doc,to_tsvector('simple',doc::text))
    ON CONFLICT(plan_id) DO UPDATE SET document=EXCLUDED.document, search_vector=EXCLUDED.search_vector, updated_at=now();
  END IF;
END $$;
CREATE FUNCTION sync_server_directory_documents() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE product_id INTEGER;
BEGIN
  IF TG_TABLE_NAME='server_providers' THEN
    FOR product_id IN SELECT id FROM server_plans WHERE provider_id=NEW.id LOOP
      PERFORM refresh_server_directory_product(product_id);
    END LOOP;
  ELSE PERFORM refresh_server_directory_product(NEW.id);
  END IF;
  UPDATE server_directory_version SET version=version+1 WHERE id=1;
  RETURN NEW;
END $$;
CREATE TRIGGER server_directory_provider_sync AFTER INSERT OR UPDATE ON server_providers
  FOR EACH ROW EXECUTE FUNCTION sync_server_directory_documents();
CREATE TRIGGER server_directory_plan_sync AFTER INSERT OR UPDATE ON server_plans
  FOR EACH ROW EXECUTE FUNCTION sync_server_directory_documents();
SELECT refresh_server_directory_product(id) FROM server_plans;

-- Preserve existing integration configuration, but manual entry is now the default.
UPDATE server_price_sources SET enabled=false, version=version+1, updated_at=now() WHERE enabled;
