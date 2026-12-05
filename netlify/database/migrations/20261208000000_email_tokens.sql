-- Confirmação de e-mail e redefinição de senha. O campo "token" guarda o SHA-256 do código enviado (nunca o código em si).
ALTER TABLE accounts ADD COLUMN email_confirmed BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE email_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id  UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind        TEXT NOT NULL CHECK (kind IN ('confirm', 'reset')),
  token       TEXT NOT NULL UNIQUE,
  used        BOOLEAN NOT NULL DEFAULT false,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX email_tokens_account_idx ON email_tokens (account_id, kind);
