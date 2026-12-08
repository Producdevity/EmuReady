-- Creates one notification per recipient of an event, or merges the event into the recipient's
-- unread row with the same group key. The audience picks which candidate branch is used.
-- Filters: actor, active bans, blocks (in both directions; staff stay reachable by people they
-- blocked), the per-type in-app preference and the per-report mute. Hardware matches also need
-- notifyOnNewListings. A recipient who already has a row for this event is skipped, which gives
-- the first audience processed for an event precedence over later ones, and makes a retry safe.
-- Large audiences are written in chunks of chunkSize candidates ordered by user id, starting after
-- afterUserId. Without a chunk size, every candidate is written at once.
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

WITH candidates AS (
  SELECT DISTINCT source."userId"
  FROM (
    SELECT unnest($3::text[]) AS "userId" WHERE $2 = 'users'
    UNION ALL
    SELECT gf."userId" FROM game_follows AS gf WHERE $2 = 'game_followers' AND gf."gameId" = $4
    UNION ALL
    SELECT udp."userId" FROM "UserDevicePreference" AS udp WHERE $2 = 'device' AND udp."deviceId" = $4
    UNION ALL
    SELECT usp."userId" FROM user_soc_preferences AS usp WHERE $2 = 'soc' AND usp."socId" = $4
    UNION ALL
    SELECT ent."userId" FROM "Entitlement" AS ent
    WHERE $2 = 'entitled'
      AND ent.status = 'ACTIVE'
      AND (ent."revokedAt" IS NULL OR ent."revokedAt" > now())
    UNION ALL
    SELECT u.id FROM "User" AS u WHERE $2 = 'all'
  ) AS source
  WHERE $15::text IS NULL OR source."userId" > $15::text
  ORDER BY source."userId"
  LIMIT $16::int
),
recipients AS (
  SELECT c."userId"
  FROM candidates AS c
  JOIN "User" AS u ON u.id = c."userId"
  LEFT JOIN notification_preferences AS pref
    ON pref."userId" = c."userId" AND pref.type = $5::notification_type
  LEFT JOIN user_settings AS settings ON settings."userId" = c."userId"
  WHERE ($9::text IS NULL OR c."userId" <> $9::text)
    AND COALESCE(pref."inAppEnabled", true)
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
      SELECT 1 FROM notifications AS existing
      WHERE existing."userId" = c."userId" AND existing."eventId" = $1
    )
),
written AS (
  INSERT INTO notifications (
    id, "userId", type, category, "eventId", "groupKey", "openGroupKey", params,
    "actorIds", "lastActorId", "lastEventAt", "isRead", "createdAt", "updatedAt"
  )
  SELECT
    gen_random_uuid()::text,
    r."userId",
    $5::notification_type,
    $6::notification_category,
    $1,
    $7::text,
    $7::text,
    $8::jsonb,
    CASE WHEN $9::text IS NULL THEN ARRAY[]::text[] ELSE ARRAY[$9::text] END,
    $9::text,
    now(),
    false,
    now(),
    now()
  FROM recipients AS r
  ON CONFLICT ("userId", "openGroupKey") DO UPDATE SET
    "actorIds" = CASE
      WHEN EXCLUDED."lastActorId" IS NULL THEN notifications."actorIds"
      ELSE array_append(
        array_remove(notifications."actorIds", EXCLUDED."lastActorId"),
        EXCLUDED."lastActorId"
      )
    END,
    "lastActorId" = COALESCE(EXCLUDED."lastActorId", notifications."lastActorId"),
    "eventId" = EXCLUDED."eventId",
    "lastEventAt" = EXCLUDED."lastEventAt",
    params = EXCLUDED.params,
    "updatedAt" = EXCLUDED."updatedAt"
  RETURNING 1
)
SELECT
  (SELECT count(*)::int FROM written) AS "count",
  (SELECT count(*)::int FROM candidates) AS "candidateCount",
  (SELECT max(c."userId") FROM candidates AS c) AS "lastCandidateId"
