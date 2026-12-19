-- Account data and records for the game server.
CREATE TABLE IF NOT EXISTS players (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (char_length(name) BETWEEN 2 AND 24)
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_player_id_idx ON sessions (player_id);

CREATE TABLE IF NOT EXISTS catches (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  species_id TEXT NOT NULL,
  species_name TEXT NOT NULL,
  weight_kg NUMERIC(8, 3) NOT NULL CHECK (weight_kg > 0),
  tackle TEXT NOT NULL,
  bait TEXT NOT NULL,
  method TEXT NOT NULL,
  caught_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS catches_species_weight_idx ON catches (species_id, weight_kg DESC, caught_at, id);
CREATE INDEX IF NOT EXISTS catches_caught_at_idx ON catches (caught_at DESC);

CREATE TABLE IF NOT EXISTS weekly_record_rewards (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  species_id TEXT NOT NULL,
  catch_id BIGINT NOT NULL UNIQUE REFERENCES catches(id),
  player_id BIGINT NOT NULL REFERENCES players(id),
  amount INTEGER NOT NULL DEFAULT 1000 CHECK (amount > 0),
  awarded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS player_profiles (
  player_id BIGINT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  revision BIGINT NOT NULL DEFAULT 0,
  state JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE catches ADD COLUMN IF NOT EXISTS client_event_id UUID;
CREATE UNIQUE INDEX IF NOT EXISTS catches_player_event_idx ON catches (player_id, client_event_id);

CREATE TABLE IF NOT EXISTS weekly_leaders (
  species_id TEXT PRIMARY KEY,
  catch_id BIGINT REFERENCES catches(id),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  cycle_started_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Owner-requested credits, applied once to an existing account.
CREATE TABLE IF NOT EXISTS account_credit_grants (
  grant_key TEXT PRIMARY KEY,
  player_id BIGINT NOT NULL REFERENCES players(id),
  amount BIGINT NOT NULL CHECK (amount > 0),
  applied_at TIMESTAMPTZ
);

INSERT INTO account_credit_grants (grant_key, player_id, amount)
SELECT 'owner-danil-20261207', id, 1000000 FROM players WHERE name_key = 'danil'
ON CONFLICT (grant_key) DO NOTHING;

-- One shared tree for the public room. Finish time is kept across relay restarts.
CREATE TABLE IF NOT EXISTS holiday_tree (
  id SMALLINT PRIMARY KEY CHECK (id = 1),
  round_no INTEGER NOT NULL DEFAULT 1,
  ornaments INTEGER NOT NULL DEFAULT 0,
  finished_ms BIGINT NOT NULL DEFAULT 0
);
INSERT INTO holiday_tree(id) VALUES(1) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS holiday_offerings (
  player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  sale_id BIGINT NOT NULL,
  caught_ms BIGINT NOT NULL,
  revision BIGINT NOT NULL,
  PRIMARY KEY(player_id,sale_id)
);
