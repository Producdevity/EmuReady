-- Creates one notification per recipient of an event, or merges the event into the recipient's
-- unread row with the same group key, counting it in eventCount. The row keeps the params of its
-- newest event. The actor is recorded in notification_actors with their number of events, at the
-- time of their latest event, so events delivered out of order keep the newest actor first. The
-- audience picks which candidate branch is used.
-- Filters: actor, active bans, blocks (in both directions, except that a staff recipient still
-- hears from an actor who blocked them), the per-type in-app preference (else
-- inAppEnabledByDefault) and the per-report mute. Hardware matches also need notifyOnNewListings.
-- With skipBannedActor, an actor with an active ban notifies nobody.
-- Each recipient is recorded in notification_deliveries. A recipient already recorded for this
-- event is skipped, which gives the first audience processed for an event precedence over later
-- ones and makes a retried chunk merge nothing twice. The statement writes nothing unless the
-- event is still held by the claim with claimedAttempts. It share-locks the event row until its
-- transaction ends, so the event cannot be reclaimed while the statement writes, and a reclaim
-- committed before the lock is seen by it: a worker that lost its claim writes nothing.
-- Large audiences are written in chunks of chunkSize candidates ordered by user id, starting after
-- afterUserId. Without a chunk size, every candidate is written at once. Only the audience's
-- branch returns rows. Each branch is ordered and limited on its own, so a chunk reads only its
-- index range, and yields a user at most once (the follow and ownership tables are unique per user
-- and target).
-- @param {String} $1:eventId
-- @param {String} $2:audience
-- @param $3:userIds
-- @param {String} $4:targetId?
-- @param $5:type
-- @param $6:category
-- @param {String} $7:groupKey?
-- @param {Json} $8:params
-- @param {String} $9:actorId?
-- @param {Boolean} $10:applyBanFilter
-- @param {Boolean} $11:applyBlockFilter
-- @param $12:staffRoles
-- @param {String} $13:listingId?
-- @param {String} $14:pcListingId?
-- @param {String} $15:afterUserId?
-- @param {Int} $16:chunkSize?
-- @param {Boolean} $17:skipBannedActor
-- @param {Int} $18:claimedAttempts
-- @param {Boolean} $19:inAppEnabledByDefault

