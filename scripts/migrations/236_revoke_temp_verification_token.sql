-- Revokes the one-time token created in migration 235, now that it has
-- been used to verify the reply_to_form_submission API path.
UPDATE api_tokens SET revoked_at = now()
WHERE token_hash = 'c7fd6cefd375625227adcec12089a1ccdee574b4ad3d27f011a20893642067a8'
  AND revoked_at IS NULL;
