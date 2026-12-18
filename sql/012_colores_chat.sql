-- 0.5.7. Ejecutar completo una sola vez después de SQL 011.
-- No cambia ni elimina los mensajes existentes, incluidas las tiradas inmutables.
BEGIN;
SELECT pg_advisory_xact_lock(81642);
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=11) THEN RAISE EXCEPTION 'Aplica primero 011_chat_privado.sql.'; END IF;
 IF EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=12) THEN RAISE EXCEPTION '012 ya está aplicada.'; END IF;
END $$;
ALTER TABLE vulkan_game.members ADD COLUMN chat_color text
 CHECK(chat_color IN('#4c9dff','#32cee0','#34bfa3','#7cc76b','#e4c55b','#9b87e8','#c2a0f5','#cad6df'));
CREATE UNIQUE INDEX members_campaign_chat_color ON vulkan_game.members(campaign_id,chat_color)
 WHERE chat_color IS NOT NULL;
ALTER TABLE vulkan_game.chat_messages
 ADD COLUMN author_color text,
 ADD COLUMN author_is_gm boolean,
 ADD CONSTRAINT chat_author_style_complete CHECK((author_color IS NULL)=(author_is_gm IS NULL)),
 ADD CONSTRAINT chat_author_color_allowed CHECK(author_color IS NULL OR
  (author_is_gm AND author_color='#dc143c') OR
  (NOT author_is_gm AND author_color IN('#4c9dff','#32cee0','#34bfa3','#7cc76b','#e4c55b','#9b87e8','#c2a0f5','#cad6df')));
-- Se conservan las políticas y permisos privados existentes; no se amplía acceso.
INSERT INTO vulkan_game.schema_versions(version) VALUES(12);
COMMIT;
