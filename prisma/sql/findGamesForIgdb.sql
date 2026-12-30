-- Finds the games of the systems that come from one of the IGDB games or have one of the titles.
-- Titles are compared as in game-title-key.ts: without punctuation, spaces and accents.
-- @param {Json} $1:request Object with systemIds, igdbIds and titleKeys

SELECT g.id, g.title, g.status, g."isErotic", g."systemId", k.key AS "titleKey",
  CASE WHEN jsonb_typeof(g.metadata -> 'igdbId') = 'number'
    THEN (g.metadata ->> 'igdbId')::float8 END AS "igdbId"
FROM "Game" AS g
CROSS JOIN LATERAL (
  SELECT regexp_replace(
    coalesce(g."normalizedTitle", lower(normalize(g.title, NFD))),
    '[\u0300-\u036f -*,-/:-`{-±´-¸»¿×÷\u2000-\u206f\u20a0-\u214f\u2190-\u245f\u2500-\u2775\u2794-\u2bff\u3000-\u3004\u3008-\u3020\u3030]+',
    '',
    'g'
  ) AS key
) AS k
WHERE g."systemId" IN (SELECT jsonb_array_elements_text($1::jsonb -> 'systemIds'))
  AND (
    g.metadata -> 'igdbId' IN (SELECT jsonb_array_elements($1::jsonb -> 'igdbIds'))
    OR k.key IN (SELECT jsonb_array_elements_text($1::jsonb -> 'titleKeys'))
  )
