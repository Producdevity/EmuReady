-- Deletes up to batchSize events with the given final status that were processed more than
-- retentionDays ago. Notifications keep their rows; the event's delivery records go with it
-- (foreign key cascade).
-- @param $1:status
-- @param {Int} $2:retentionDays
-- @param {Int} $3:batchSize

WITH expired AS (
  SELECT id
  FROM notification_events
  WHERE status = $1::notification_event_status
    AND "processedAt" < now() - make_interval(days => $2)
  ORDER BY "processedAt"
  LIMIT $3
),
deleted AS (
  DELETE FROM notification_events AS e
  USING expired
  WHERE e.id = expired.id
  RETURNING 1
)
SELECT count(*)::int AS "count" FROM deleted
