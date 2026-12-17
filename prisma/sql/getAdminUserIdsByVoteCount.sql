-- noinspection SqlResolve
-- Pages users for the admin list by their Handheld and PC Report votes together. A user matches
-- when the name or the email matches every ILIKE pattern.
-- $1: patterns (text[]), inferred by TypedSQL from the cast
-- @param {String} $2:direction asc or desc
-- @param {Int} $3:offset
-- @param {Int} $4:limit

SELECT u.id
FROM "User" u
CROSS JOIN LATERAL (
  SELECT
    (SELECT COUNT(*) FROM "Vote" v WHERE v."userId" = u.id)
    + (SELECT COUNT(*) FROM "pc_listing_votes" pv WHERE pv."userId" = u.id) AS total
) votes
WHERE u.name ILIKE ALL ($1::text[]) OR u.email ILIKE ALL ($1::text[])
ORDER BY
  CASE WHEN $2 = 'asc' THEN votes.total END ASC,
  CASE WHEN $2 = 'desc' THEN votes.total END DESC,
  u.id ASC
OFFSET $3
LIMIT $4
