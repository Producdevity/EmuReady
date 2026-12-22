-- @param {String} $1:since First day of the period, YYYY-MM-DD
-- @param {String} $2:search Case-insensitive part of the endpoint; empty matches all
-- @param {Int} $3:rowLimit

SELECT
  endpoint,
  SUM(calls) AS calls,
  MAX(day) AS "lastDay",
  COUNT(*) OVER () AS total
FROM api_client_daily_counts
WHERE day >= $1::date
  AND strpos(lower(endpoint), lower($2)) > 0
GROUP BY endpoint
ORDER BY calls DESC, endpoint ASC
LIMIT $3
