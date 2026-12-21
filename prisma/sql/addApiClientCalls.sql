-- Rows are written in key order, so servers that write at the same time cannot deadlock.
-- @param $1:days
-- @param $2:clients
-- @param $3:versions
-- @param $4:endpoints
-- @param $5:calls

INSERT INTO api_client_daily_counts (day, client, version, endpoint, calls)
SELECT count.day::date, count.client, count.version, count.endpoint, count.calls
FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::int[])
  AS count (day, client, version, endpoint, calls)
ORDER BY 1, 2, 3, 4
ON CONFLICT (day, client, version, endpoint) DO UPDATE SET
  calls = api_client_daily_counts.calls + EXCLUDED.calls
