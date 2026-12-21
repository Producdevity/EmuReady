-- Claims due notification events for one worker, oldest first. Only the types this build knows
-- are claimed, so an older instance never sees an event type added after it was built. SKIP
-- LOCKED lets several workers run side by side; a PROCESSING row whose lease expired is claimed
-- again, unless it already used its last attempt, in which case it is marked FAILED: a worker
-- crashing on the event every time does not retry it forever. UPDATE ... RETURNING does not keep
-- the subquery order, so the claimed rows are sorted afterwards. available_at is rounded to the
-- millisecond, up to 0.5 ms ahead, so now() is rounded the same way to find an event at once.
-- @param {Int} $1:limit
-- @param {Int} $2:leaseSeconds
-- @param $3:knownTypes
-- @param {Int} $4:maxAttempts

WITH abandoned AS (
  UPDATE notification_events AS e
  SET
    status = 'FAILED',
    locked_until = NULL,
    last_error = 'The lease expired during the last attempt',
    "processedAt" = now()
  WHERE e.status = 'PROCESSING' AND e.locked_until < now() AND e.attempts >= $4
),
claimed AS (
  UPDATE notification_events AS e
  SET
    status = 'PROCESSING',
    locked_until = now() + make_interval(secs => $2),
    attempts = e.attempts + 1
  WHERE e.id IN (
    SELECT candidate.id
    FROM notification_events AS candidate
    WHERE candidate.type = ANY($3::notification_event_type[])
      AND (
        (candidate.status = 'PENDING' AND candidate.available_at <= now()::timestamp(3))
        OR (
          candidate.status = 'PROCESSING'
          AND candidate.locked_until < now()
          AND candidate.attempts < $4
        )
      )
    ORDER BY candidate.available_at
    LIMIT $1
    FOR UPDATE SKIP LOCKED
  )
  RETURNING e.id, e.type, e.actor_id, e.subject_type, e.subject_id, e.params, e.attempts,
    e.available_at, e."createdAt"
)
SELECT id, type, actor_id AS "actorId", subject_type AS "subjectType", subject_id AS "subjectId",
  params, attempts, "createdAt"
FROM claimed
ORDER BY available_at, id
