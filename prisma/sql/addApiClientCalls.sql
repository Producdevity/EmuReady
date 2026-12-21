-- Adds each count to the row of its day, client and endpoint, creating the row when it is new. The
-- arrays hold one entry per count. Rows are written in key order, so servers that write at the same
-- time during a deploy cannot deadlock.
-- @param $1:days
-- @param $2:clients
-- @param $3:endpoints
-- @param $4:calls

INSERT INTO api_client_daily_counts (day, client, endpoint, calls)
SELECT count.day::date, count.client, count.endpoint, count.calls
FROM unnest($1::text[], $2::text[], $3::text[], $4::int[])
  AS count (day, client, endpoint, calls)
ORDER BY 1, 2, 3
ON CONFLICT (day, client, endpoint) DO UPDATE SET
  calls = api_client_daily_counts.calls + EXCLUDED.calls
