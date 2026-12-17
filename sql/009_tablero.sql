-- 0.5.0. Ejecutar completo UNA VEZ después de 008. No activa ni reemplaza mapas.
BEGIN;
SELECT pg_advisory_xact_lock(81642);
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=8) THEN RAISE EXCEPTION 'Aplica primero 008_galeria_npc.sql.'; END IF;
 IF EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=9) THEN RAISE EXCEPTION '009 ya está aplicada.'; END IF;
END $$;
ALTER TABLE vulkan_game.campaign_images DROP CONSTRAINT campaign_images_bytes_check;
ALTER TABLE vulkan_game.campaign_images
 ADD CONSTRAINT campaign_images_bytes_check CHECK(bytes BETWEEN 1 AND 16000000 AND (state<>'ready' OR bytes<=8000000)),
 ADD COLUMN width integer CHECK(width BETWEEN 1 AND 4096),
 ADD COLUMN height integer CHECK(height BETWEEN 1 AND 4096);
ALTER TABLE vulkan_game.campaign_npcs
 ADD COLUMN personal_portrait_id uuid REFERENCES vulkan_game.portraits(id),
 ADD COLUMN controller_id uuid REFERENCES vulkan_auth.users(id),
 ADD COLUMN requested_by uuid REFERENCES vulkan_auth.users(id),
 ADD COLUMN approval_state text NOT NULL DEFAULT 'approved' CHECK(approval_state IN('pending','approved','rejected'));
ALTER TABLE vulkan_game.narrative_scenes ADD COLUMN personal_portrait_id uuid REFERENCES vulkan_game.portraits(id);
ALTER TABLE vulkan_game.narrative_state ADD COLUMN presentation_personal_portrait_id uuid REFERENCES vulkan_game.portraits(id);
CREATE TABLE vulkan_game.tactical_scenes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),campaign_id uuid NOT NULL REFERENCES vulkan_game.campaigns(id),
 name text NOT NULL CHECK(length(btrim(name)) BETWEEN 1 AND 100),image_id uuid NOT NULL,
 width integer CHECK(width BETWEEN 1 AND 4096),height integer CHECK(height BETWEEN 1 AND 4096),
 grid_size integer NOT NULL DEFAULT 64 CHECK(grid_size BETWEEN 16 AND 200),
 grid_type text NOT NULL DEFAULT 'square' CHECK(grid_type IN('square','hex')),
 grid_visible boolean NOT NULL DEFAULT true,snap boolean NOT NULL DEFAULT true,
 meters_per_cell numeric NOT NULL DEFAULT 1.5 CHECK(meters_per_cell BETWEEN 0.1 AND 1000),
 fog_full boolean NOT NULL DEFAULT false,version integer NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),UNIQUE(id,campaign_id),
 FOREIGN KEY(image_id,campaign_id) REFERENCES vulkan_game.campaign_images(id,campaign_id)
);
CREATE INDEX tactical_scenes_campaign ON vulkan_game.tactical_scenes(campaign_id,created_at,id);
ALTER TABLE vulkan_game.narrative_state ADD COLUMN active_tactical_scene_id uuid;
ALTER TABLE vulkan_game.narrative_state ADD CONSTRAINT active_tactical_scope FOREIGN KEY(active_tactical_scene_id,campaign_id) REFERENCES vulkan_game.tactical_scenes(id,campaign_id);
INSERT INTO vulkan_game.tactical_scenes(campaign_id,name,image_id,grid_size,grid_visible)
 SELECT campaign_id,'Mapa anterior',map_image_id,grid_size,grid_visible FROM vulkan_game.narrative_state WHERE map_image_id IS NOT NULL;
UPDATE vulkan_game.narrative_state n SET active_tactical_scene_id=t.id FROM vulkan_game.tactical_scenes t WHERE t.campaign_id=n.campaign_id;
CREATE TABLE vulkan_game.tactical_tokens (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),scene_id uuid NOT NULL,campaign_id uuid NOT NULL,
 character_id uuid REFERENCES vulkan_game.characters(id) ON DELETE CASCADE,
 npc_id uuid REFERENCES vulkan_game.campaign_npcs(id) ON DELETE CASCADE,
 x double precision NOT NULL CHECK(x BETWEEN 0 AND 4096),y double precision NOT NULL CHECK(y BETWEEN 0 AND 4096),
 size numeric NOT NULL DEFAULT 1 CHECK(size BETWEEN 0.25 AND 8),visible boolean NOT NULL DEFAULT true,
 version integer NOT NULL DEFAULT 1,CHECK((character_id IS NOT NULL)<>(npc_id IS NOT NULL)),
 FOREIGN KEY(scene_id,campaign_id) REFERENCES vulkan_game.tactical_scenes(id,campaign_id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX tactical_character_once ON vulkan_game.tactical_tokens(scene_id,character_id) WHERE character_id IS NOT NULL;
CREATE UNIQUE INDEX tactical_npc_once ON vulkan_game.tactical_tokens(scene_id,npc_id) WHERE npc_id IS NOT NULL;
CREATE TABLE vulkan_game.tactical_marks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),scene_id uuid NOT NULL,campaign_id uuid NOT NULL,
 owner_id uuid NOT NULL REFERENCES vulkan_auth.users(id),kind text NOT NULL CHECK(kind IN('draw','fog')),
 data jsonb NOT NULL CHECK(jsonb_typeof(data)='object' AND octet_length(data::text)<=40000),
 revision integer NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(scene_id,campaign_id) REFERENCES vulkan_game.tactical_scenes(id,campaign_id) ON DELETE CASCADE
);
CREATE INDEX tactical_marks_scene ON vulkan_game.tactical_marks(scene_id,revision,id);
CREATE TABLE vulkan_game.map_uploads (
 image_id uuid PRIMARY KEY REFERENCES vulkan_game.campaign_images(id),total_bytes integer NOT NULL CHECK(total_bytes BETWEEN 1 AND 8000000),
 hash text NOT NULL CHECK(hash ~ '^[0-9a-f]{64}$'),final_bytes integer CHECK(final_bytes BETWEEN 1 AND 8000000),chunks jsonb NOT NULL DEFAULT '{}'::jsonb
);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['tactical_scenes','tactical_tokens','tactical_marks','map_uploads'] LOOP
  EXECUTE format('ALTER TABLE vulkan_game.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE POLICY server_only ON vulkan_game.%I TO vulkan_app USING(true) WITH CHECK(true)',t);
  EXECUTE format('REVOKE ALL ON vulkan_game.%I FROM PUBLIC,anon,authenticated',t);
  EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON vulkan_game.%I TO vulkan_app',t);
 END LOOP;
END $$;
INSERT INTO vulkan_game.schema_versions(version) VALUES(9);
COMMIT;
