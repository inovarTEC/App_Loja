-- Cupons, indicação e pedidos. Aplicada automaticamente no deploy.
-- Você edita as tabelas "coupons" e "settings" no painel da Netlify: Database > editor de dados.

-- ---------- Cupons (20 linhas prontas e DESLIGADAS: você só edita uma e liga) ----------
CREATE TABLE coupons (
  code                 TEXT PRIMARY KEY CHECK (code ~ '^[A-Z0-9_-]{3,30}$'),     -- maiúsculas, sem espaço
  percent              INTEGER NOT NULL DEFAULT 10 CHECK (percent BETWEEN 1 AND 90),
  valid_until          DATE,                                                      -- vazio = sem validade
  max_uses             INTEGER CHECK (max_uses IS NULL OR max_uses > 0),          -- vazio = sem limite
  uses                 INTEGER NOT NULL DEFAULT 0,                                -- o servidor controla
  first_purchase_only  BOOLEAN NOT NULL DEFAULT true,
  tiers                TEXT CHECK (tiers IS NULL OR tiers ~ '^[0-9]+(,[0-9]+)*$'),-- vazio = todos; ex.: 100,500
  active               BOOLEAN NOT NULL DEFAULT false,                            -- true liga, false desliga
  note                 TEXT
);
INSERT INTO coupons (code, note)
SELECT 'LIVRE' || lpad(n::text, 2, '0'), 'Linha livre: troque o código, o percentual e ligue "active"'
FROM generate_series(1, 20) AS n;

-- ---------- Regras da indicação e do preço mínimo ----------
CREATE TABLE settings (
  key    TEXT PRIMARY KEY,
  value  INTEGER NOT NULL CHECK (value >= 0),
  note   TEXT,
  CHECK (key <> 'desconto_indicado_percent' OR value <= 90)
);
INSERT INTO settings (key, value, note) VALUES
  ('bonus_dias', 30, 'Dias grátis que QUEM INDICOU ganha quando o indicado paga a primeira compra'),
  ('desconto_indicado_percent', 10, 'Desconto (%) do indicado na primeira compra (máximo 90)'),
  ('max_recompensas_ano', 12, 'Máximo de recompensas por quem indica, a cada 12 meses'),
  ('espera_dias', 7, 'Dias de espera depois do pagamento antes de liberar o bônus (protege contra estorno)'),
  ('preco_minimo', 20, 'Valor mínimo cobrado em reais: nenhum desconto leva o preço abaixo disso');

-- ---------- Indicação ----------
ALTER TABLE accounts
  ADD COLUMN ref_code    TEXT UNIQUE,
  ADD COLUMN referred_by UUID REFERENCES accounts(id) ON DELETE SET NULL,
  ADD COLUMN bonus_days  INTEGER NOT NULL DEFAULT 0;

CREATE TABLE referral_rewards (
  id          BIGSERIAL PRIMARY KEY,
  referrer_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  referred_id UUID NOT NULL UNIQUE REFERENCES accounts(id) ON DELETE CASCADE,   -- 1 recompensa por indicado
  payment_id  TEXT NOT NULL,
  days        INTEGER NOT NULL,
  status      TEXT NOT NULL CHECK (status IN ('pending', 'granted', 'revoked')),
  release_at  TIMESTAMPTZ NOT NULL,
  granted_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX referral_rewards_referrer_idx ON referral_rewards (referrer_id, status);
CREATE INDEX referral_rewards_payment_idx ON referral_rewards (payment_id);

-- ---------- Pedidos: o valor esperado do pagamento fica gravado aqui ----------
CREATE TABLE orders (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id  UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  app_id      TEXT NOT NULL,
  plan_key    TEXT NOT NULL,
  list_price  NUMERIC(10,2) NOT NULL,
  amount      NUMERIC(10,2) NOT NULL,
  coupon_code TEXT,
  source      TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX orders_account_idx ON orders (account_id);
