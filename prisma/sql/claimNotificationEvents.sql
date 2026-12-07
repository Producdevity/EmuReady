-- Claims due notification events for one worker, oldest first. SKIP LOCKED lets several workers
-- run side by side; a PROCESSING row whose lease expired is claimed again. UPDATE ... RETURNING
-- does not keep the subquery order, so the claimed rows are sorted afterwards.
-- @param {Int} $1:limit
-- @param {Int} $2:leaseSeconds

WITH claimed AS (
  UPDATE notification_events AS e
  SET
    status = 'PROCESSING',
    "lockedUntil" = now() + make_interval(secs => $2),
    attempts = e.attempts + 1
  WHERE e.id IN (
    SELECT candidate.id
    FROM notification_events AS candidate
    WHERE (candidate.status = 'PENDING' AND candidate."availableAt" <= now())
       OR (candidate.status = 'PROCESSING' AND candidate."lockedUntil" < now())
    ORDER BY candidate."createdAt"
    LIMIT $1
    FOR UPDATE SKIP LOCKED
  )
  RETURNING e.id, e.type, e."actorId", e."subjectType", e."subjectId", e.params, e.attempts,
    e."createdAt"
)
SELECT id, type, "actorId", "subjectType", "subjectId", params, attempts
FROM claimed
ORDER BY "createdAt", id
