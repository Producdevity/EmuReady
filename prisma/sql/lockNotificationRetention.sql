-- Takes the notification retention lock until the end of the current transaction. Returns false
-- when another transaction holds it.

SELECT pg_try_advisory_xact_lock(hashtext('notification_retention')) AS "locked"
