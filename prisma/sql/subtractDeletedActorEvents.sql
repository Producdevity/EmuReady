-- Takes the events of an account being deleted out of the event counts of the notifications it
-- acted in, before its notification_actors rows cascade away; returns the number of notifications
-- updated. A count never drops below 1, so a notification left without events still reads as one.
-- @param {String} $1:userId

WITH updated AS (
  UPDATE notifications AS n
  SET event_count = GREATEST(n.event_count - a.event_count, 1)
  FROM notification_actors AS a
  WHERE a.notification_id = n.id AND a.user_id = $1
  RETURNING 1
)
SELECT count(*)::int AS "count" FROM updated
