-- 0.4.3. Ejecutar completo UNA VEZ después de 006. No elimina miembros ni datos.
BEGIN;
SELECT pg_advisory_xact_lock(81642);
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=6) THEN RAISE EXCEPTION 'Aplica primero 006_sala_inmersiva.sql.'; END IF;
 IF EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=7) THEN RAISE EXCEPTION 'La migración 007 ya está aplicada.'; END IF;
END $$;
ALTER TABLE vulkan_game.campaigns
 ADD COLUMN ruleset text NOT NULL DEFAULT 'dnd5e-2014' CHECK(ruleset IN('dnd5e-2014')),
 ADD COLUMN player_capacity smallint NOT NULL DEFAULT 8 CHECK(player_capacity BETWEEN 1 AND 8),
 ADD COLUMN card_color text NOT NULL DEFAULT '#2b201c' CHECK(card_color ~ '^#[0-9a-fA-F]{6}$');
-- Se conservan los permisos/RLS existentes de campaigns. No se expone el esquema.
INSERT INTO vulkan_game.schema_versions(version) VALUES(7);
COMMIT;
