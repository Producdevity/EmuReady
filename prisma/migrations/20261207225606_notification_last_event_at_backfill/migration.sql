-- Batches of 10000 rows, each committed on its own, so no lock is held for the whole table.
DO $$
DECLARE
  cursor_id text := '';
  batch_end text;
BEGIN
  LOOP
    SELECT max(id) INTO batch_end
    FROM (SELECT id FROM "notifications" WHERE id > cursor_id ORDER BY id LIMIT 10000) batch;
    EXIT WHEN batch_end IS NULL;
    UPDATE "notifications" SET "last_event_at" = "createdAt"
    WHERE id > cursor_id AND id <= batch_end AND "last_event_at" IS NULL;
    cursor_id := batch_end;
    COMMIT;
  END LOOP;
END $$;
