-- Netlify applies the SQL files directly. Keep the API's schema check compatible
-- with both Netlify and the standalone migration runner.
CREATE TABLE IF NOT EXISTS schema_migrations (
  name text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO schema_migrations (name) VALUES
  ('001_initial.sql'),
  ('002_commerce.sql'),
  ('003_farms.sql'),
  ('004_auth_rate_limits.sql')
ON CONFLICT (name) DO NOTHING;
