-- Locks the user's row until the end of the current transaction and returns its stored role and Clerk ID.
-- @param {String} $1:userId

SELECT "role", "clerkId" FROM "User" WHERE "id" = $1 FOR UPDATE
