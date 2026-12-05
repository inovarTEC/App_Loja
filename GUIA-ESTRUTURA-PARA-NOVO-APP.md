# Guia: como o app é montado e como reaproveitar a estrutura (ex.: Orçamentos Elétricos)

Este projeto foi feito em duas partes que não dependem uma da outra:

- **A "casca" de venda** (conta, login, planos, limites, Mercado Pago, e-mails pelo Brevo, backup na nuvem, banco de dados). Ela é igual para qualquer app.
- **O app em si** (no Estoque da Loja: produtos, vendas, clientes, crediário). Fica todo em um arquivo só: `src/js/20-app.js`.

Para criar o app de orçamentos elétricos você **mantém a casca** e **troca o app**.

## 1. Estrutura de pastas

```
loja-app/
|-- config/
|   `-- planos.js            ← nome do app, preços, limites, dias de teste (você edita)
|-- src/                     ← o que roda no celular (PWA)
|   |-- index.html           ← telas (HTML)
|   |-- css/app.css          ← visual
|   |-- js/10-plano.js       ← casca: conta, plano, limites, tela de planos, nuvem
|   |-- js/20-app.js         ← O APP (é o que você troca)
|   |-- static/manifest.webmanifest + icons/   ← nome e ícone do app instalado
|   `-- sw.template.js       ← funciona offline (cache)
|-- netlify/
|   |-- functions/           ← uma rota da API por arquivo (register, login, me,
|   |                          quote, checkout, mp-webhook, sync-push, sync-pull,
|   |                          confirm-email, forgot-password, reset-password)
|   |-- lib/                 ← regras do servidor (não precisa mexer)
|   |   |-- handlers.js      ← lógica de cada rota
|   |   |-- repo.js          ← todos os comandos SQL do banco
|   |   |-- security.js      ← senha, JWT, rate-limit
|   |   |-- mp.js            ← Mercado Pago (cobrança e webhook)
|   |   |-- pricing.js       ← cupons, indicação, preço final
|   |   |-- plans.js         ← lê config/planos.js
|   |   |-- email.js         ← Brevo
|   |   `-- deps.js          ← junta tudo
|   `-- database/migrations/ ← tabelas do banco (5 arquivos, rodam no deploy)
|-- test/                    ← testes automáticos (npm test)
|-- build.mjs                ← gera a pasta public/ (npm run build)
|-- netlify.toml             ← configuração do deploy e das rotas /api
`-- package.json
```

## 2. Como as peças conversam

1. O celular abre o app (arquivos em `public/`, gerados pelo `build.mjs`).
2. Os dados do usuário ficam **no aparelho** (localStorage). No plano grátis, só ali.
3. Quem tem plano pago entra com e-mail e senha (`/api/login`), e o app envia/recebe o backup (`/api/sync-push` e `/api/sync-pull`).
4. Para comprar: o app pede o preço (`/api/quote`) e o link (`/api/checkout`). O servidor calcula o valor a partir de `config/planos.js`, nunca do celular.
5. O cliente paga no Mercado Pago. O Mercado Pago avisa a rota `/api/mp-webhook`, que confere a assinatura e o valor e grava o plano na tabela `entitlements`.
6. O app consulta `/api/me` e libera os limites do plano.
7. O Brevo envia a confirmação de cadastro e o link de "Esqueci minha senha".

**Tabelas do banco:** `accounts` (contas), `entitlements` (plano e vencimento), `payments` e `orders` (pagamentos e pedidos), `backups`, `devices` (aparelhos), `coupons`, `settings`, `referral_rewards` (indicação), `login_attempts` (proteção contra força bruta) e `email_tokens` (links de e-mail).

## 3. O que o app novo precisa ter (o "contrato" com a casca)

O arquivo `10-plano.js` usa estas funções e variáveis do app. O novo `20-app.js` precisa ter todas com **o mesmo nome**:

| Nome | Para que serve |
|---|---|
| `db` | objeto com todos os dados do app (é o que vai para o backup) |
| `save()` | grava `db` no aparelho e **chama `planTouch()`** (marca que há dados novos para a nuvem) |
| `render()`, `go()`, `tab()` | redesenhar e trocar de tela |
| `toast(msg)` | mostrar aviso rápido |
| `esc(txt)` | proteger texto antes de colocar no HTML |
| `money()`, `ft()`, `fd()` | formatar dinheiro, hora e data |

E, antes de cadastrar algo que tem limite, o app chama `planGate('letra')`. Se voltar `false`, não cadastra (o aviso já aparece sozinho).

## 4. Passo a passo para criar o app de Orçamentos Elétricos

**Passo 1. Copiar o projeto**
Copie a pasta `loja-app` inteira para uma nova pasta, por exemplo `orcamento-app`. Apague `node_modules`, `public` e `.git` da cópia.

**Passo 2. Trocar o app**
Substitua `src/js/20-app.js` pelo código do app de orçamentos e ajuste `src/index.html` e `src/css/app.css` com as telas dele. Mantenha as funções da tabela da seção 3. Se o app de elétrica já existe em outro formato, peça ao agente de IA para "adaptar ao contrato do 20-app.js" usando o `DOCUMENTO-PARA-AGENTE-IA.md`.

**Passo 3. Definir os limites (as "letras")**
Escolha o que o plano vai limitar. Exemplo para elétrica:

| Letra | O que conta |
|---|---|
| `o` | orçamentos |
| `k` | clientes |
| `m` | materiais cadastrados |
| `f` | funcionários |

Depois ajuste em `src/js/10-plano.js`:
- `PLROT`: o nome de cada letra (ex.: `o: 'orçamentos', k: 'clientes', m: 'materiais'`).
- `planCount(k)`: como contar cada letra no `db` (ex.: `if (k === 'o') return db.o.length;`).
- As chaves `PLK`, `PLD` e `PLR` (troque `estoque_` por `orcamento_`).

E, no `20-app.js`, chame `planGate('o')` antes de criar um orçamento, `planGate('k')` antes de criar cliente, etc.

**Passo 4. Ajustar `config/planos.js`**
- `app: 'eletrica'` (identificador; não mude depois de vender) e `nome: 'Orçamentos Elétricos'`.
- `gratis.limites`, `niveis` e `precos` com as suas letras, quantidades e valores.
- `testeDias`, `avisos` e demais itens, se quiser.

**Passo 5. Nome e ícone**
Edite `src/static/manifest.webmanifest` (`name`, `short_name`, cores) e troque os ícones em `src/static/icons/`. Em `src/sw.template.js`, troque `'loja-'` por `'eletrica-'`.

**Passo 6. Testar no computador**
`npm install`, `npm test` e `npm run build`. Os testes da casca devem continuar passando; ajuste os que citam letras do estoque (`p`, `cred`).

**Passo 7. GitHub e Netlify (site novo, banco novo)**
Crie um repositório novo e um **projeto novo na Netlify** (etapas 1 e 2 das instruções). O Netlify Database cria um banco próprio para esse site, com as mesmas tabelas. Assim as vendas e os clientes de cada app ficam separados.

**Passo 8. Variáveis do site novo**
Crie um `JWT_SECRET` **novo** (não reaproveite o da loja), o `MP_ACCESS_TOKEN`, o `MP_WEBHOOK_SECRET` e as variáveis do Brevo. Depois, **Trigger deploy**.

**Passo 9. Mercado Pago**
Crie uma **aplicação nova** no painel do Mercado Pago ("Orçamentos Elétricos", Checkout Pro) na mesma conta onde você recebe. Configure o webhook com o endereço do site novo: `https://NOVO-SITE.netlify.app/api/mp-webhook`, evento **Pagamentos**. Use a assinatura secreta **dessa** aplicação no `MP_WEBHOOK_SECRET` do site novo.

