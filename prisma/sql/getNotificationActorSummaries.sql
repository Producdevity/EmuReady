-- For each given notification: the name of its newest actor and its number of actors. Actors whose
-- account was deleted are already gone (cascade). Each lookup reads one notification's index range.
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
