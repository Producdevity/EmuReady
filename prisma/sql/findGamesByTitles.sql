-- Finds, for every lookup, the approved games of its system whose title contains all of its patterns.
-- Titles are compared without accents, spaces, punctuation, leading zeros and filler words, except those with only filler words; the shortest come first.
-- @param {Json} $1:request Object with lookups, an array of { entry: int, systemId: string, patterns: string[] }
-- @param {Boolean} $2:showAdultGames
-- @param {Int} $3:gamesPerLookup

WITH lookup AS (
  SELECT row_number() OVER () AS id, l.entry, l."systemId", l.patterns
  FROM jsonb_to_recordset($1::jsonb -> 'lookups') AS l(entry int, "systemId" text, patterns text[])
),
-- Materialized because the planner would otherwise clean the titles again for every lookup.
candidate AS MATERIALIZED (
  SELECT g.id, g.title, g."systemId", coalesce(nullif(regexp_replace(
    normalize(
      replace(replace(replace(
        translate(g."normalizedTitle", 'øłđς™®©''’‘`´', 'oldσ'),
        'æ', 'ae'), 'œ', 'oe'), 'ß', 'ss'),
      NFKD),
    '\m(the|a|an|and|version)\M|\m0+(?=[0-9])|[\u0001-/:-`{-¿×÷\u0300-\u036f\u2000-\u2bff\u3000-\u3004\u3008-\u3030\u3099-\u309c\u30a0\u30fb\ufe00-\ufe0f]+',
    '', 'g'), ''), g."normalizedTitle") AS key
  FROM "Game" AS g
  WHERE g.status = 'APPROVED'
    AND ($2 OR NOT g."isErotic")
    AND g."systemId" IN (SELECT "systemId" FROM lookup)
),
ranked AS (
  SELECT l.entry, c.id, c.title,
    row_number() OVER (PARTITION BY l.id ORDER BY length(c.key), c.id) AS position
  FROM lookup AS l
  INNER JOIN candidate AS c ON c."systemId" = l."systemId" AND c.key LIKE ALL (l.patterns)
),
found AS (
  SELECT DISTINCT entry, id, title FROM ranked WHERE position <= $3
)
SELECT f.entry, f.id, f.title, reports.count::int AS "handheldReportCount"
FROM found AS f
CROSS JOIN LATERAL (
  SELECT count(*) FROM "Listing" AS l
  WHERE l."gameId" = f.id AND l.status = 'APPROVED' AND l.deleted_at IS NULL AND NOT EXISTS (
    SELECT 1 FROM user_bans AS ban
    WHERE ban."userId" = l."authorId"
      AND ban."isActive"
      AND (ban."expiresAt" IS NULL OR ban."expiresAt" > now())
  )
) AS reports
