-- noinspection SqlResolve
-- Pages users for the admin list by one activity total that adds Handheld and PC Reports
-- together: votes, reports or comments. A user matches when the name or the email matches every
-- ILIKE pattern.
-- $1: patterns (text[]), inferred by TypedSQL from the cast
-- @param {String} $2:metric votes, reports or comments
-- @param {String} $3:direction asc or desc
-- @param {Int} $4:offset
-- @param {Int} $5:limit
-- @param {String} $6:role? only users with this role
-- @param {Boolean} $7:isBanned? only users with, or without, an active ban

SELECT u.id
FROM "User" u
CROSS JOIN LATERAL (
  SELECT
    CASE $2
      WHEN 'votes' THEN
        (SELECT COUNT(*) FROM "Vote" v WHERE v."userId" = u.id)
        + (SELECT COUNT(*) FROM "pc_listing_votes" pv WHERE pv."userId" = u.id)
      WHEN 'reports' THEN
        (SELECT COUNT(*) FROM "Listing" l WHERE l."authorId" = u.id AND l.deleted_at IS NULL)
        + (SELECT COUNT(*) FROM "pc_listings" pl WHERE pl."authorId" = u.id AND pl.deleted_at IS NULL)
      WHEN 'comments' THEN
        (SELECT COUNT(*) FROM "Comment" c WHERE c."userId" = u.id)
        + (SELECT COUNT(*) FROM "pc_listing_comments" pc WHERE pc."userId" = u.id)
    END AS total
) activity
WHERE (u.name ILIKE ALL ($1::text[]) OR u.email ILIKE ALL ($1::text[]))
  AND ($6::text IS NULL OR u.role::text = $6)
  AND (
    $7::boolean IS NULL
    OR $7 = EXISTS (
      SELECT 1
      FROM "user_bans" b
      WHERE b."userId" = u.id
        AND b."isActive"
        AND (b."expiresAt" IS NULL OR b."expiresAt" > NOW() AT TIME ZONE 'UTC')
    )
  )
ORDER BY
  CASE WHEN $3 = 'asc' THEN activity.total END ASC,
  CASE WHEN $3 = 'desc' THEN activity.total END DESC,
  u.id ASC
OFFSET $4
LIMIT $5
