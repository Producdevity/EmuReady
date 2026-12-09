-- Deletes up to batchSize delivery records of a processed event; returns the number deleted.
-- @param {String} $1:eventId
-- @param {Int} $2:batchSize

WITH batch AS (
  SELECT user_id
  FROM notification_deliveries
  WHERE event_id = $1
  LIMIT $2
),
deleted AS (
  DELETE FROM notification_deliveries AS d
  USING batch
  WHERE d.event_id = $1 AND d.user_id = batch.user_id
  RETURNING 1
)
SELECT count(*)::int AS "count" FROM deleted