**Passo 10. Brevo**
A mesma conta do Brevo serve para os dois apps. Use a mesma chave ou gere outra. Você pode adicionar outro remetente (ex.: "Orçamentos Elétricos"). Lembre que os 300 e-mails/dia do plano grátis são somados entre os apps.

**Passo 11. Testar e vender**
Siga as etapas 7 e 8 das instruções (compra de teste e depois produção).

## 5. Checklist rápido

- [ ] Projeto copiado, sem `node_modules`, `public` e `.git`
- [ ] `20-app.js` novo com `db`, `save()` + `planTouch()`, `render`, `toast`, `esc`…
- [ ] `planGate()` antes de cada cadastro limitado
- [ ] `PLROT`, `planCount` e chaves `PLK/PLD/PLR` ajustados em `10-plano.js`
- [ ] `config/planos.js` com `app`, `nome`, limites e preços novos
- [ ] Manifest, ícones e nome do cache trocados
- [ ] `npm test` e `npm run build` sem erro
- [ ] Repositório e site Netlify novos, com Netlify Database ativo
- [ ] `JWT_SECRET` novo + variáveis do Mercado Pago e do Brevo + Trigger deploy
- [ ] Aplicação nova no Mercado Pago com o webhook do site novo
- [ ] Compra de teste e cadastro testados

## 6. Regras para não quebrar

- Nunca edite uma migração antiga. Para mudar o banco, crie um arquivo novo com data maior.
- Não renomeie as funções globais usadas pelo `10-plano.js`.
- Preço só em `config/planos.js`. O servidor confere o valor pago.
- Não mude `app` em `planos.js` depois de vender.
- Nunca coloque chaves (Mercado Pago, Brevo, JWT) no código ou no GitHub; só nas variáveis da Netlify.

**Opção avançada:** dá para usar o mesmo site e o mesmo banco para os dois apps, porque as tabelas de plano e pagamento já guardam o `app_id`. Isso, porém, exige ajustes no servidor e no login. Para começar, o caminho recomendado é um site e um banco por app.
