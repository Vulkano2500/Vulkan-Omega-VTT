-- 0.4.5. Ejecutar completo UNA VEZ después de 007. Migración aditiva.
BEGIN;
SELECT pg_advisory_xact_lock(81642);
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=7) THEN RAISE EXCEPTION 'Aplica primero 007_presentacion_campanas.sql.'; END IF;
 IF EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=8) THEN RAISE EXCEPTION 'La migración 008 ya está aplicada.'; END IF;
END $$;
ALTER TABLE vulkan_game.campaign_npcs
 ADD COLUMN classification text NOT NULL DEFAULT 'ally' CHECK(classification IN('ally','enemy','pet','familiar'));
-- Separa estadísticas: las versiones anteriores listaban campaign_npcs con SELECT *.
CREATE TABLE vulkan_game.campaign_npc_sheets (
 npc_id uuid PRIMARY KEY REFERENCES vulkan_game.campaign_npcs(id) ON DELETE CASCADE,
 sheet jsonb NOT NULL DEFAULT '{}'::jsonb CHECK(jsonb_typeof(sheet)='object' AND octet_length(sheet::text)<=120000)
);
ALTER TABLE vulkan_game.campaign_npc_sheets ENABLE ROW LEVEL SECURITY;
CREATE POLICY server_only ON vulkan_game.campaign_npc_sheets TO vulkan_app USING(true) WITH CHECK(true);
REVOKE ALL ON vulkan_game.campaign_npc_sheets FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON vulkan_game.campaign_npc_sheets TO vulkan_app;
ALTER TABLE vulkan_game.campaign_images
 ADD COLUMN category text NOT NULL DEFAULT 'other' CHECK(category IN('map','portrait','scene','cover','other'));
ALTER TABLE vulkan_game.narrative_scenes
 ADD COLUMN npc_classification text CHECK(npc_classification IN('ally','enemy','pet','familiar'));
-- Conserva RLS, políticas server_only y privilegios existentes. No expone esquemas.
-- Las imágenes con varios usos se mostrarán en todos sus filtros mediante referencias.
INSERT INTO vulkan_game.schema_versions(version) VALUES(8);
COMMIT;
