-- One-time token to verify the new reply_to_form_submission API path
-- (forms:write scope only) independently of this session's stale MCP
-- tool cache. Revoked immediately after use by migration 236.
INSERT INTO api_tokens (label, scopes, token_hash, key_prefix, created_by, issued_via)
VALUES (
  'temp-verification-token (revoke after use)',
  ARRAY['forms:write'],
  'c7fd6cefd375625227adcec12089a1ccdee574b4ad3d27f011a20893642067a8',
  'imk_98d2e1',
  'claude-verification',
  'manual'
);
