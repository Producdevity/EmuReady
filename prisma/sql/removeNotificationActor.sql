-- Removes a deleted account from the actor lists of grouped notifications.
-- @param {String} $1:userId

UPDATE notifications
SET "actorIds" = array_remove("actorIds", $1), "updatedAt" = now()
WHERE $1 = ANY("actorIds")
