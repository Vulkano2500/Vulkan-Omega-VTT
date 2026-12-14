-- Ejecutar MANUALMENTE una sola vez en un proyecto Supabase de pruebas vacío.
-- No modifica las tablas ni las identidades de Supabase Auth.
BEGIN;
CREATE ROLE vulkan_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
CREATE SCHEMA vulkan_auth;
REVOKE ALL ON SCHEMA vulkan_auth FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA vulkan_auth TO vulkan_app;

CREATE TABLE vulkan_auth.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9_]{3,32}$'),
  password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'player' CHECK (role IN ('admin', 'player')),
  active boolean NOT NULL DEFAULT true,
  auth_version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX one_administrator ON vulkan_auth.users (role) WHERE role = 'admin';

CREATE TABLE vulkan_auth.links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE,
  kind text NOT NULL CHECK (kind IN ('register', 'recover')),
  label text NOT NULL CHECK (length(label) BETWEEN 1 AND 80),
  target_user_id uuid REFERENCES vulkan_auth.users(id),
  created_by uuid NOT NULL REFERENCES vulkan_auth.users(id),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL DEFAULT clock_timestamp() + interval '1 hour',
  used_at timestamptz,
  revoked_at timestamptz,
  CHECK ((kind = 'register' AND target_user_id IS NULL) OR (kind = 'recover' AND target_user_id IS NOT NULL))
);
CREATE INDEX links_target ON vulkan_auth.links(target_user_id);

-- Estructura requerida por connect-pg-simple; nunca expuesta a la Data API.
CREATE TABLE vulkan_auth.sessions (
  sid varchar NOT NULL PRIMARY KEY,
  sess json NOT NULL,
  expire timestamp(6) NOT NULL
);
CREATE INDEX sessions_expiry ON vulkan_auth.sessions(expire);
CREATE TABLE vulkan_auth.access_sessions (
  sid_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES vulkan_auth.users(id),
  auth_version integer NOT NULL,
  last_activity timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX access_sessions_user ON vulkan_auth.access_sessions(user_id);
CREATE INDEX access_sessions_activity ON vulkan_auth.access_sessions(last_activity);
CREATE TABLE vulkan_auth.rate_limits (
  key text PRIMARY KEY,
  hits integer NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX rate_limits_expiry ON vulkan_auth.rate_limits(expires_at);

ALTER TABLE vulkan_auth.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE vulkan_auth.links ENABLE ROW LEVEL SECURITY;
ALTER TABLE vulkan_auth.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE vulkan_auth.access_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE vulkan_auth.rate_limits ENABLE ROW LEVEL SECURITY;
CREATE POLICY server_only ON vulkan_auth.users TO vulkan_app USING (true) WITH CHECK (true);
CREATE POLICY server_only ON vulkan_auth.links TO vulkan_app USING (true) WITH CHECK (true);
CREATE POLICY server_only ON vulkan_auth.sessions TO vulkan_app USING (true) WITH CHECK (true);
CREATE POLICY server_only ON vulkan_auth.access_sessions TO vulkan_app USING (true) WITH CHECK (true);
CREATE POLICY server_only ON vulkan_auth.rate_limits TO vulkan_app USING (true) WITH CHECK (true);
REVOKE ALL ON ALL TABLES IN SCHEMA vulkan_auth FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA vulkan_auth TO vulkan_app;
COMMIT;

-- Después, habilita LOGIN y una contraseña nueva para vulkan_app mediante
-- la administración del proveedor o una sesión SQL privada. Véase la guía.
