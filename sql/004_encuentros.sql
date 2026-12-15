-- Etapa 3 / 0.3.0. Ejecutar completo UNA VEZ, después de 001, 002 y 003.
-- No borra datos ni cambia contraseñas, retratos o campos de ficha.
BEGIN;
SELECT pg_advisory_xact_lock(81642);
DO $$ BEGIN
  IF NOT EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=3) THEN
    RAISE EXCEPTION 'Aplica primero la migración 003 de retratos.';
  END IF;
  IF EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=4) THEN
    RAISE EXCEPTION 'La migración 004 ya fue aplicada. No la repitas.';
  END IF;
END $$;
CREATE TABLE vulkan_game.encounters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES vulkan_game.campaigns(id),
  number integer NOT NULL CHECK(number>0),
  title text NOT NULL DEFAULT '' CHECK(length(title)<=100),
  state text NOT NULL DEFAULT 'active' CHECK(state IN('active','paused','ended')),
  pause_reason text CHECK(pause_reason IN('manual','absence','gm_changed')),
  slot integer CHECK(slot BETWEEN 1 AND 3),
  gm_id uuid NOT NULL REFERENCES vulkan_auth.users(id),
  gm_valid_until timestamptz NOT NULL,
  gm_missing_since timestamptz,
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  started_by uuid NOT NULL REFERENCES vulkan_auth.users(id),
  ended_at timestamptz,
  ended_by uuid REFERENCES vulkan_auth.users(id),
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  UNIQUE(campaign_id,number),
  CHECK((state='ended')=(ended_at IS NOT NULL)),
  CHECK((state='ended')=(ended_by IS NOT NULL)),
  CHECK((state='ended')=(slot IS NULL)),
  CHECK((state='paused')=(pause_reason IS NOT NULL))
);
-- Defensa adicional al bloqueo transaccional: nunca existen cuatro plazas abiertas.
CREATE UNIQUE INDEX encounters_open_slot ON vulkan_game.encounters(slot) WHERE state<>'ended';
CREATE UNIQUE INDEX encounters_one_open_campaign ON vulkan_game.encounters(campaign_id) WHERE state<>'ended';
CREATE INDEX encounters_history ON vulkan_game.encounters(campaign_id,number DESC);
CREATE TABLE vulkan_game.encounter_connections (
  encounter_id uuid NOT NULL REFERENCES vulkan_game.encounters(id) ON DELETE CASCADE,
  connection_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES vulkan_auth.users(id),
  sid_hash text NOT NULL,
  sequence bigint NOT NULL CHECK(sequence>=0),
  expires_at timestamptz NOT NULL,
  closed boolean NOT NULL DEFAULT false,
  PRIMARY KEY(encounter_id,connection_id)
);
CREATE INDEX encounter_connections_user ON vulkan_game.encounter_connections(user_id);
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['encounters','encounter_connections'] LOOP
    EXECUTE format('ALTER TABLE vulkan_game.%I ENABLE ROW LEVEL SECURITY',t);
    EXECUTE format('CREATE POLICY server_only ON vulkan_game.%I TO vulkan_app USING(true) WITH CHECK(true)',t);
    EXECUTE format('REVOKE ALL ON vulkan_game.%I FROM PUBLIC,anon,authenticated',t);
    EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON vulkan_game.%I TO vulkan_app',t);
  END LOOP;
END $$;
INSERT INTO vulkan_game.schema_versions(version) VALUES(4);
COMMIT;
