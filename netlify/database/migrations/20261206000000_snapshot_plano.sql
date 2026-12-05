-- Guarda o plano que existia antes de cada pagamento liberado, para que um reembolso/estorno
-- devolva exatamente o nível e a validade anteriores (sem upgrade de graça).
ALTER TABLE payments ADD COLUMN prev_tier INTEGER;
ALTER TABLE payments ADD COLUMN prev_period TEXT;
ALTER TABLE payments ADD COLUMN prev_end TIMESTAMPTZ;
