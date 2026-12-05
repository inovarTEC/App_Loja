# Estoque da Loja: documento técnico para agentes de IA

Leia este arquivo inteiro antes de alterar qualquer coisa no projeto. Ele descreve o que o sistema faz, onde cada responsabilidade está, os contratos entre as partes, as regras que **não podem ser quebradas** e como fazer mudanças comuns. O idioma do produto e dos textos mostrados ao usuário é **português do Brasil**.

Fatos marcados com **(inferido)** foram deduzidos lendo o código do app original e podem ter detalhes não confirmados. O que está marcado como **não testado** nunca rodou contra o serviço real.

---

## 1. Resumo do sistema

- **Produto:** app de vendas, estoque, clientes e relatórios para lojas (100 a 1.000 produtos), vendido por assinatura (semestral ou anual) com plano grátis.
- **Cliente (front-end):** uma única página HTML, JavaScript e CSS puros, sem framework, instalável (PWA), **local-first**: todos os dados da loja ficam em `localStorage` no aparelho (chave `estoque_loja_v1`, limite de cerca de 5 MB). Vendas e leitura de código de barras nunca vão ao servidor.
- **Servidor:** Netlify Functions v2 (Node 20 ou superior, ESM). Rotas `/api/*`.
- **Banco:** Netlify Database (Postgres), acessado por `@netlify/database` (versão fixa 0.5.0) com `getDatabase().pool` (um `pg.Pool`).
- **Pagamento:** Mercado Pago Checkout Pro (preferência + `init_point`), com webhook assinado. Pagamento **pré-pago**, sem recorrência.
- **Hospedagem:** Netlify (plano Pro), repositório GitHub privado, deploy automático a cada push.
- **O servidor serve para:** conta e login, plano (validade, limites), pagamento, cupons, indicação e backup na nuvem. **Não** guarda vendas individualmente: guarda um backup compactado do banco inteiro de cada loja.

## 2. Mapa de arquivos

| Caminho | Responsabilidade |
|---|---|
| `config/planos.js` | **Fonte da verdade** de preços, limites, níveis, períodos, dias de teste/carência/retenção. Usado pelo servidor (import direto) e embutido no app pelo build (`PLANOS_CFG`) |
| `src/index.html` | Marcação da página. Blocos `<!-- build:css -->` e `<!-- build:js -->` são trocados pelo build |
| `src/css/app.css` | Estilos (inclui `.plb` e `.pl-use` do módulo de plano) |
| `src/js/10-plano.js` | **Módulo de plano**: conta, limites, avisos, cupom, indicação, checkout, nuvem. Carregado **antes** do app |
| `src/js/20-app.js` | O app original (vender, estoque, clientes, relatórios, gestão) com alterações pontuais (seção 6) |
| `src/static/` | `manifest.webmanifest` e ícones, copiados para `public/` |
| `src/sw.template.js` | Modelo do service worker (o build preenche `__HASH__` e `__SHELL__`) |
| `build.mjs` | Gera `public/` (concatena, minifica com esbuild se existir, calcula hash, gera `sw.js`, `_headers`, copia o zxing) |
| `netlify.toml` | Build, pasta publicada, pasta de funções, bundler esbuild, `included_files = ["config/planos.js"]` |
| `netlify/functions/*.js` | Uma rota por arquivo; só ligam rota a handler (`export default (req) => handler(req, deps())` e `export const config = { path }`) |
| `netlify/lib/handlers.js` | **Toda a lógica das rotas** (`register, login, me, quote, checkout, webhook, syncPush, syncPull`). Recebe `(req, deps)` |
| `netlify/lib/repo.js` | **Todo o SQL.** `makeRepo(getPool)`. Consultas sempre parametrizadas |
| `netlify/lib/plans.js` | Regras puras de plano: status, limites, carência, retenção, `addMonths`, chave do plano |
| `netlify/lib/pricing.js` | Regras puras de desconto: `normalizeCode`, `checkCoupon`, `applyDiscount` |
| `netlify/lib/mp.js` | Mercado Pago: `createPreference`, `getPayment`, `verifySignature` |
| `netlify/lib/security.js` | `hashPassword`, `verifyPassword` (scrypt), `signToken`, `verifyToken` (JWT HS256) |
| `netlify/lib/http.js` | `json`, `readJson` (limite de tamanho), `clientIp`, `bearer` |
| `netlify/lib/deps.js` | Monta dependências reais (repo, mp, env, now). Os testes injetam falsas |
| `netlify/database/migrations/*.sql` | Esquema do banco, aplicado no deploy. **Nunca editar uma migração já aplicada**: criar uma nova com número maior |
| `scripts/hash-senha.mjs` | Gera hash de senha para redefinição manual |
| `test/*.test.js` | Testes `node:test` (`npm test`) |

