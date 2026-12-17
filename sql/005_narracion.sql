-- Etapa 4 / 0.4.0. Ejecutar completo UNA VEZ después de 001–004.
BEGIN;
SELECT pg_advisory_xact_lock(81642);
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=4) THEN RAISE EXCEPTION 'Aplica primero 004_encuentros.sql.'; END IF;
 IF EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=5) THEN RAISE EXCEPTION 'La migración 005 ya está aplicada.'; END IF;
END $$;
CREATE TABLE vulkan_game.campaign_images (
 id uuid PRIMARY KEY,
 campaign_id uuid NOT NULL REFERENCES vulkan_game.campaigns(id),
 owner_id uuid NOT NULL REFERENCES vulkan_auth.users(id),
 operation_id uuid NOT NULL,
 fingerprint text NOT NULL,
 bytes integer NOT NULL CHECK(bytes BETWEEN 1 AND 4000000),
 state text NOT NULL CHECK(state IN('reserved','ready','deleting','deleted')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(owner_id,operation_id),
 UNIQUE(id,campaign_id)
);
CREATE INDEX campaign_images_campaign ON vulkan_game.campaign_images(campaign_id);
ALTER TABLE vulkan_game.campaigns ADD COLUMN cover_image_id uuid REFERENCES vulkan_game.campaign_images(id);
ALTER TABLE vulkan_game.campaigns ADD CONSTRAINT cover_campaign_scope FOREIGN KEY(cover_image_id,id) REFERENCES vulkan_game.campaign_images(id,campaign_id);
CREATE TABLE vulkan_game.narrative_scenes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 campaign_id uuid NOT NULL REFERENCES vulkan_game.campaigns(id),
 kind text NOT NULL CHECK(kind IN('scene','presentation')),
 title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 120),
 description text NOT NULL DEFAULT '' CHECK(length(description)<=4000),
 image_id uuid REFERENCES vulkan_game.campaign_images(id),
 version integer NOT NULL DEFAULT 1 CHECK(version>0),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(id,campaign_id),
 FOREIGN KEY(image_id,campaign_id) REFERENCES vulkan_game.campaign_images(id,campaign_id)
);
CREATE INDEX narrative_scenes_campaign ON vulkan_game.narrative_scenes(campaign_id,created_at DESC,id);
CREATE TABLE vulkan_game.narrative_state (
 campaign_id uuid PRIMARY KEY REFERENCES vulkan_game.campaigns(id),
 scene_id uuid REFERENCES vulkan_game.narrative_scenes(id),
 scene_image_id uuid REFERENCES vulkan_game.campaign_images(id),
 scene jsonb,
 presentation_id uuid REFERENCES vulkan_game.narrative_scenes(id),
 presentation_image_id uuid REFERENCES vulkan_game.campaign_images(id),
 presentation jsonb,
 version integer NOT NULL DEFAULT 1,
 presentation_revision integer NOT NULL DEFAULT 0,
 activity_revision bigint NOT NULL DEFAULT 0,
 FOREIGN KEY(scene_id,campaign_id) REFERENCES vulkan_game.narrative_scenes(id,campaign_id),
 FOREIGN KEY(presentation_id,campaign_id) REFERENCES vulkan_game.narrative_scenes(id,campaign_id),
 FOREIGN KEY(scene_image_id,campaign_id) REFERENCES vulkan_game.campaign_images(id,campaign_id),
 FOREIGN KEY(presentation_image_id,campaign_id) REFERENCES vulkan_game.campaign_images(id,campaign_id)
);
INSERT INTO vulkan_game.narrative_state(campaign_id) SELECT id FROM vulkan_game.campaigns;
ALTER TABLE vulkan_game.encounters ADD CONSTRAINT encounters_campaign_identity UNIQUE(id,campaign_id);
CREATE TABLE vulkan_game.chat_messages (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 campaign_id uuid NOT NULL REFERENCES vulkan_game.campaigns(id),
 encounter_id uuid NOT NULL REFERENCES vulkan_game.encounters(id),
 author_id uuid NOT NULL REFERENCES vulkan_auth.users(id),
 character_name text NOT NULL DEFAULT '' CHECK(length(character_name)<=80),
 audience text NOT NULL CHECK(audience IN('campaign','gm','self')),
 recipient_id uuid REFERENCES vulkan_auth.users(id),
 kind text NOT NULL CHECK(kind IN('text','roll')),
 content text NOT NULL DEFAULT '' CHECK(length(content)<=4000),
 roll jsonb,
 deleted boolean NOT NULL DEFAULT false,
 edited_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 version integer NOT NULL DEFAULT 1,
 revision bigint NOT NULL,
 CHECK((kind='roll')=(roll IS NOT NULL)),
 CHECK((audience='gm')=(recipient_id IS NOT NULL)),
 FOREIGN KEY(encounter_id,campaign_id) REFERENCES vulkan_game.encounters(id,campaign_id)
);
CREATE INDEX chat_messages_campaign_id ON vulkan_game.chat_messages(campaign_id,id DESC);
CREATE INDEX chat_messages_revision ON vulkan_game.chat_messages(campaign_id,revision);
CREATE INDEX chat_messages_author_time ON vulkan_game.chat_messages(author_id,created_at DESC);
CREATE TABLE vulkan_game.chat_typing (
 campaign_id uuid NOT NULL REFERENCES vulkan_game.campaigns(id),
 connection_id uuid NOT NULL,
 user_id uuid NOT NULL REFERENCES vulkan_auth.users(id),
 sid_hash text NOT NULL,
 audience text NOT NULL CHECK(audience IN('campaign','gm','self')),
 recipient_id uuid REFERENCES vulkan_auth.users(id),
 sequence bigint NOT NULL CHECK(sequence>=1),
 expires_at timestamptz NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(campaign_id,connection_id)
);
CREATE FUNCTION vulkan_game.protect_confirmed_roll() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER AS $$
BEGIN
 IF OLD.kind='roll' THEN RAISE EXCEPTION 'Una tirada confirmada no se modifica ni elimina.'; END IF;
 IF TG_OP='UPDATE' AND NEW.kind<>OLD.kind THEN RAISE EXCEPTION 'No se cambia el tipo de una entrada.'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION vulkan_game.protect_confirmed_roll() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION vulkan_game.protect_confirmed_roll() TO vulkan_app;
CREATE TRIGGER confirmed_roll_immutable BEFORE UPDATE OR DELETE ON vulkan_game.chat_messages
 FOR EACH ROW EXECUTE FUNCTION vulkan_game.protect_confirmed_roll();
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['campaign_images','narrative_scenes','narrative_state','chat_messages','chat_typing'] LOOP
  EXECUTE format('ALTER TABLE vulkan_game.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE POLICY server_only ON vulkan_game.%I TO vulkan_app USING(true) WITH CHECK(true)',t);
  EXECUTE format('REVOKE ALL ON vulkan_game.%I FROM PUBLIC,anon,authenticated',t);
  EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON vulkan_game.%I TO vulkan_app',t);
 END LOOP;
END $$;
GRANT USAGE,SELECT ON SEQUENCE vulkan_game.chat_messages_id_seq TO vulkan_app;
INSERT INTO vulkan_game.schema_versions(version) VALUES(5);
COMMIT;
