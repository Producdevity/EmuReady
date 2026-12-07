-- Puts a claimed event back in the queue after a delay. attemptsAdjustment is -1 when the claim
-- should not count as an attempt (an event type this instance does not know).
-- @param {String} $1:id
-- @param {Int} $2:delaySeconds
-- @param {Int} $3:attemptsAdjustment
-- @param {String} $4:lastError?

UPDATE notification_events
SET
  status = 'PENDING',
  "availableAt" = now() + make_interval(secs => $2),
  "lockedUntil" = NULL,
  attempts = GREATEST(attempts + $3, 0),
  "lastError" = $4
WHERE id = $1
