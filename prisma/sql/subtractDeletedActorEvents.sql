-- Removes a deleted user's events from the counts of the notifications they acted in. A count stays
-- at least 1, and a notification left with none of its events leaves its group.
-- @param {String} $1:userId

WITH updated AS (
  UPDATE notifications AS n
  SET
    event_count = GREATEST(n.event_count - a.event_count, 1),
    group_key = CASE WHEN n.event_count > a.event_count THEN n.group_key END
  FROM notification_actors AS a
  WHERE a.notification_id = n.id AND a.user_id = $1
  RETURNING 1
)
SELECT count(*)::int AS "count" FROM updated
