CREATE UNIQUE INDEX CONCURRENTLY "notifications_user_id_unread_group_key_key" ON "notifications"("userId", "group_key") WHERE ("group_key" IS NOT NULL AND "isRead" = false);
