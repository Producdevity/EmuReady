-- For each given notification: the name of its newest actor (by the time of their latest event) and
-- its number of actors. Actors whose account was deleted are already gone (cascade). The count reads
-- every actor entry of the notification; the newest actor is one index probe.
-- @param $1:notificationIds

SELECT
  n.id AS "notificationId",
  latest.name AS "latestActorName",
  (
    SELECT count(*)::int FROM notification_actors AS a WHERE a.notification_id = n.id
  ) AS "actorCount"
FROM unnest($1::text[]) AS n(id)
LEFT JOIN LATERAL (
  SELECT u.name
  FROM notification_actors AS a
  JOIN "User" AS u ON u.id = a.user_id
  WHERE a.notification_id = n.id
  ORDER BY a.created_at DESC
  LIMIT 1
) AS latest ON true
