-- Retire automatic pricing without deleting historical records or manual prices.
UPDATE server_price_sources SET enabled=false, auto_apply=false, notify_email=false, updated_at=now();
UPDATE server_import_runs SET status='cancelled', finished_at=now(), lease_token=NULL, lease_expires_at=NULL
  WHERE status IN ('queued','running','retry');
UPDATE server_import_candidates SET status='superseded', decided_at=now(), decision_note='Automatic pricing retired.' WHERE status='pending';
DROP TRIGGER IF EXISTS server_manual_price_protection ON server_price_observations;
DROP FUNCTION IF EXISTS server_pause_import_on_manual_price();
DO $$ BEGIN
  IF to_regclass('system_alerts') IS NOT NULL THEN
    UPDATE system_alerts SET resolved_at=coalesce(resolved_at,now()), resolved_by=coalesce(resolved_by,'system') WHERE kind='server_pricing';
  END IF;
END $$;
