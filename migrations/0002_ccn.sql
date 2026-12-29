-- CCN coordinator schema. Applied by the root migration runner.
CREATE TABLE IF NOT EXISTS ccn_participants (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  device_kind TEXT NOT NULL CHECK (device_kind IN ('desktop','laptop','mobile','server')),
  label TEXT NOT NULL DEFAULT '',
  consent_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  terms_version TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ,
  last_seen_at TIMESTAMPTZ,
  last_snapshot JSONB
);
CREATE TABLE IF NOT EXISTS ccn_tasks (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('dataset-shard','synthetic-example','unit-test','benchmark','model-evaluation')),
  payload_text TEXT NOT NULL,
  payload_sha256 TEXT NOT NULL CHECK (payload_sha256 ~ '^[a-f0-9]{64}$'),
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','leased','completed','cancelled','failed')),
  max_runtime_seconds INTEGER NOT NULL DEFAULT 30 CHECK (max_runtime_seconds BETWEEN 1 AND 30),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ccn_tasks_queue_idx ON ccn_tasks (status, expires_at, created_at);
CREATE TABLE IF NOT EXISTS ccn_leases (
  task_id TEXT PRIMARY KEY REFERENCES ccn_tasks(id) ON DELETE CASCADE,
  participant_id TEXT NOT NULL REFERENCES ccn_participants(id) ON DELETE CASCADE,
  lease_token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ccn_leases_participant_idx ON ccn_leases (participant_id, expires_at);
CREATE TABLE IF NOT EXISTS ccn_results (
  task_id TEXT PRIMARY KEY REFERENCES ccn_tasks(id) ON DELETE CASCADE,
  participant_id TEXT NOT NULL REFERENCES ccn_participants(id) ON DELETE CASCADE,
  result JSONB NOT NULL,
  result_sha256 TEXT NOT NULL CHECK (result_sha256 ~ '^[a-f0-9]{64}$'),
  received_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
