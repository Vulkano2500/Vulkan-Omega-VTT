-- 0.5.3. Ejecutar completo tras 009, con el rol postgres del SQL Editor.
-- No publica tablas de juego ni cambia la autenticación de Vulkan.
BEGIN;
SELECT pg_advisory_xact_lock(81642);
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=9) THEN RAISE EXCEPTION 'Aplica primero 009_tablero.sql.'; END IF;
 IF EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=10) THEN RAISE EXCEPTION '010 ya está aplicada.'; END IF;
END $$;
-- realtime.messages ya tiene RLS habilitada por Supabase; no alterar su propietario.
CREATE POLICY vulkan_receive ON realtime.messages FOR SELECT TO authenticated
 USING(extension='broadcast' AND realtime.topic() IN (SELECT jsonb_array_elements_text(COALESCE(auth.jwt()->'vulkan_read','[]'::jsonb))));
CREATE POLICY vulkan_send ON realtime.messages FOR INSERT TO authenticated
 WITH CHECK(extension='broadcast' AND realtime.topic()=auth.jwt()->>'vulkan_write');
-- Impide que otras políticas permisivas permitan suplantar un canal de Vulkan.
CREATE POLICY vulkan_receive_boundary ON realtime.messages AS RESTRICTIVE FOR SELECT TO authenticated
 USING(realtime.topic() NOT LIKE 'vulkan:%' OR (extension='broadcast' AND realtime.topic() IN (SELECT jsonb_array_elements_text(COALESCE(auth.jwt()->'vulkan_read','[]'::jsonb)))));
CREATE POLICY vulkan_send_boundary ON realtime.messages AS RESTRICTIVE FOR INSERT TO authenticated
 WITH CHECK(realtime.topic() NOT LIKE 'vulkan:%' OR (extension='broadcast' AND realtime.topic()=auth.jwt()->>'vulkan_write'));
INSERT INTO vulkan_game.schema_versions(version) VALUES(10);
COMMIT;
