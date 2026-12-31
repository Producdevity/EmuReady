-- Limits from each emulator's own settings. 0 is its "auto", "off" or "maximum" where that exists.
UPDATE "CustomFieldDefinition" field
SET
  "rangeMin" = limits.min,
  "rangeMax" = limits.max,
  "rangeUnit" = COALESCE(field."rangeUnit", limits.unit),
  "rangeDecimals" = COALESCE(field."rangeDecimals", limits.decimals::integer),
  "updatedAt" = CURRENT_TIMESTAMP
FROM "Emulator" emulator, (VALUES
  ('aPS3e', 'resolution_scale', 25, 800, '%', NULL),
  ('aPS3e', 'spu_threads', 0, 6, NULL, NULL),
  ('Citra', 'resolution_factor', 0, 10, 'x', NULL),
  ('Cxbx-Reloaded', 'resolution_scale', 1, 12, 'x', NULL),
  ('Dolphin', 'internal_resolution', 0, 12, 'x', NULL),
  ('Dolphin', 'anisotropic_filtering', 0, 16, 'x', NULL),
  ('DuckStation', 'internal_resolution', 0, 32, 'x', NULL),
  ('DuckStation', 'cpu_overclock', 10, 5000, '%', NULL),
  ('DuckStation', 'cdrom_read_speedup', 0, 6, 'x', NULL),
  ('DuckStation', 'cdrom_seek_speedup', 0, 6, 'x', NULL),
  ('Flycast', 'audio_latency', 12, 512, 'ms', NULL),
  ('Lime3DS', 'resolution_factor', 0, 10, 'x', NULL),
  ('melonDS', 'resolution_scale', 1, 16, 'x', NULL),
  ('NethersX2', 'resolution_scale', 0.5, 8, 'x', 2),
  ('PCSX2', 'internal_resolution', 1, 25, 'x', NULL),
  ('PCSX2', 'anisotropic_filtering', 0, 16, 'x', NULL),
  ('PCSX2', 'ee_cyclerate', -3, 3, NULL, NULL),
  ('PCSX2', 'vu_cycle_stealing', 0, 3, NULL, NULL),
  ('PPSSPP', 'frame_skipping', 0, 8, NULL, NULL),
  ('PPSSPP', 'anisotropic_filtering', 0, 16, 'x', NULL),
  ('RetroArch', 'video_scale', 1, 10, 'x', NULL),
  ('RetroArch', 'frame_delay', 0, 99, NULL, NULL),
  ('RetroArch', 'gpu_sync_frames', 0, 3, NULL, NULL),
  ('RetroArch', 'run_ahead', 0, 12, NULL, NULL),
  ('RPCS3', 'spu_threads', 0, 6, NULL, NULL),
  ('RPCSX', 'resolution_scale', 25, 800, '%', NULL),
  ('RPCSX', 'spu_threads', 0, 6, NULL, NULL),
  ('Vita3K', 'resolution_multiplier', 0.5, 8, 'x', 2),
  ('XBSX2', 'internal_resolution', 1, 12, 'x', 2),
  ('XBSX2', 'anisotropic_filtering', 0, 16, 'x', NULL),
  ('XBSX2', 'ee_cyclerate', -3, 3, NULL, NULL),
  ('XBSX2', 'vu_cycle_stealing', 0, 3, NULL, NULL),
  ('Xemu', 'resolution_scale', 1, 10, 'x', NULL)
) AS limits(emulator, name, min, max, unit, decimals)
WHERE emulator.name = limits.emulator
  AND field."emulatorId" = emulator.id
  AND field.name = limits.name
  AND field.type = 'RANGE'
  AND (
    (field."rangeMin" IS NULL AND field."rangeMax" IS NULL)
    -- The placeholder that older seeds wrote.
    OR (
      field."rangeMin" = 0
      AND field."rangeMax" = 100
      AND field."rangeUnit" IS NULL
      AND field."rangeDecimals" IS NULL
    )
  );

-- These defaults were stored as text, which a report refuses as an answer.
UPDATE "CustomFieldDefinition" field
SET
  "defaultValue" = to_jsonb((field."defaultValue" #>> '{}')::numeric),
  "updatedAt" = CURRENT_TIMESTAMP
FROM "Emulator" emulator, (VALUES
  ('AetherSX2', 'upscale_multiplier', '"1"'::jsonb),
  ('Flycast', 'resolution', '"1"'::jsonb),
  ('NethersX2', 'upscale_multiplier', '"1"'::jsonb),
  ('RPCS3', 'resolution_scale', '"100"'::jsonb)
) AS defaults(emulator, name, value)
WHERE emulator.name = defaults.emulator
  AND field."emulatorId" = emulator.id
  AND field.name = defaults.name
  AND field.type = 'RANGE'
  AND field."defaultValue" = defaults.value;
