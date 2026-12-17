-- 0.4.1: ejecutar completo una vez, después de 005. Migración aditiva.
BEGIN;
SELECT pg_advisory_xact_lock(81642);
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=5) THEN RAISE EXCEPTION 'Aplica primero 005_narracion.sql.'; END IF;
 IF EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=6) THEN RAISE EXCEPTION 'La migración 006 ya está aplicada.'; END IF;
END $$;
ALTER TABLE vulkan_game.narrative_state
 ADD COLUMN mode text NOT NULL DEFAULT 'narrative' CHECK(mode IN('narrative','tactical')),
 ADD COLUMN map_image_id uuid,
 ADD COLUMN grid_size integer NOT NULL DEFAULT 64 CHECK(grid_size BETWEEN 16 AND 200),
 ADD COLUMN grid_visible boolean NOT NULL DEFAULT true,
 ADD CONSTRAINT map_campaign_scope FOREIGN KEY(map_image_id,campaign_id) REFERENCES vulkan_game.campaign_images(id,campaign_id);
CREATE TABLE vulkan_game.gm_notes (
 campaign_id uuid NOT NULL REFERENCES vulkan_game.campaigns(id),
 owner_id uuid NOT NULL REFERENCES vulkan_auth.users(id),
 content text NOT NULL DEFAULT '' CHECK(length(content)<=30000),
 version integer NOT NULL DEFAULT 1 CHECK(version>0),
 PRIMARY KEY(campaign_id,owner_id)
);
CREATE TABLE vulkan_game.campaign_npcs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 campaign_id uuid NOT NULL REFERENCES vulkan_game.campaigns(id),
 name text NOT NULL CHECK(length(btrim(name)) BETWEEN 1 AND 80),
 description text NOT NULL DEFAULT '' CHECK(length(description)<=4000),
 image_id uuid,
 visible boolean NOT NULL DEFAULT false,
 version integer NOT NULL DEFAULT 1 CHECK(version>0),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(image_id,campaign_id) REFERENCES vulkan_game.campaign_images(id,campaign_id)
);
CREATE INDEX campaign_npcs_campaign ON vulkan_game.campaign_npcs(campaign_id,created_at,id);
CREATE TABLE vulkan_game.lobby_connections (
 campaign_id uuid NOT NULL REFERENCES vulkan_game.campaigns(id),
 connection_id uuid NOT NULL,
 encounter_id uuid NOT NULL,
 user_id uuid NOT NULL REFERENCES vulkan_auth.users(id),
 sid_hash text NOT NULL,
 sequence bigint NOT NULL CHECK(sequence>=1),
 expires_at timestamptz NOT NULL,
 PRIMARY KEY(campaign_id,connection_id),
 FOREIGN KEY(encounter_id,campaign_id) REFERENCES vulkan_game.encounters(id,campaign_id)
);
CREATE INDEX lobby_connections_expiry ON vulkan_game.lobby_connections(campaign_id,expires_at);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['gm_notes','campaign_npcs','lobby_connections'] LOOP
  EXECUTE format('ALTER TABLE vulkan_game.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE POLICY server_only ON vulkan_game.%I TO vulkan_app USING(true) WITH CHECK(true)',t);
  EXECUTE format('REVOKE ALL ON vulkan_game.%I FROM PUBLIC,anon,authenticated',t);
  EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON vulkan_game.%I TO vulkan_app',t);
 END LOOP;
END $$;
INSERT INTO vulkan_game.schema_versions(version) VALUES(6);
COMMIT;