## 3. Fluxos principais

### 3.1 Plano grátis (sem conta)
O app roda 100% local. `planEff()` devolve o plano grátis quando não há token. Nenhuma chamada ao servidor.

### 3.2 Cadastro e teste
`POST /api/register` cria conta com `trial_end = agora + testeDias`. Aceita `ref` (código de indicação). O teste usa os limites do nível `cfg.teste.nivel` (500) **sem nuvem**.

### 3.3 Compra
1. App chama `POST /api/checkout {tier, period, coupon?}` (o app **nunca** envia preço).
2. Servidor calcula o preço (`precoFinal`), grava um **pedido** (`orders`) com o valor esperado e cria a preferência no Mercado Pago com `external_reference = "order:<uuid>"`, `notification_url = <site>/api/mp-webhook` e `back_urls` para `/?pagamento=ok|pendente|falhou`.
3. Resposta: `{ init_point, amount }`. O app faz `location.href = init_point`.
4. Mercado Pago chama `POST /api/mp-webhook?data.id=<id>&type=payment` com `x-signature` e `x-request-id`.
5. Webhook: valida assinatura, consulta `GET /v1/payments/<id>`, carrega o pedido, confere moeda BRL e valor, e chama `repo.recordPayment` (transação).
6. O cliente volta ao app; `planPos()` consulta `/api/me` até 8 vezes e mostra "Plano ativado" quando `status === 'active'` e `paid_at` for recente (menos de 30 minutos).

### 3.4 Nuvem
- `planSyncPush` envia `JSON.stringify(db)` compactado (gzip via `CompressionStream`; `raw` se não houver) em base64.
- Servidor valida plano com nuvem, descompacta (teto 16 MB), confere forma do JSON, **confere limites do plano** (`checkLimits`), controla aparelhos e grava com **controle de versão otimista** (`base_version`; 409 se desatualizado; `force: true` ignora).
- `planSyncPull` baixa o backup; o app substitui `db` (`fixDb(); save()`).
- Envio automático só quando há dados novos (`PL.dirty`) e passaram `syncHoras` horas.

### 3.5 Vencimento
Não há robô. O status é **calculado pela data** a cada uso (servidor e app).

## 4. Status e limites do plano

Estados (`computeStatus` em `plans.js`; espelhado em `planEff()` no app):

| status | Quando | Limites | Nuvem |
|---|---|---|---|
| `free` | sem conta, sem teste ou pagamento | `cfg.gratis` | não |
| `trial` | `trial_end` no futuro, sem plano pago | limites do nível `cfg.teste.nivel` | **não** |
| `active` | `agora <= period_end` | do nível comprado | sim |
| `grace` | até `carenciaDias` depois do vencimento | do nível comprado | sim |
| `expired` | passou da carência | **grátis** (no app) | não; o backup ainda pode ser baixado até `retencaoBackupDias` depois do vencimento (`canRestore`) |

Chaves de limite (em `cfg.*.limites`; `null` = sem limite): `p` produtos, `k` clientes, `f` funcionários, `e` despesas, `b` tipos de cartão (`db.s.mq.b`), `cred` clientes distintos com crediário em aberto (`db.a` com `pd` falso).

Outros atributos por nível: `logo` (logotipo no comprovante), `nuvem`, `aparelhos`.

