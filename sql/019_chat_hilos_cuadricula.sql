-- 0.6.12. Ejecutar íntegro una vez después de SQL 018.
BEGIN;
SELECT pg_advisory_xact_lock(81642);
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=18) THEN RAISE EXCEPTION 'Aplica primero SQL 018.'; END IF;
 IF EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=19) THEN RAISE EXCEPTION 'SQL 019 ya está aplicada.'; END IF;
END $$;
ALTER TABLE vulkan_game.chat_messages ADD COLUMN thread text NOT NULL DEFAULT 'campaign' CHECK(thread IN('campaign','offrole'));
ALTER TABLE vulkan_game.chat_messages ADD CONSTRAINT chat_roll_campaign CHECK(thread='campaign' OR (kind='text' AND NOT is_system AND NOT is_initiative));
ALTER TABLE vulkan_game.chat_typing ADD COLUMN thread text NOT NULL DEFAULT 'campaign' CHECK(thread IN('campaign','offrole'));
ALTER TABLE vulkan_game.tactical_scenes ADD COLUMN grid_color text NOT NULL DEFAULT '#ffffff' CHECK(grid_color ~ '^#[0-9a-fA-F]{6}$');
CREATE INDEX chat_thread_history ON vulkan_game.chat_messages(campaign_id,thread,id DESC);
INSERT INTO vulkan_game.schema_versions(version) VALUES(19);
COMMIT;