WITH held AS (
  SELECT 1 FROM notification_events AS claimed
  WHERE claimed.id = $1 AND claimed.status = 'PROCESSING' AND claimed.attempts = $18
  FOR SHARE
),
candidates AS (
  SELECT source."userId"
  FROM (
    (
      SELECT u.id AS "userId" FROM "User" AS u
      WHERE $2 = 'users' AND u.id = ANY($3::text[])
        AND ($15::text IS NULL OR u.id > $15::text)
      ORDER BY u.id LIMIT $16::int
    )
    UNION ALL
    (
      SELECT gf."userId" FROM game_follows AS gf
      WHERE $2 = 'game_followers' AND gf."gameId" = $4
        AND ($15::text IS NULL OR gf."userId" > $15::text)
      ORDER BY gf."userId" LIMIT $16::int
    )
    UNION ALL
    (
      SELECT udp."userId" FROM "UserDevicePreference" AS udp
      WHERE $2 = 'device' AND udp."deviceId" = $4
        AND ($15::text IS NULL OR udp."userId" > $15::text)
      ORDER BY udp."userId" LIMIT $16::int
    )
    UNION ALL
    (
      SELECT usp."userId" FROM user_soc_preferences AS usp
      WHERE $2 = 'soc' AND usp."socId" = $4
        AND ($15::text IS NULL OR usp."userId" > $15::text)
      ORDER BY usp."userId" LIMIT $16::int
    )
    UNION ALL
    (
      SELECT u.id FROM "User" AS u
      WHERE $2 = 'entitled'
        AND ($15::text IS NULL OR u.id > $15::text)
        AND EXISTS (
          SELECT 1 FROM "Entitlement" AS ent
          WHERE ent."userId" = u.id
            AND ent.status = 'ACTIVE'
            AND (ent."revokedAt" IS NULL OR ent."revokedAt" > now())
        )
      ORDER BY u.id LIMIT $16::int
    )
    UNION ALL
    (
      SELECT u.id FROM "User" AS u
      WHERE $2 = 'staff' AND u.role = ANY($12::"Role"[])
        AND ($15::text IS NULL OR u.id > $15::text)
      ORDER BY u.id LIMIT $16::int
    )
    UNION ALL
    (
      SELECT u.id FROM "User" AS u
      WHERE $2 = 'all' AND ($15::text IS NULL OR u.id > $15::text)
      ORDER BY u.id LIMIT $16::int
    )
  ) AS source
  WHERE EXISTS (SELECT 1 FROM held)
),
recipients AS (
  SELECT c."userId"
  FROM candidates AS c
  JOIN "User" AS u ON u.id = c."userId"
  LEFT JOIN notification_preferences AS pref
    ON pref."userId" = c."userId" AND pref.type = $5::notification_type
  LEFT JOIN user_settings AS settings ON settings."userId" = c."userId"
  WHERE ($9::text IS NULL OR c."userId" <> $9::text)
    AND (
      NOT $17::boolean
      OR $9::text IS NULL
      OR NOT EXISTS (
        SELECT 1 FROM user_bans AS ban
        WHERE ban."userId" = $9::text
          AND ban."isActive"
          AND (ban."expiresAt" IS NULL OR ban."expiresAt" > now())
      )
    )
    AND COALESCE(pref."inAppEnabled", $19::boolean)
    AND ($2 NOT IN ('device', 'soc') OR COALESCE(settings."notifyOnNewListings", true))
    AND (
      NOT $10::boolean
      OR NOT EXISTS (
        SELECT 1 FROM user_bans AS ban
        WHERE ban."userId" = c."userId"
          AND ban."isActive"
          AND (ban."expiresAt" IS NULL OR ban."expiresAt" > now())
      )
    )
    AND (
      NOT $11::boolean
      OR $9::text IS NULL
      OR NOT EXISTS (
        SELECT 1 FROM user_blocks AS block
        WHERE (block."blockerId" = c."userId" AND block."blockedId" = $9::text)
           OR (
             block."blockerId" = $9::text
             AND block."blockedId" = c."userId"
             AND u.role <> ALL($12::"Role"[])
           )
      )
    )
    AND (
      $13::text IS NULL
      OR NOT EXISTS (
        SELECT 1 FROM listing_notification_preferences AS mute
        WHERE mute."userId" = c."userId" AND mute."listingId" = $13::text AND NOT mute."isEnabled"
      )
    )
    AND (
      $14::text IS NULL
      OR NOT EXISTS (
        SELECT 1 FROM pc_listing_notification_preferences AS mute
        WHERE mute."userId" = c."userId" AND mute."pcListingId" = $14::text AND NOT mute."isEnabled"
      )
    )
    AND NOT EXISTS (
      SELECT 1 FROM notification_deliveries AS delivered
      WHERE delivered.event_id = $1 AND delivered.user_id = c."userId"
    )
),
deliveries AS (
  INSERT INTO notification_deliveries (event_id, user_id)
  SELECT $1, r."userId" FROM recipients AS r
),
written AS (
  INSERT INTO notifications (
    id, "userId", type, category, group_key, params, params_event_at,
    event_count, last_event_at, "isRead", "createdAt", "updatedAt"
  )
  SELECT
    gen_random_uuid()::text,
    r."userId",
    $5::notification_type,
    $6::notification_category,
    $7::text,
    $8::jsonb,
    (SELECT event."createdAt" FROM notification_events AS event WHERE event.id = $1),
    1,
    now(),
    false,
    now(),
    now()
  FROM recipients AS r
  ON CONFLICT ("userId", group_key) WHERE group_key IS NOT NULL AND "isRead" = false DO UPDATE SET
    event_count = notifications.event_count + 1,
    last_event_at = EXCLUDED.last_event_at,
    -- Rows written before params_event_at existed fall back to their newest actor's event time.
    params = CASE
      WHEN EXCLUDED.params_event_at >= COALESCE(
        notifications.params_event_at,
        (SELECT max(a.created_at) FROM notification_actors AS a WHERE a.notification_id = notifications.id),
        '-infinity'
      )
      THEN EXCLUDED.params
      ELSE notifications.params
    END,
    params_event_at = GREATEST(
      EXCLUDED.params_event_at,
      COALESCE(
        notifications.params_event_at,
        (SELECT max(a.created_at) FROM notification_actors AS a WHERE a.notification_id = notifications.id)
      )
    ),
    "updatedAt" = EXCLUDED."updatedAt"
  RETURNING id
),
actors AS (
  INSERT INTO notification_actors (notification_id, user_id, created_at)
  SELECT w.id, $9::text, event."createdAt"
  FROM written AS w
  CROSS JOIN notification_events AS event
  WHERE $9::text IS NOT NULL AND event.id = $1
  ON CONFLICT (notification_id, user_id) DO UPDATE SET
    event_count = notification_actors.event_count + 1,
    created_at = GREATEST(notification_actors.created_at, EXCLUDED.created_at)
)
SELECT
  (SELECT count(*)::int FROM written) AS "count",
  (SELECT count(*)::int FROM candidates) AS "candidateCount",
  (SELECT max(c."userId") FROM candidates AS c) AS "lastCandidateId"
