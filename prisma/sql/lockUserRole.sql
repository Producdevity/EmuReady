-- Locks the user's row until the end of the current transaction and returns its stored role.
-- @param {String} $1:userId

SELECT "role" FROM "User" WHERE "id" = $1 FOR UPDATE
