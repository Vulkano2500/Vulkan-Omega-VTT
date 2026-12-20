-- 0.6.9 · Ejecutar completo una vez después de SQL 016.
BEGIN;
SELECT pg_advisory_xact_lock(81642);
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=16) THEN RAISE EXCEPTION 'Aplica primero SQL 016.'; END IF;
 IF EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=17) THEN RAISE EXCEPTION 'SQL 017 ya está aplicada.'; END IF;
END $$;
ALTER TABLE vulkan_game.campaign_npcs DROP CONSTRAINT campaign_npcs_classification_check;
ALTER TABLE vulkan_game.campaign_npcs ADD CONSTRAINT campaign_npcs_classification_check CHECK(classification IN('ally','enemy','common','pet','familiar'));
ALTER TABLE vulkan_game.narrative_scenes DROP CONSTRAINT narrative_scenes_npc_classification_check;
ALTER TABLE vulkan_game.narrative_scenes ADD CONSTRAINT narrative_scenes_npc_classification_check CHECK(npc_classification IN('ally','enemy','common','pet','familiar'));
ALTER TABLE vulkan_game.campaigns ADD COLUMN card_gradient text[] CHECK(card_gradient IS NULL OR (cardinality(card_gradient) BETWEEN 2 AND 3 AND array_to_string(card_gradient,',') ~ '^#[0-9a-fA-F]{6}(,#[0-9a-fA-F]{6}){1,2}$'));
ALTER TABLE vulkan_game.chat_messages ADD COLUMN is_system boolean NOT NULL DEFAULT false;
ALTER TABLE vulkan_game.chat_messages DROP CONSTRAINT chat_author_color_allowed;
ALTER TABLE vulkan_game.chat_messages ADD CONSTRAINT chat_author_color_allowed CHECK(
 (is_system AND author_color='#b5afa6' AND NOT author_is_gm) OR
 (NOT is_system AND (author_color IS NULL OR
  (author_is_gm AND author_color='#dc143c') OR
  (NOT author_is_gm AND author_color IN('#4c9dff','#32cee0','#34bfa3','#7cc76b','#e4c55b','#9b87e8','#c2a0f5','#cad6df'))))
);
INSERT INTO vulkan_game.schema_versions(version) VALUES(17);
COMMIT;
