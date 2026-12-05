-- Segurança: suspensão manual de conta e trava do desconto de primeira compra.
-- Para suspender uma conta: UPDATE accounts SET suspended = true WHERE email = 'cliente@exemplo.com';
ALTER TABLE accounts ADD COLUMN suspended BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE orders ADD COLUMN first_discount BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX orders_first_discount_idx ON orders (account_id, created_at) WHERE first_discount;
