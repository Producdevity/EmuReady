-- Finds approved games whose title matches every word pattern. The games that match the earliest
-- ranking pattern come first, then those with the most public reports.
-- Each row also says how many games match in all.
-- $1: a pattern for every word (text[]), inferred by TypedSQL from the cast
-- @param {Json} $2:ranking Object with patterns, the closest match first
-- @param {Boolean} $3:showAdultGames
-- @param {Int} $4:limit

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
  AND ($3 OR NOT g."isErotic")
  AND g."searchTitle" ~ ALL ($1::text[])
ORDER BY
  (
    SELECT min(ranking.position)
    FROM jsonb_array_elements_text($2::jsonb -> 'patterns') WITH ORDINALITY AS ranking(pattern, position)
    WHERE g."searchTitle" ~ ranking.pattern
  ),
  "reportCount" DESC,
  g.title ASC,
  g.id ASC
LIMIT $4
