-- 0.6.7 · Ejecutar completo una vez después de SQL 015.
BEGIN;
SELECT pg_advisory_xact_lock(81642);
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=15) THEN RAISE EXCEPTION 'Aplica primero SQL 015.'; END IF;
 IF EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=16) THEN RAISE EXCEPTION 'SQL 016 ya está aplicada.'; END IF;
END $$;
CREATE TABLE vulkan_game.personal_npcs(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL REFERENCES vulkan_auth.users(id),
 name text NOT NULL CHECK(length(btrim(name)) BETWEEN 1 AND 80),
 description text NOT NULL DEFAULT '' CHECK(length(description)<=4000),
 classification text NOT NULL CHECK(classification IN('pet','familiar')),
 portrait_id uuid REFERENCES vulkan_game.portraits(id),
 sheet jsonb NOT NULL DEFAULT '{}'::jsonb CHECK(jsonb_typeof(sheet)='object' AND octet_length(sheet::text)<=120000),
 version integer NOT NULL DEFAULT 1 CHECK(version>0),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX personal_npcs_owner ON vulkan_game.personal_npcs(owner_id,created_at);
ALTER TABLE vulkan_game.campaign_npcs ADD COLUMN personal_npc_id uuid REFERENCES vulkan_game.personal_npcs(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX campaign_personal_npc ON vulkan_game.campaign_npcs(campaign_id,personal_npc_id) WHERE personal_npc_id IS NOT NULL;
ALTER TABLE vulkan_game.personal_npcs ENABLE ROW LEVEL SECURITY;
CREATE POLICY server_only ON vulkan_game.personal_npcs TO vulkan_app USING(true) WITH CHECK(true);
REVOKE ALL ON vulkan_game.personal_npcs FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON vulkan_game.personal_npcs TO vulkan_app;
INSERT INTO vulkan_game.schema_versions(version) VALUES(16);
COMMIT;
