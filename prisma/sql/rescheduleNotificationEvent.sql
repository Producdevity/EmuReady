-- Puts a claimed event back in the queue after a delay. Only the claim that set claimedAttempts
-- may reschedule: a worker whose lease expired and was reclaimed changes nothing.
-- @param {String} $1:id
-- @param {Int} $2:claimedAttempts
-- @param {Int} $3:delaySeconds
-- @param {String} $4:lastError

UPDATE notification_events
SET
  status = 'PENDING',
  available_at = now() + make_interval(secs => $3),
  locked_until = NULL,
  last_error = $4
WHERE id = $1 AND status = 'PROCESSING' AND attempts = $2
RETURNING id
