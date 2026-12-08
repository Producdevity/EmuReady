-- Deletes up to batchSize fan-out claims whose report no longer exists or whose event FAILED;
-- returns the number deleted. Only reports are claimed.
-- @param {Int} $1:batchSize

WITH stale AS (
  SELECT f.subject_type, f.subject_id
  FROM notification_subject_fanouts AS f
  WHERE (f.subject_type = 'LISTING' AND NOT EXISTS (
      SELECT 1 FROM "Listing" AS l WHERE l.id = f.subject_id
    ))
    OR (f.subject_type = 'PC_LISTING' AND NOT EXISTS (
      SELECT 1 FROM pc_listings AS p WHERE p.id = f.subject_id
    ))
    OR EXISTS (
      SELECT 1 FROM notification_events AS e WHERE e.id = f.event_id AND e.status = 'FAILED'
    )
  LIMIT $1
),
deleted AS (
  DELETE FROM notification_subject_fanouts AS f
  USING stale
  WHERE f.subject_type = stale.subject_type AND f.subject_id = stale.subject_id
  RETURNING 1
)
SELECT count(*)::int AS "count" FROM deleted