**Onde cada limite é aplicado:** no app, via `planGate(k, arg)` (bloqueia cadastro e mostra toast) e `planCan('logo')`; no servidor, só para backups (`checkLimits` em `syncPush`) e aparelhos (`touchDevice`). O limite do plano grátis é só do app (burlável por design).

Plano é derivado de `entitlements` (por conta e `app_id`) + `accounts.trial_end`. `app_id` = `cfg.app` (`'loja'`); a estrutura permite vários apps compartilhando a conta.

## 5. Preços, cupons, indicação

### 5.1 Preço
`precoDe(tier, periodo)` lê `cfg.precos`. Chave de plano: `planKey(tier, periodo)` = `"loja:500:semestral"`; `parsePlanKey` valida.

### 5.2 Desconto (`pricing.js`, funções puras, trabalham em centavos)
- Um único desconto por compra: o **maior** entre cupom e indicação (`applyDiscount`).
- `final = max(preço com desconto, min(preço de tabela, preco_minimo))`: o piso nunca aumenta o preço de tabela.
- `checkCoupon(row, {tier, firstPurchase, now})` valida: `active`, `valid_until` (até 23:59:59 de Brasília, UTC-3), `max_uses` x `uses`, `tiers`, `first_purchase_only`, percentual de 1 a 90. Erros em português.
- Tentativas de cupom limitadas (`login_attempts` com `kind='coupon'`, 20 falhas em 15 minutos por IP).

### 5.3 Tabelas editadas manualmente pelo dono (editor de dados da Netlify)
- `coupons(code, percent, valid_until, max_uses, uses, first_purchase_only, tiers, active, note)`. Há 20 linhas `LIVRE01..LIVRE20` desligadas. Restrições `CHECK` no banco recusam formatos inválidos. `uses` só o servidor altera.
- `settings(key, value, note)`: `bonus_dias` (30), `desconto_indicado_percent` (10, máx. 90), `max_recompensas_ano` (12), `espera_dias` (7), `preco_minimo` (20). `repo.getSettings()` aplica padrões (`SETTINGS_PADRAO`) se faltar linha.

### 5.4 Indicação
- `accounts.ref_code` (8 caracteres, gerado sob demanda por `ensureRefCode` ao chamar `/api/me`), `accounts.referred_by`, `accounts.bonus_days`.
- `register` com `ref` válido e diferente do próprio e-mail grava `referred_by`.
- **Desconto do indicado:** só na primeira compra (`!hasPaid`) e só se `referred_by` existir.
- **Recompensa:** criada em `recordPayment` quando o pagamento do indicado é aprovado pela **primeira vez**: linha `referral_rewards` `pending` com `release_at = agora + espera_dias`. Unicidade por `referred_id`. Respeita `max_recompensas_ano`.
- **Liberação preguiçosa:** `repo.releaseRewards` roda dentro de `/api/me` (sem robô). Soma `days` ao `period_end` se o plano está ativo; senão soma em `accounts.bonus_days`, que entra na próxima compra.
- **Reversão:** reembolso ou `charged_back` do pagamento do indicado marca a recompensa `revoked` (e retira os dias se já tinha sido concedida).

## 6. Dados do app e mudanças feitas no `20-app.js`

### 6.1 Formato do banco local `db` (inferido)
Persistido em `localStorage['estoque_loja_v1']`. Criado/normalizado por `fixDb()`.

- `db.p`: objeto de produtos por código. Item: `{code, name, cat, cost, price, stock, min, max, alt[], t}` (`mkProd`).
- `db.c`: array de nomes de categoria. `db.k`: clientes `{id, name, tel, lim}`. `db.f`: funcionários. `db.e`: despesas.
- `db.m`: movimentos de estoque `{t, c, ty:'in'|'out', q, u, cu, s?, rt?, n?}`. `n` (nome do produto) é gravado ao excluir produto.
- `db.v`: vendas `{id, t, sub, dc, total, ch, en, pay, cli, fee, n, rate, band, items:[{n,q,u}]}`. Os itens guardam o **nome** do produto no momento da venda.
- `db.a`: parcelas do crediário `{id, sale, cli, i, of, due, v, pd}`; `pd` indica pago.
- `db.s`: configurações (`mq` = tipos de cartão `{mode,u,b[]}`, `logo` data URL, `lz`, `am`, `theme` etc.). Outros: `db.lc`, `db.ph`, `db.pr`, `db.ar` (arquivo mensal), `db.rt`, `db.aj`.

