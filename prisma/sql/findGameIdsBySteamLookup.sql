-- noinspection SqlResolve
-- @param {Json} $1:lookup Object with steamAppIds and normalizedTitles string arrays; titles are normalized like normalizeGameTitle

SELECT g.id
FROM "Game" g
WHERE g.status = 'APPROVED'
  AND (
    g.metadata ->> 'steamAppId' IN (SELECT jsonb_array_elements_text($1::jsonb -> 'steamAppIds'))
    OR btrim(regexp_replace(
         regexp_replace(
           regexp_replace(
             regexp_replace(lower(g.title), '[™®©]', '', 'g'),
             '[:\-–—]', ' ', 'g'),
           '\s+', ' ', 'g'),
         '[^a-z0-9_\s]', '', 'g')) IN (SELECT jsonb_array_elements_text($1::jsonb -> 'normalizedTitles'))
  )
