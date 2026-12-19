-- 0.6.6 · Ejecutar completo después de SQL 014. Conserva todas las sesiones existentes.
BEGIN;
SELECT pg_advisory_xact_lock(81642);
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=14) THEN RAISE EXCEPTION 'Aplica primero SQL 014.'; END IF;
 IF EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=15) THEN RAISE EXCEPTION 'SQL 015 ya está aplicada.'; END IF;
END $$;
ALTER TABLE vulkan_game.encounters
 ADD COLUMN registered_players integer CHECK(registered_players>=0),
 ADD COLUMN attendance_complete boolean NOT NULL DEFAULT false;
CREATE TABLE vulkan_game.encounter_attendance(
 encounter_id uuid NOT NULL REFERENCES vulkan_game.encounters(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES vulkan_auth.users(id),
 was_player boolean NOT NULL,
 PRIMARY KEY(encounter_id,user_id)
);
-- Solo se recuperan señales que todavía existen; no se inventa la asistencia perdida.
INSERT INTO vulkan_game.encounter_attendance(encounter_id,user_id,was_player)
 SELECT x.encounter_id,x.user_id,bool_or(x.user_id<>e.gm_id)
 FROM vulkan_game.encounter_connections x JOIN vulkan_game.encounters e ON e.id=x.encounter_id
 GROUP BY x.encounter_id,x.user_id;
UPDATE vulkan_game.encounters e SET registered_players=(SELECT count(*) FROM vulkan_game.members m
 JOIN vulkan_game.campaigns c ON c.id=m.campaign_id WHERE m.campaign_id=e.campaign_id AND m.user_id<>c.gm_id)
 WHERE e.state<>'ended';
ALTER TABLE vulkan_game.encounter_attendance ENABLE ROW LEVEL SECURITY;
CREATE POLICY server_only ON vulkan_game.encounter_attendance TO vulkan_app USING(true) WITH CHECK(true);
REVOKE ALL ON vulkan_game.encounter_attendance FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON vulkan_game.encounter_attendance TO vulkan_app;
INSERT INTO vulkan_game.schema_versions(version) VALUES(15);
COMMIT;