### 6.2 Armadilhas do app original
- `db`, `tab`, `cart`, `ck`, `edit` etc. são `let` globais de script clássico. Scripts diferentes **compartilham** esse escopo; o build concatena tudo em um arquivo.
- O HTML usa `onclick="nomeDaFuncao()"` em todo lugar. Portanto **não renomeie funções globais** nem ative `minifyIdentifiers` no build.
- Todas as gravações passam por `save()`. É o gancho único: foi alterado para chamar `planTouch()`.
- As telas são strings HTML montadas e inseridas com `innerHTML`; use sempre `esc()` em dados do usuário.

### 6.3 Alterações aplicadas ao app (por `split_patch.py` na origem; hoje já estão em `20-app.js`)
1. **Aba Plano** em Gestão (`GR`, `LBL.pl`, `render()` chama `viewPl()`); faixa de aviso inserida em `render()` por `planBanner()`.
2. **Limites:** `planGate('p')` em `saveProd` e `lcNewSave`; `planGate('k')` em `cliSave` e `ckSaveCli`; `planGate('f'|'e')` em `gSave`; `planGate('b')` em `addBand`; `planGate('cred', cli)` em `checkout`; `planCan('logo')` em `logoPick`.
3. **Comprovante:** logotipo só se `planCan('logo')`; rodapé `planMarca()` ("Feito com <nome>") no plano grátis (HTML e texto).
4. **Categoria no cadastro de produto:** campo `#pcn` e `prodCatNew()`, que cria e seleciona a categoria sem recarregar o formulário.
5. **Crediário:** `ckNewCliHTML()`, `ckNewCli()`, `ckSaveCli()` (cliente novo na própria tela de venda; evita duplicar nome).
6. **Excluir produto:** `delProd` grava o nome em `db.m[].n`; arquivo (`ar`) e devolução usam o nome gravado.
7. **Avisos:** `avisos()` ganha `sy` (lembrar de enviar) e `pe` (plano); `avCount()` e `viewAvs()` os mostram.
8. **Início:** `planInit()` é chamado antes do primeiro `render()`.

## 7. Módulo `10-plano.js` (referência rápida)

Constantes: `PLK='estoque_plano_v1'` (token, plano em cache, id do aparelho, última sincronização), `PLD='estoque_dirty'`, `PLR='estoque_ref'` (código de indicação guardado), objeto de estado `PL`.

| Função | Papel |
|---|---|
| `planEff()` | Plano efetivo local (limites, logo, nuvem, dias restantes), usando `PLANOS_CFG` e a data do aparelho |
| `planGate(k,arg)` / `planCan(f)` / `planMarca()` | Aplicação dos limites e recursos |
| `planBanner()` / `planAviso*()` | Avisos de vencimento (15, 7, 3, 1 dias) e de pagamento não identificado |
| `planApi(path,opt)` | `fetch` para `/api/<path>` com token, timeout de 25 s, mensagens em português; 401 faz logout |
| `planAuth('login'\|'register')`, `planLogout`, `planRefresh` | Conta |
| `planQuote(cupom)`, `planApplyCoupon()` | Preços com desconto |
| `planBuy(tier, periodo)` | Checkout; envia `{tier, period, coupon}` |
| `planPos(status)` | Retorno do Mercado Pago |
| `planSyncPush(manual, force)`, `planSyncPull()`, `planAuto()`, `planSyncDue()` | Nuvem |
| `planTouch()` | Chamado por `save()`; marca dados novos e incrementa `PL.chg` |
| `viewPl()` | Tela Gestão > Plano |
| `planInit()` | Carrega estado, registra service worker, captura `?ref=` e `?pagamento=`, agenda atualizações (consulta do plano no máximo a cada 6 h) |

