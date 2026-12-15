-- 0.2.4. Ejecutar completo una vez después de 002. Conserva fichas y cuentas.
BEGIN;
SELECT pg_advisory_xact_lock(81642);
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM vulkan_game.schema_versions WHERE version=3) THEN
    RAISE EXCEPTION 'La migración de retratos ya está aplicada.';
  END IF;
END $$;
CREATE TABLE vulkan_game.portraits (
  id uuid PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES vulkan_auth.users(id),
  operation_id uuid NOT NULL,
  fingerprint text NOT NULL,
  bytes integer NOT NULL CHECK (bytes BETWEEN 1 AND 2000000),
  state text NOT NULL CHECK (state IN ('reserved','ready','deleting','deleted')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(owner_id,operation_id)
);
CREATE INDEX portraits_owner ON vulkan_game.portraits(owner_id);
ALTER TABLE vulkan_game.portraits ENABLE ROW LEVEL SECURITY;
CREATE POLICY server_only ON vulkan_game.portraits TO vulkan_app USING (true) WITH CHECK (true);
REVOKE ALL ON vulkan_game.portraits FROM PUBLIC, anon, authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON vulkan_game.portraits TO vulkan_app;
ALTER TABLE vulkan_game.characters DROP CONSTRAINT characters_portrait_check;
ALTER TABLE vulkan_game.characters ALTER COLUMN portrait TYPE uuid USING portrait::uuid;
ALTER TABLE vulkan_game.characters ADD CONSTRAINT characters_portrait_fkey FOREIGN KEY (portrait) REFERENCES vulkan_game.portraits(id);
CREATE INDEX characters_portrait ON vulkan_game.characters(portrait) WHERE portrait IS NOT NULL;
INSERT INTO vulkan_game.schema_versions(version) VALUES(3);
COMMIT;
