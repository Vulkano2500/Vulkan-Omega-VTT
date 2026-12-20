-- 0.6.10 · Ejecutar completo una vez después de SQL 017.
BEGIN;
SELECT pg_advisory_xact_lock(81642);
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=17) THEN RAISE EXCEPTION 'Aplica primero SQL 017.'; END IF;
 IF EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=18) THEN RAISE EXCEPTION 'SQL 018 ya está aplicada.'; END IF;
END $$;
ALTER TABLE vulkan_game.chat_messages ADD COLUMN is_initiative boolean NOT NULL DEFAULT false;
CREATE TABLE vulkan_game.combats(
 campaign_id uuid PRIMARY KEY REFERENCES vulkan_game.campaigns(id),
 run_id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 encounter_id uuid NOT NULL REFERENCES vulkan_game.encounters(id),
 scene_id uuid REFERENCES vulkan_game.tactical_scenes(id) ON DELETE SET NULL,
 phase text NOT NULL CHECK(phase IN('collecting','active','ended')),
 automatic boolean NOT NULL,
 rounds integer NOT NULL DEFAULT 0 CHECK(rounds BETWEEN 0 AND 1000000),
 current_entry uuid,
 version integer NOT NULL DEFAULT 1
);
CREATE TABLE vulkan_game.combat_entries(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 run_id uuid NOT NULL REFERENCES vulkan_game.combats(run_id) ON DELETE CASCADE,
 token_id uuid REFERENCES vulkan_game.tactical_tokens(id) ON DELETE SET NULL,
 character_id uuid REFERENCES vulkan_game.characters(id) ON DELETE SET NULL,
 npc_id uuid REFERENCES vulkan_game.campaign_npcs(id) ON DELETE SET NULL,
 owner_id uuid REFERENCES vulkan_auth.users(id),
 kind text NOT NULL CHECK(kind IN('character','npc')),
 name text NOT NULL,
 dex_modifier integer NOT NULL,
 modifier integer,
 roll jsonb,
 score integer,
 position integer NOT NULL,
 removed boolean NOT NULL DEFAULT false
);
CREATE INDEX combat_entries_run ON vulkan_game.combat_entries(run_id,position,id);
ALTER TABLE vulkan_game.combats ENABLE ROW LEVEL SECURITY;
ALTER TABLE vulkan_game.combat_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY server_only ON vulkan_game.combats TO vulkan_app USING(true) WITH CHECK(true);
CREATE POLICY server_only ON vulkan_game.combat_entries TO vulkan_app USING(true) WITH CHECK(true);
REVOKE ALL ON vulkan_game.combats,vulkan_game.combat_entries FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON vulkan_game.combats,vulkan_game.combat_entries TO vulkan_app;
INSERT INTO vulkan_game.schema_versions(version) VALUES(18);
COMMIT;
