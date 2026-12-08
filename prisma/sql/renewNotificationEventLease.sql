-- Extends the lease of a claimed event before it is processed. Returns no row when the claim was
-- lost: the lease expired and another worker reclaimed the event.
-- @param {String} $1:id
-- @param {Int} $2:claimedAttempts
-- @param {Int} $3:leaseSeconds

UPDATE notification_events
SET "lockedUntil" = now() + make_interval(secs => $3)
WHERE id = $1 AND status = 'PROCESSING' AND attempts = $2
RETURNING id
