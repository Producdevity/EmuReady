-- For each given notification: its newest actor (by the time of their latest event) and its number
-- of actors. Actors whose account was deleted are already gone (cascade). The count reads
-- every actor entry of the notification; the newest actor is one index probe.
-- @param $1:notificationIds

SELECT
  n.id AS "notificationId",
  latest.id AS "latestActorId",
  latest.name AS "latestActorName",
  latest."profileImage" AS "latestActorImage",
  (
    SELECT count(*)::int FROM notification_actors AS a WHERE a.notification_id = n.id
  ) AS "actorCount"
FROM unnest($1::text[]) AS n(id)
LEFT JOIN LATERAL (
  SELECT u.id, u.name, u."profileImage"
  FROM notification_actors AS a
  JOIN "User" AS u ON u.id = a.user_id
  WHERE a.notification_id = n.id
  ORDER BY a.created_at DESC
  LIMIT 1
) AS latest ON true
