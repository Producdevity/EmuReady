-- @param {String} $1:since First day of the period, YYYY-MM-DD
-- @param {String} $2:endpoint
-- @param {Int} $3:rowLimit

SELECT
  client,
  SUM(calls) AS calls,
  MAX(day) AS "lastDay",
  COUNT(*) OVER () AS total
FROM api_client_daily_counts
WHERE day >= $1::date
  AND endpoint = $2
GROUP BY client
ORDER BY calls DESC, client ASC
LIMIT $3
