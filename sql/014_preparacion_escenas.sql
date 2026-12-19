-- 0.6.2 · Aplicar completo después de SQL 013. Conserva escenas, imágenes y fichas.
BEGIN;
SELECT pg_advisory_xact_lock(81642);
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=13) THEN RAISE EXCEPTION 'Aplica primero SQL 013.'; END IF;
 IF EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=14) THEN RAISE EXCEPTION 'SQL 014 ya está aplicada.'; END IF;
END $$;
ALTER TABLE vulkan_game.tactical_scenes
 ADD COLUMN grid_line_width numeric NOT NULL DEFAULT 1 CHECK(grid_line_width BETWEEN 0.5 AND 6),
 ADD COLUMN next_scene_id uuid,
 ADD CONSTRAINT tactical_next_other CHECK(next_scene_id IS NULL OR next_scene_id<>id),
 ADD CONSTRAINT tactical_next_campaign FOREIGN KEY(next_scene_id,campaign_id)
 REFERENCES vulkan_game.tactical_scenes(id,campaign_id);
CREATE INDEX tactical_scenes_next ON vulkan_game.tactical_scenes(next_scene_id) WHERE next_scene_id IS NOT NULL;
-- Se mantienen RLS y permisos privados existentes. Ningún acceso nuevo a anon/authenticated.
INSERT INTO vulkan_game.schema_versions(version) VALUES(14);
COMMIT;
