CREATE INDEX CONCURRENTLY "notifications_read_last_event_at_idx" ON "notifications"("last_event_at") WHERE ("isRead" = true);
