-- Etapa 2. Ejecutar completo UNA VEZ, después de 001_cuentas.sql.
-- No recrea cuentas ni cambia secretos. Revisar en base de pruebas primero.
BEGIN;
SELECT pg_advisory_xact_lock(81642);
CREATE SCHEMA IF NOT EXISTS vulkan_game;
REVOKE ALL ON SCHEMA vulkan_game FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA vulkan_game TO vulkan_app;
CREATE TABLE IF NOT EXISTS vulkan_game.schema_versions (
  version integer PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM vulkan_game.schema_versions WHERE version = 2) THEN
    RAISE EXCEPTION 'La etapa 2 ya fue aplicada. No es necesario repetirla.';
  END IF;
END $$;

CREATE TABLE vulkan_game.campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 100),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 4000),
  gm_id uuid NOT NULL REFERENCES vulkan_auth.users(id),
  pending_gm_id uuid REFERENCES vulkan_auth.users(id),
  archived boolean NOT NULL DEFAULT false,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX campaigns_gm ON vulkan_game.campaigns(gm_id);
CREATE TABLE vulkan_game.members (
  campaign_id uuid NOT NULL REFERENCES vulkan_game.campaigns(id),
  user_id uuid NOT NULL REFERENCES vulkan_auth.users(id),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (campaign_id, user_id)
);
CREATE INDEX members_user ON vulkan_game.members(user_id);
CREATE TABLE vulkan_game.invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES vulkan_game.campaigns(id),
  user_id uuid NOT NULL REFERENCES vulkan_auth.users(id),
  expires_at timestamptz NOT NULL DEFAULT clock_timestamp() + interval '7 days',
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','accepted','declined','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX invitations_pending ON vulkan_game.invitations(campaign_id, user_id) WHERE state = 'pending';
CREATE INDEX invitations_user ON vulkan_game.invitations(user_id);
CREATE TABLE vulkan_game.characters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES vulkan_auth.users(id),
  campaign_id uuid REFERENCES vulkan_game.campaigns(id),
  sheet jsonb NOT NULL CHECK (jsonb_typeof(sheet) = 'object'),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 4000),
  -- Sin cargas de imágenes en esta etapa. Solo NULL hasta integrar Storage.
  portrait text CHECK (portrait IS NULL),
  shared boolean NOT NULL DEFAULT false,
  structure_versions jsonb NOT NULL DEFAULT '{"race":0,"class_level":0,"level":0}',
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT shared OR campaign_id IS NOT NULL)
);
CREATE INDEX characters_owner ON vulkan_game.characters(owner_id);
CREATE INDEX characters_campaign ON vulkan_game.characters(campaign_id);
CREATE TABLE vulkan_game.private_notes (
  character_id uuid PRIMARY KEY REFERENCES vulkan_game.characters(id),
  content text NOT NULL DEFAULT '' CHECK (length(content) <= 16000),
  version integer NOT NULL DEFAULT 1
);
CREATE TABLE vulkan_game.requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  character_id uuid NOT NULL REFERENCES vulkan_game.characters(id),
  campaign_id uuid NOT NULL REFERENCES vulkan_game.campaigns(id),
  owner_id uuid NOT NULL REFERENCES vulkan_auth.users(id),
  kind text NOT NULL CHECK (kind IN ('join','structure','withdraw')),
  payload jsonb NOT NULL DEFAULT '{}',
  base_revisions jsonb NOT NULL DEFAULT '{}',
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','approved','rejected','cancelled')),
  reason text NOT NULL DEFAULT '',
  resolved_by uuid REFERENCES vulkan_auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
CREATE UNIQUE INDEX requests_one_pending ON vulkan_game.requests(character_id) WHERE state = 'pending';
CREATE INDEX requests_campaign ON vulkan_game.requests(campaign_id);
CREATE INDEX requests_owner ON vulkan_game.requests(owner_id);
CREATE TABLE vulkan_game.receipts (
  actor_id uuid NOT NULL REFERENCES vulkan_auth.users(id),
  operation_id uuid NOT NULL,
  fingerprint text NOT NULL,
  result jsonb NOT NULL,
  PRIMARY KEY (actor_id, operation_id)
);

-- Ninguna tabla está expuesta a anon/authenticated; las cuentas de Vulkan
-- se autorizan en Express. La cookie Passport no es una sesión Supabase Auth.
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['schema_versions','campaigns','members','invitations','characters','private_notes','requests','receipts'] LOOP
    EXECUTE format('ALTER TABLE vulkan_game.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY server_only ON vulkan_game.%I TO vulkan_app USING (true) WITH CHECK (true)', t);
  END LOOP;
END $$;
REVOKE ALL ON ALL TABLES IN SCHEMA vulkan_game FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA vulkan_game TO vulkan_app;
REVOKE INSERT, UPDATE, DELETE ON vulkan_game.schema_versions FROM vulkan_app;
INSERT INTO vulkan_game.schema_versions(version) VALUES (2);
COMMIT;
