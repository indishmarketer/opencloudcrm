-- A product can use a specific approved affiliate destination; NULL inherits its provider.
ALTER TABLE server_plans ADD COLUMN url TEXT;
ALTER TABLE server_plans ADD CONSTRAINT server_plan_destination_https
  CHECK (url IS NULL OR (length(url)<=2000 AND url ~ '^https://[^/]+'));
