-- Claims a report's new-report notices for an event and returns whether the event holds the
-- claim. A claim held by a FAILED event is taken over. A claim held by any other event, or by
-- one already pruned, stays.
-- The second EXISTS reads the table as it was before this statement, so it finds only a claim
-- this event took on an earlier attempt.
-- @param $1:subjectType
-- @param {String} $2:subjectId
-- @param {String} $3:eventId

WITH claimed AS (
  INSERT INTO notification_subject_fanouts AS f (subject_type, subject_id, event_id)
  VALUES ($1, $2, $3)
  ON CONFLICT (subject_type, subject_id) DO UPDATE
    SET event_id = EXCLUDED.event_id, created_at = now()
    WHERE EXISTS (
      SELECT 1 FROM notification_events AS e
      WHERE e.id = f.event_id AND e.status = 'FAILED'
    )
  RETURNING 1
)
SELECT
  EXISTS (SELECT 1 FROM claimed)
  OR EXISTS (
    SELECT 1 FROM notification_subject_fanouts AS f
    WHERE f.subject_type = $1 AND f.subject_id = $2 AND f.event_id = $3
  ) AS "held"