Regra: o **servidor decide o plano**; o app só aplica. O app guarda `plan = {status, tier, period, end}` vindo de `/api/me`, e recalcula expiração localmente pela data.

## 8. API (todas JSON; erros: `{ "error": "mensagem em português" }`)

Autenticação: header `Authorization: Bearer <token>` (JWT HS256, 30 dias, `sub` = id da conta). A conta é recarregada do banco a cada chamada.

| Rota | Método | Entrada | Saída (sucesso) | Erros notáveis |
|---|---|---|---|---|
| `/api/register` | POST | `{email, password(8-128), store_name?, ref?, device_id?}` | 201 `{token, email, store_name, plan}` | 400, 409 (e-mail repetido), 429 (10 cadastros/h por IP) |
| `/api/login` | POST | `{email, password, device_id?}` | 200 igual ao cadastro | 401, 403 (`suspended` ou `device_limit`), 429 (15 falhas/15 min por IP; sem bloqueio por e-mail, para ninguém travar a conta de outro) |
| `/api/me` | GET | auth, query `device_id` | `{email, store_name, plan, paid_at, backup, referral:{code, invited, paid, days_granted, days_pending, days_saved, rules}}` | 401, 403 (`suspended` ou `device_limit`) |
| `/api/quote` | POST | auth, `{coupon?}` | `{items:[{tier, period, list, final, percent, source}], coupon, referral_percent}` | 422 (cupom inválido), 429 |
| `/api/checkout` | POST | auth, `{tier, period, coupon?}` | `{init_point, amount}` | 400, 409 (já existe pedido com desconto de primeira compra nos últimos 30 min), 422, 500 (MP não configurado), 502 |
| `/api/mp-webhook` | POST | query `data.id`, `type=payment`; headers `x-signature`, `x-request-id` | 200 (`ok`/`ignorado`) | 401 assinatura inválida; 500 se faltar segredo. Só aceita `external_reference` no formato `order:<id>`; o formato antigo `conta\|plano` é ignorado |
| `/api/sync-push` | POST | auth, `{device_id, base_version, enc:'gzip'\|'raw', data(base64), force?}` | `{version, bytes}` | 400, 403 (sem nuvem/aparelhos), 409 (versão antiga, traz `server_version`), 413, 422 (passa dos limites, traz `violations`) |
| `/api/confirm-email` | GET | query `token` | HTML "E-mail confirmado!" | 400, 410 |
| `/api/forgot-password` | POST | `{email}` | 200 `{ok:true}` (sempre) | 429 |
| `/api/reset-password` | POST | `{token, password}` | 200 | 400, 410 |
| `/api/sync-pull` | GET | auth, query `device_id` (obrigatório em plano com nuvem), `raw=1` opcional | `{version, enc, data}` | 400 (sem `device_id`), 403, 404 |

`plan` na resposta: `{status, tier?, period?, end?, days_left?}` com `end` em milissegundos.

Erros 403 podem trazer `code`: `suspended` (conta suspensa pelo dono; vale para qualquer rota autenticada) ou `device_limit` (aparelho novo além do limite do plano; checado no login, no cadastro e no `/api/me` quando o plano tem nuvem; aparelhos contam se vistos nos últimos 90 dias). Ao receber esses códigos, o app desconecta a conta (`planLogout(true)`) e mostra a mensagem. O app reconsulta `/api/me` a cada 4 horas quando está online (timer de 15 min que confere `PLCHK`); offline continua funcionando com o plano guardado.

## 9. Banco de dados

Migrações em `netlify/database/migrations/`: `20261204000000_init.sql`, `20261205000000_cupons_indicacao.sql`, `20261206000000_snapshot_plano.sql` (guarda o plano anterior no pagamento, para o reembolso devolver o nível e a data certos) e `20261207000000_seguranca.sql` (`accounts.suspended`, `orders.first_discount`) e `20261208000000_email_tokens.sql` (tabela `email_tokens`, coluna `accounts.email_confirmed`).

