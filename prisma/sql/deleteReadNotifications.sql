-- Deletes up to batchSize read notifications whose last event is older than retentionMonths,
-- oldest first; returns the number deleted. Unread notifications are kept. Their actor rows go
-- with them through the cascade.
-- @param {Int} $1:retentionMonths
-- @param {Int} $2:batchSize

WITH expired AS (
  SELECT id
  FROM notifications
  WHERE "isRead" = true AND last_event_at < now() - make_interval(months => $1)
  ORDER BY last_event_at
  LIMIT $2
),
deleted AS (
  DELETE FROM notifications AS n
  USING expired
  WHERE n.id = expired.id
  RETURNING 1
)
SELECT count(*)::int AS "count" FROM deleted
