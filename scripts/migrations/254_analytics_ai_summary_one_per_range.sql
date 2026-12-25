-- AI summaries are read once, not archived: keep only the newest finished
-- summary for each period. From now on the app replaces it on regenerate.
DELETE FROM analytics_ai_summaries s
WHERE s.status <> 'done'
   OR EXISTS (
     SELECT 1 FROM analytics_ai_summaries n
     WHERE n.range_key = s.range_key AND n.status = 'done' AND n.created_at > s.created_at
   );