| Tabela | Conteúdo |
|---|---|
| `accounts` | `id` (uuid), `email` (único), `pass_hash`, `store_name`, `trial_end`, `ref_code`, `referred_by`, `bonus_days`, `suspended` (bool; `true` barra a conta em todas as rotas) |
| `entitlements` | PK `(account_id, app_id)`: `tier`, `period`, `period_end` |
| `payments` | PK `mp_payment_id`; `account_id`, `plan_key`, `amount`, `status`, `raw`, `granted_at`, `revoked_at` |
| `orders` | `id`, `account_id`, `plan_key`, `list_price`, `amount` (valor esperado), `coupon_code`, `source`, `first_discount` (bool; pedido com desconto de primeira compra) |
| `coupons`, `settings` | Editadas manualmente (seção 5.3) |
| `referral_rewards` | `referrer_id`, `referred_id` (único), `payment_id`, `days`, `status` (`pending`/`granted`/`revoked`), `release_at` |
| `backups` | PK `(account_id, app_id)`: `version`, `data` (gzip, bytea), `bytes`, `updated_at` |
| `devices` | PK `(account_id, app_id, device_id)`: `last_seen` |
| `login_attempts` | `kind` (`login`/`register`/`coupon`), `email`, `ip`, `ok`, `at` (limpeza ocasional) |

Acesso: `getDatabase().pool` (pg). Use `pool.query(text, params)` e, para transações, `pool.connect()`.

## 10. Regras que não podem ser quebradas

