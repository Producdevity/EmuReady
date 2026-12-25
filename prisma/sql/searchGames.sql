-- Finds approved games whose title contains every pattern. The exact title comes first, then titles
-- with a word starting with the search, then the games with the most public reports.
-- Each row also says how many games match in all.
-- $1: patterns (text[]), inferred by TypedSQL from the cast
-- @param {String} $2:title
-- @param {String} $3:wordStartPattern
-- @param {Boolean} $4:showAdultGames
-- @param {Int} $5:limit

SELECT
  g.id,
  g.title,
  g."imageUrl",
  g."boxartUrl",
  g."bannerUrl",
  s.name AS "systemName",
  (handheld.count + pc.count)::int AS "reportCount",
  count(*) OVER ()::int AS total
FROM "Game" AS g
INNER JOIN "System" AS s ON s.id = g."systemId"
CROSS JOIN LATERAL (
  SELECT count(*) FROM "Listing" AS l
  WHERE l."gameId" = g.id AND l.status = 'APPROVED' AND l.deleted_at IS NULL AND NOT EXISTS (
    SELECT 1 FROM user_bans AS ban
    WHERE ban."userId" = l."authorId"
      AND ban."isActive"
      AND (ban."expiresAt" IS NULL OR ban."expiresAt" > now())
  )
) AS handheld
CROSS JOIN LATERAL (
  SELECT count(*) FROM pc_listings AS p
  WHERE p."gameId" = g.id AND p.status = 'APPROVED' AND p.deleted_at IS NULL AND NOT EXISTS (
    SELECT 1 FROM user_bans AS ban
    WHERE ban."userId" = p."authorId"
      AND ban."isActive"
      AND (ban."expiresAt" IS NULL OR ban."expiresAt" > now())
  )
) AS pc
WHERE g.status = 'APPROVED'
  AND ($4 OR NOT g."isErotic")
  AND g."normalizedTitle" LIKE ALL ($1::text[])
ORDER BY
  (g."normalizedTitle" = $2) DESC,
  (' ' || g."normalizedTitle") LIKE $3 DESC,
  "reportCount" DESC,
  g.title ASC,
  g.id ASC
LIMIT $5
