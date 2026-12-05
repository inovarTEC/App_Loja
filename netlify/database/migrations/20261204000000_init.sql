-- Esquema inicial. A Netlify aplica este arquivo automaticamente no deploy.
-- NUNCA edite nem renomeie uma migração já aplicada: crie uma nova com número maior.

CREATE TABLE accounts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email       TEXT NOT NULL UNIQUE,
  pass_hash   TEXT NOT NULL,
  store_name  TEXT NOT NULL DEFAULT '',
  trial_end   TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE entitlements (
  account_id  UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  app_id      TEXT NOT NULL,
  tier        INTEGER NOT NULL,
  period      TEXT NOT NULL,
  period_end  TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (account_id, app_id)
);

CREATE TABLE payments (
  mp_payment_id TEXT PRIMARY KEY,
  account_id    UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  app_id        TEXT NOT NULL,
  plan_key      TEXT NOT NULL,
  amount        NUMERIC(10,2) NOT NULL,
  status        TEXT NOT NULL,
  raw           JSONB,
  granted_at    TIMESTAMPTZ,
  revoked_at    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX payments_account_idx ON payments (account_id, app_id);

CREATE TABLE backups (
  account_id  UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  app_id      TEXT NOT NULL,
  version     INTEGER NOT NULL,
  data        BYTEA NOT NULL,
  bytes       INTEGER NOT NULL,
  updated_by  TEXT,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, app_id)
);

CREATE TABLE devices (
  account_id  UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  app_id      TEXT NOT NULL,
  device_id   TEXT NOT NULL,
  last_seen   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, app_id, device_id)
);

CREATE TABLE login_attempts (
  id     BIGSERIAL PRIMARY KEY,
  kind   TEXT NOT NULL,
  email  TEXT,
  ip     TEXT,
  ok     BOOLEAN NOT NULL,
  at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX login_attempts_idx ON login_attempts (kind, at);