1. **Nunca confie em preço, plano ou valor vindo do app.** O preço é calculado no servidor e o webhook confere contra o `orders.amount`.
2. **Webhook:** validar assinatura **e** consultar o pagamento na API do Mercado Pago **e** conferir moeda, valor e pedido. Liberar uma vez só por pagamento (`granted_at IS NULL`, tudo na mesma transação).
3. **Nunca registrar nem devolver** `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `JWT_SECRET` ou hashes de senha. Segredos só em variáveis de ambiente da Netlify; `.env` fica fora do Git.
4. **Todo SQL parametrizado.** Nunca concatenar entrada do usuário em consulta.
5. **Não renomear funções globais do app** e não ativar `minifyIdentifiers` (o HTML usa `onclick`).
6. **Nunca editar migração já aplicada.** Criar nova.
7. **Não apagar dados do cliente** ao vencer o plano; apenas bloquear novos cadastros.
8. **Um desconto por compra**, cupom só consome `uses` quando o pagamento é aprovado, recompensa só com pagamento aprovado e é revertida em reembolso ou estorno.
9. **Sem robôs agendados** sem necessidade: o vencimento é calculado pela data e as recompensas são liberadas quando o dono abre o app (decisão de custo).
10. **Tokens de e-mail armazenados como hash SHA-256** no banco; nunca o token bruto. E-mail de confirmação não bloqueia o acesso (fase gradual).
11. **Mensagens ao usuário em português do Brasil.** Textos longos de interface passam por `esc()` ao entrar em `innerHTML`.

## 11. Build, execução e testes

- `npm run build` executa `build.mjs`: lê `config/planos.js`, concatena `PLANOS_CFG` + `src/js/*.js` (ordem alfabética: `10-plano.js`, `20-app.js`), minifica com esbuild (`minifyWhitespace`, `minifySyntax`, sem `minifyIdentifiers`), calcula o hash, grava `public/` (`index.html`, `app.min.js`, `app.css`, `sw.js`, `manifest.webmanifest`, ícones, `_headers`) e copia o leitor de código de barras de `node_modules/@zxing/library` (senão usa o CDN jsdelivr).
- `_headers` (gerado) define CSP (`script-src 'self' 'unsafe-inline'`, porque o app usa `onclick`), `X-Frame-Options`, HSTS e cache longo para `app.min.js` e `app.css`; `index.html`, `sw.js` e manifesto sem cache.
- Service worker: rede primeiro para navegação (com cópia no cache), cache primeiro para arquivos, **nunca** cacheia `/api/*` nem `/.netlify/*`. O nome do cache muda com o hash do build.
- `npm test` roda `node --test`: segurança (senha, JWT), assinatura do webhook, regras de plano e de preço, rotas com banco falso e SQL de pagamento e indicação com banco simulado. **Os testes não validam sintaxe SQL contra um Postgres real.**
- `npm run dev` faz o build e roda `netlify dev` (exige Netlify CLI atualizada).
- Variáveis de ambiente: `JWT_SECRET` (mínimo 32 caracteres), `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` (remetente verificado no Brevo), `BREVO_SENDER_NAME` (opcional); `URL`/`SITE_URL` automáticas na Netlify.

## 12. Estratégia de custo (créditos da Netlify)

Decisões deliberadas; não as desfaça sem medir:

- App local-first: vender e consultar produto não usam servidor nem banco.
- Plano grátis totalmente local (sem conta, sem banco).
- Backup em **um único envio compactado** (`syncPush`), só se houver mudança e após `syncHoras` (padrão 12). O custo do banco é dominado pelo **tempo ligado**; envios dispersos o mantêm ligado.
- Consulta do plano a cada 4 horas quando online; token sem consulta ao banco para dados do plano (o plano vem de `/api/me`).
- Sem cron; cálculo de vencimento por data; liberação de recompensas sob demanda.
- Cupons e regras no **banco** (editáveis sem deploy, evitando 15 créditos por deploy); preços e limites no arquivo (mudam pouco e o app os usa offline).
- Cache longo dos arquivos do app, service worker, leitor de código de barras hospedado junto.
- Limites de tamanho de corpo, de descompressão e de tentativas.
- Medir antes de otimizar mais: o consumo real **não foi medido** (sem acesso à Netlify real).

## 13. Receitas para mudanças comuns

| Mudança | Onde mexer |
|---|---|
| Mudar preço, limite, período ou nível | Só `config/planos.js`. O servidor e o app (via build) acompanham. Para novo período, também garanta rótulo e meses em `periodos` |
| Novo limite (ex.: `x`) | `cfg.*.limites`, rótulo em `PLROT` (`10-plano.js`), chamada `planGate('x')` no ponto de cadastro, contagem em `planCount`, e (se vier no backup) `checkLimits` em `plans.js` |
| Novo nível de plano | Entrada em `niveis` e `precos`; nenhuma alteração de código |
| Nova regra de cupom | Coluna na migração nova (nunca editar a antiga), `getCoupon` em `repo.js`, `checkCoupon` em `pricing.js`, testes |
| Nova rota | Arquivo em `netlify/functions/`, handler em `handlers.js` (com `wrap`), SQL em `repo.js`, teste com `fakeRepo` em `test/helpers.js` |
| Novo app vendido na mesma conta | Novo `cfg.app` e linhas em `entitlements` com outro `app_id` (hoje `cfg.app` é único por implantação) |
| Recuperação de senha por e-mail | Não existe; exige serviço de e-mail e novas tabelas e rotas |
| Pagamento recorrente | Não existe; o fluxo é pré-pago |

## 14. Limitações e pontos em aberto

- Não testado com Netlify Database, Mercado Pago e build da Netlify reais.
- Limite do plano grátis burlável no aparelho.
- Confirmação de e-mail implementada (Brevo); acesso não é bloqueado para quem não confirmou (fase gradual). Recuperação de senha via link por e-mail.
- Sem verificação em duas etapas.
- Teste grátis por conta (várias contas possíveis).
- Backup é o banco inteiro (um registro por loja); com mais de um aparelho há conflito por versão e a resolução é manual (restaurar ou substituir).
- Dados limitados a cerca de 5 MB por causa do `localStorage`.
- Nenhuma rotina apaga backups antigos ou contas inativas.
- Dados pessoais de clientes das lojas: política de privacidade e termos de uso (LGPD) não estão incluídos.
- Detalhes do formato do banco local do app (seção 6.1) são **inferidos**; confirme no código antes de mudar estruturas.
