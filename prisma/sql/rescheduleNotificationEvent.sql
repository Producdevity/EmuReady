-- Puts a claimed event back in the queue after a delay. attemptsAdjustment is -1 when the claim
-- should not count as an attempt (an event type this instance does not know). Only the claim that
-- set claimedAttempts may reschedule: a worker whose lease expired and was reclaimed changes nothing.
-- @param {String} $1:id
-- @param {Int} $2:claimedAttempts
-- @param {Int} $3:delaySeconds
-- @param {Int} $4:attemptsAdjustment
-- @param {String} $5:lastError?

UPDATE notification_events
SET
  status = 'PENDING',
  "availableAt" = now() + make_interval(secs => $3),
  "lockedUntil" = NULL,
  attempts = GREATEST(attempts + $4, 0),
  "lastError" = $5
WHERE id = $1 AND status = 'PROCESSING' AND attempts = $2
