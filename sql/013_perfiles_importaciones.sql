-- 0.6.0 · una vez, completo, después de 012. No cambia IDs ni vínculos.
BEGIN;
SELECT pg_advisory_xact_lock(81641);
SELECT pg_advisory_xact_lock(81642);
DO $$ DECLARE item record; BEGIN
 IF NOT EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=12) THEN RAISE EXCEPTION 'Aplica primero SQL 012.'; END IF;
 IF EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=13) THEN RAISE EXCEPTION '013 ya está aplicada.'; END IF;
 FOR item IN SELECT conname FROM pg_constraint WHERE conrelid='vulkan_auth.users'::regclass AND contype='c' AND pg_get_constraintdef(oid) LIKE '%username%' LOOP
  EXECUTE format('ALTER TABLE vulkan_auth.users DROP CONSTRAINT %I',item.conname);
 END LOOP;
END $$;
ALTER TABLE vulkan_auth.users
 ADD COLUMN username_key text GENERATED ALWAYS AS (lower(username)) STORED,
 ADD COLUMN profile_portrait uuid REFERENCES vulkan_game.portraits(id),
 ADD COLUMN profile_version integer NOT NULL DEFAULT 1,
 ADD CONSTRAINT username_length CHECK(char_length(username) BETWEEN 3 AND 32 AND username !~ '[[:cntrl:]]');
-- UNIQUE(username) del SQL 001 ya utiliza users_username_key.
CREATE UNIQUE INDEX users_username_normalized_unique ON vulkan_auth.users(username_key);
CREATE TABLE vulkan_game.import_sources (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),actor_id uuid NOT NULL REFERENCES vulkan_auth.users(id),
 fingerprint text NOT NULL CHECK(fingerprint ~ '^[a-f0-9]{64}$'),kind text NOT NULL CHECK(kind IN('character','table')),
 target_id uuid NOT NULL,reference_ids uuid[] NOT NULL DEFAULT '{}',source jsonb NOT NULL CHECK(octet_length(source::text)<=160000),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),UNIQUE(actor_id,fingerprint)
);
ALTER TABLE vulkan_game.import_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY server_only ON vulkan_game.import_sources TO vulkan_app USING(true) WITH CHECK(true);
REVOKE ALL ON vulkan_game.import_sources FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON vulkan_game.import_sources TO vulkan_app;
-- No conservar una copia oculta de entidades que se eliminan desde la aplicación.
CREATE FUNCTION vulkan_game.remove_import_source() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER
 SET search_path=pg_catalog AS $$ BEGIN
 DELETE FROM vulkan_game.import_sources WHERE target_id=OLD.id OR OLD.id=ANY(reference_ids);
 RETURN OLD;
END $$;
REVOKE ALL ON FUNCTION vulkan_game.remove_import_source() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION vulkan_game.remove_import_source() TO vulkan_app;
CREATE TRIGGER remove_character_import AFTER DELETE ON vulkan_game.characters FOR EACH ROW EXECUTE FUNCTION vulkan_game.remove_import_source();
CREATE TRIGGER remove_npc_import AFTER DELETE ON vulkan_game.campaign_npcs FOR EACH ROW EXECUTE FUNCTION vulkan_game.remove_import_source();
CREATE TRIGGER remove_table_import AFTER DELETE ON vulkan_game.tactical_scenes FOR EACH ROW EXECUTE FUNCTION vulkan_game.remove_import_source();
INSERT INTO vulkan_game.schema_versions(version) VALUES(13);
COMMIT;
