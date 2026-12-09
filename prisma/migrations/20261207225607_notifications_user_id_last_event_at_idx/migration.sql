CREATE INDEX CONCURRENTLY "notifications_user_id_last_event_at_idx" ON "notifications"("userId", "last_event_at" DESC);
