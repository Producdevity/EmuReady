-- The "Notify on New Reports" switch was removed on 2026-12-10. While it was off, nobody received
-- hardware alerts. Whoever turned it off after choosing those alerts keeps them off; whoever chose
-- them last keeps them on.
UPDATE "notification_preferences" AS preference
SET "inAppEnabled" = false,
    "updatedAt" = CURRENT_TIMESTAMP AT TIME ZONE 'UTC'
FROM "user_settings" AS settings
WHERE settings."userId" = preference."userId"
  AND NOT settings."notifyOnNewListings"
  AND preference."type" IN ('NEW_DEVICE_LISTING', 'NEW_SOC_LISTING')
  AND preference."inAppEnabled"
  AND preference."updatedAt" < '2026-12-10'
  AND preference."updatedAt" < settings."updatedAt";
