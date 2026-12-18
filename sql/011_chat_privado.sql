-- 0.5.6. Ejecutar completo una vez después de 010. Conserva el historial existente.
BEGIN;
SELECT pg_advisory_xact_lock(81642);
DO $$ DECLARE table_name text; item record; BEGIN
 IF NOT EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=10) THEN RAISE EXCEPTION 'Aplica primero 010_realtime.sql.'; END IF;
 IF EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=11) THEN RAISE EXCEPTION '011 ya está aplicada.'; END IF;
 -- Los CHECK originales sin nombre pueden tener nombres distintos entre instalaciones.
 FOREACH table_name IN ARRAY ARRAY['chat_messages','chat_typing'] LOOP
  FOR item IN SELECT c.conname FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace
   WHERE n.nspname='vulkan_game' AND t.relname=table_name AND c.contype='c' AND pg_get_constraintdef(c.oid) LIKE '%audience%'
  LOOP EXECUTE format('ALTER TABLE vulkan_game.%I DROP CONSTRAINT %I',table_name,item.conname); END LOOP;
  EXECUTE format('ALTER TABLE vulkan_game.%I ADD CONSTRAINT %I CHECK(audience IN(''campaign'',''gm'',''self'',''private''))',table_name,table_name||'_audience_check');
  EXECUTE format('ALTER TABLE vulkan_game.%I ADD CONSTRAINT %I CHECK((audience IN(''gm'',''private''))=(recipient_id IS NOT NULL))',table_name,table_name||'_recipient_check');
 END LOOP;
END $$;
INSERT INTO vulkan_game.schema_versions(version) VALUES(11);
COMMIT;
