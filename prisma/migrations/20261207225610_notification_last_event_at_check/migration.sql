ALTER TABLE "notifications" ADD CONSTRAINT "notifications_last_event_at_not_null" CHECK ("last_event_at" IS NOT NULL) NOT VALID;
