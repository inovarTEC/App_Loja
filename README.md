# Estoque da Loja: projeto completo

App de vendas, estoque, clientes e relatórios para lojas, com planos (grátis, semestral e anual), pagamento pelo Mercado Pago, backup na nuvem e hospedagem na Netlify.

## O que tem na pasta

```
loja-app/
├─ config/planos.js            <- PREÇOS E LIMITES (único arquivo que você edita)
├─ src/                        <- código-fonte do app (fica só no GitHub privado)
│  ├─ index.html, css/app.css
│  ├─ js/10-plano.js           (conta, plano, limites, pagamento, nuvem)
│  ├─ js/20-app.js             (o app: vender, estoque, clientes, relatórios, gestão)
│  ├─ static/                  (manifesto e ícones do app instalável)
│  └─ sw.template.js           (faz o app abrir sem internet)
├─ netlify/
│  ├─ functions/               (as rotas do servidor: /api/...)
│  ├─ lib/                     (regras de plano, segurança, Mercado Pago, banco)
│  └─ database/migrations/     (criação das tabelas; a Netlify aplica sozinha)
├─ build.mjs                   (gera a pasta "public" que vai para o celular)
├─ netlify.toml, package.json, .gitignore, .env.example
├─ scripts/hash-senha.mjs      (redefinir senha de cliente)
└─ test/                       (testes automáticos do servidor)
```

O celular só recebe o conteúdo de `public/` (gerado no build). O que vale dinheiro (preços, validade do plano, chave do Mercado Pago, dados dos clientes) fica no servidor.

## O que foi feito no app

- **Categoria no cadastro do produto:** campo "+ Nova categoria" ao lado da lista. Vale também para o cadastro aberto ao bipar um produto não cadastrado.
- **Crediário:** botão "+ Novo cliente" na própria tela de venda. Se você digitou um nome que não existe, o botão vira "Cadastrar “nome”".
- **Excluir produto:** vendas, relatórios e histórico dos clientes continuam com o nome do produto. Antes, o arquivo de vendas antigas e a tela de devolução podiam mostrar o código.
- **Plano grátis:** funciona só no aparelho, com limites (30 produtos, 20 clientes, 1 funcionário, 5 despesas, 2 tipos de cartão, 5 clientes no crediário), sem logotipo no comprovante e com rodapé "Feito com Estoque da Loja".
- **Teste de 7 dias** ao criar a conta, com os limites do plano de 500 produtos, sem nuvem.
- **Planos pagos (semestral e anual, 100/500/1000 produtos):** limites maiores, logotipo, backup na nuvem e mais aparelhos.
- **Fechar o dia:** botão que envia o banco compactado para a nuvem. O app avisa se passar de 12 horas sem envio. **Restaurar da nuvem** recupera os dados em outro celular.
- **Aba Gestão > Plano:** conta, uso dos limites, assinatura e nuvem.
- **Vencimento:** faixa de aviso nos últimos 15 dias e aviso em Relatórios > Avisos. Depois de vencer há 3 dias de tolerância. Sem pagamento, o app volta ao grátis com a mensagem "Não identificamos o pagamento do seu plano". Nada é apagado: dados acima do limite continuam no aparelho.
- **App instalável e offline** (manifesto + service worker).
- **E-mail transacional (Brevo):** confirmação de cadastro e recuperação de senha por link. Sem o Brevo configurado o app funciona normalmente, mas sem e-mails.
- **Segurança da conta:** limite de aparelhos por plano (o servidor recusa o aparelho a mais), suspensão de conta pelo dono (`accounts.suspended`), bloqueio de login por tentativas, desconto de primeira compra que não pode ser usado em dois pagamentos ao mesmo tempo e conferência do plano a cada 4 horas quando há internet.
- **Cupons de desconto** (tabela `coupons`) e **indicação** (cada conta tem um link; veja a seção "Cupons e indicação").

## Passo a passo para colocar no ar

### 1. GitHub (5 minutos)

1. Crie um repositório **privado** (por exemplo, `loja-app`).
2. Na pasta do projeto: `git init`, `git add .`, `git commit -m "primeira versão"`, `git branch -M main`, `git remote add origin <endereço do repositório>`, `git push -u origin main`.
3. Confira que o arquivo `.env` não subiu (o `.gitignore` já bloqueia).

### 2. Netlify (10 minutos)

1. Assine o plano **Pro** (repositório privado conectado exige o Pro).
2. **Add new project > Import an existing project** e escolha o repositório. A Netlify lê o `netlify.toml` sozinha (comando `npm run build`, pasta `public`).
3. No primeiro deploy a Netlify cria o banco de dados do projeto e aplica as tabelas de `netlify/database/migrations/` (são cinco arquivos; o último é `20261208000000_email_tokens.sql`). Se o deploy falhar por causa do banco, abra o log do deploy e confira se o Netlify Database está disponível para a sua conta.
4. Em **Project configuration > Environment variables**, crie (todas marcadas como **secretas** e disponíveis para as Functions):

| Nome | Valor |
|---|---|
| `JWT_SECRET` | texto longo e aleatório. Gere com `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `MP_ACCESS_TOKEN` | Access Token do Mercado Pago (veja a seção 3) |
| `MP_WEBHOOK_SECRET` | chave secreta do webhook (veja a seção 3) |
| `BREVO_API_KEY` | chave de API do Brevo (painel.brevo.com > SMTP & API > API Keys) |
| `BREVO_SENDER_EMAIL` | e-mail remetente verificado no Brevo (Senders & Domains > Add a sender) |

A Netlify já informa o endereço do site na variável `URL`. Só crie `SITE_URL` se for usar um domínio próprio.

5. Ative o **recarregamento automático de créditos** (Billing) e crie um alerta de uso. Sem isso, se os créditos acabarem, **todos os seus projetos pausam**.
6. Depois de colocar as variáveis, faça um novo deploy (Deploys > Trigger deploy).

### 3. Mercado Pago (o passo mais delicado)

Os nomes dos menus podem mudar. Se algum for diferente, siga a documentação oficial: <https://www.mercadopago.com.br/developers/pt/docs/checkout-pro/create-application>

**A. Criar a aplicação**

1. Entre com a sua conta no painel de desenvolvedores do Mercado Pago (pode pedir verificação de identidade).
2. Vá em **Suas integrações > Criar aplicação**.
3. Dê um nome (ex.: "Estoque da Loja").
4. Em tipo de pagamento, escolha **Pagamentos online**.
5. Em "Está usando uma plataforma de e-commerce?", escolha **Não / loja desenvolvida por conta própria**.
6. Em produto, escolha **Checkout Pro**. Confirme e salve.

**B. Pegar as credenciais**

1. Dentro da aplicação, abra **Dados da integração** (ou **Credenciais**).
2. Você verá **credenciais de teste** e **credenciais de produção**. Cada uma tem uma *Public Key* e um *Access Token*. O app usa só o **Access Token** (a Public Key não é necessária neste projeto).
3. **Nunca** coloque o Access Token no GitHub nem em mensagens. Ele vai apenas na variável `MP_ACCESS_TOKEN` da Netlify.

**C. Criar o webhook (o aviso de pagamento)**

1. Na aplicação, abra **Webhooks > Configurar notificações**.
2. Em **URL**, coloque o endereço do seu site seguido de `/api/mp-webhook`, por exemplo `https://seu-site.netlify.app/api/mp-webhook`. Preencha a URL de **teste** e a de **produção**, as duas iguais.
3. Em eventos, marque **Pagamentos** (payment).
4. Salve. O painel mostra uma **chave secreta** (assinatura). Copie e cole em `MP_WEBHOOK_SECRET` na Netlify.
5. O servidor só libera um plano depois de validar a assinatura e consultar o pagamento diretamente na API do Mercado Pago.

Documentação do webhook: <https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-orders/resources/notifications/webhooks>

**D. Testar uma compra (sem dinheiro de verdade)**

1. No painel, vá em **Suas integrações > Contas de teste** e crie **duas contas**: uma de **vendedor** e uma de **comprador**.
2. Para o teste, siga a orientação do suporte do Mercado Pago: use a aplicação e o Access Token da **conta de teste do vendedor** na variável `MP_ACCESS_TOKEN`. Detalhes: <https://mercadopago.com.br/developers/en/support/36975> e <https://www.mercadopago.com.br/ajuda/32409>.
3. Abra o app, crie uma conta, vá em **Gestão > Plano** e toque em um plano (por exemplo, "Semestral").
4. Na tela do Mercado Pago, entre com a **conta de teste do comprador** e pague com os dados e cartões de teste indicados na documentação.
5. Volte ao app. Em até alguns segundos aparece "Plano ativado". Se demorar, toque em **Atualizar plano**.
6. Se aparecer "Oh não, algo está errado" ao pagar, costuma ser credencial de teste ou o link de teste (`sandbox_init_point`) sendo usado de forma errada. Este projeto usa o link normal (`init_point`); revise a conta e o Access Token usados.

**E. Conferir o que aconteceu**

- No painel da Netlify, em **Logs > Functions**, procure `mp-webhook`. A resposta deve ser 200.
- No banco, a tabela `payments` mostra o pagamento e a tabela `entitlements` mostra o plano e a data de vencimento.

**F. Testar o vencimento**

No painel da Netlify, abra o projeto, **Database** e o editor de dados. Abra a tabela `entitlements`, ache a linha da conta e mude `period_end` para uma data de 10 dias atrás. Abra o app e toque em **Atualizar plano**: ele deve mostrar "Não identificamos o pagamento do seu plano" e voltar aos limites do grátis. Para testar os avisos de dias restantes, use uma data daqui a 5 dias. (O editor de linhas existe na documentação da Netlify; se a sua tela for diferente, siga a documentação do Netlify Database.)

**G. Ir para produção**

1. Na Netlify, troque `MP_ACCESS_TOKEN` pelo Access Token de **produção** da sua conta real.
2. Confira que o webhook de produção está cadastrado e que `MP_WEBHOOK_SECRET` é o da aplicação de produção.
3. Faça um novo deploy.
4. Compre você mesmo o plano mais barato por **Pix** e confirme que ele foi liberado. Depois, se quiser, peça o reembolso no painel do Mercado Pago: o servidor desconta os meses do plano.

## Como editar preços e limites

1. Abra `config/planos.js` e altere os valores.
2. `git commit` e `git push`. A Netlify publica sozinha (um deploy custa 15 créditos).

O servidor sempre cobra o preço desse arquivo. O app nunca envia valor.

## Cupons e indicação

Tudo é editado no painel da Netlify, em **Database > editor de dados**, sem deploy e sem mexer em código. Escreva só os valores nas células.

**Tabela `coupons`** (já vêm 20 linhas prontas, **desligadas**, chamadas `LIVRE01` a `LIVRE20`):

| Coluna | O que escrever | Exemplo |
|---|---|---|
| `code` | nome do cupom, MAIÚSCULAS, sem espaço (3 a 30 letras, números, `-` ou `_`) | `NATAL10` |
| `percent` | só o número, de 1 a 90 | `10` |
| `valid_until` | data no formato ano-mês-dia; vale até o fim desse dia; vazio = sem validade | `2026-12-31` |
| `max_uses` | quantas compras podem usar; vazio = sem limite | `50` |
| `first_purchase_only` | `true` só na primeira compra, `false` em qualquer | `true` |
| `tiers` | níveis permitidos, separados por vírgula; vazio = todos | `100,500` |
| `active` | `true` liga, `false` desliga | `true` |

`uses` é o contador: o servidor aumenta sozinho, só quando o pagamento é **aprovado**. Não mexa nele.
O banco recusa valores fora do formato (por exemplo `10%` ou código com letra minúscula). Se o editor do seu painel não permitir adicionar linhas, edite uma das 20 linhas `LIVRE`.

**Tabela `settings`** (regras da indicação e preço mínimo; troque só o número em `value`):

| key | Para que serve | Padrão |
|---|---|---|
| `bonus_dias` | dias grátis de quem indicou, quando o indicado paga a primeira compra | 30 |
| `desconto_indicado_percent` | desconto do indicado na primeira compra (máximo 90) | 10 |
| `max_recompensas_ano` | máximo de recompensas por pessoa a cada 12 meses | 12 |
| `espera_dias` | dias de espera depois do pagamento antes de liberar o bônus (proteção contra estorno) | 7 |
| `preco_minimo` | valor mínimo cobrado, em reais; nenhum desconto passa disso | 20 |

**Como funciona:**

- O cliente digita o cupom em **Gestão > Plano**. O servidor confere (ativo, validade, usos, nível, primeira compra) e calcula o preço. O Mercado Pago recebe só o valor final.
- Em cada compra vale **um desconto só**: o maior entre o cupom e a indicação.
- O servidor grava um **pedido** com o valor esperado e o webhook só libera o plano se o pagamento bater com o pedido. Mudar um preço ou um cupom depois da cobrança não quebra pagamentos em andamento.
- **Indicação:** cada conta tem um link (`seusite/?ref=CODIGO`) no cartão "Indique e ganhe". Quem se cadastra pelo link tem desconto na primeira compra. Quando essa compra é aprovada, quem indicou ganha os dias, liberados depois de `espera_dias`. Se o plano de quem indicou não está ativo, os dias ficam guardados para a próxima compra.
- A recompensa só sai com **pagamento aprovado**, nunca no cadastro, é de **uma por pessoa indicada** e é desfeita se o pagamento for reembolsado ou estornado. Os dias são liberados quando quem indicou abre o app (não há robô rodando).
- Quem indica a si mesmo, ou usa um código que não existe, não ganha nada.
- Erros de digitação no editor valem na hora para todos os clientes. Crie cupons novos com `active = false`, confira e só então ligue.

## Rodar no seu computador (opcional)

```
npm install
npm test            # testes automáticos do servidor
npm run build       # gera a pasta public/
npm run dev         # build + netlify dev (exige Netlify CLI atualizada)
```

Para testar localmente, copie `.env.example` para `.env` e preencha **só credenciais de teste**.

## Segurança: o que está e o que não está protegido

**Protegido de verdade (no servidor):** preços, validade do plano, chave do Mercado Pago, dados e backups dos clientes, limites de quem usa a nuvem. As senhas usam hash scrypt, o login tem bloqueio por tentativas, o webhook valida assinatura, consulta o pagamento no Mercado Pago, confere valor e moeda e nunca libera o mesmo pagamento duas vezes.

**Não dá para esconder o código do app.** O celular precisa baixar o código para rodar. O build minifica, o que só atrapalha cópia casual. Quem copiar o app leva o plano grátis, que roda no aparelho. A nuvem e os planos pagos dependem do seu servidor e das suas chaves. Complete com termos de uso e licença.

**Limitações conhecidas:**

- O limite do plano grátis é verificado no app e um usuário técnico pode burlar. Nos planos pagos, o servidor também recusa backups acima do limite.
- Os cabeçalhos de segurança permitem script embutido (`unsafe-inline`), porque o app usa `onclick` no HTML.
- **Não há recuperação de senha por e-mail** (precisa de um serviço de e-mail). Para redefinir: rode `node scripts/hash-senha.mjs "NovaSenha123"` e cole o resultado na coluna `pass_hash` da conta, na tabela `accounts`, no editor de dados da Netlify.
- O teste grátis é por conta: alguém pode criar várias contas com e-mails diferentes. Como a recompensa de indicação só sai com compra aprovada, contas falsas não geram dias grátis.
- O pagamento é **pré-pago** (sem renovação automática). A renovação soma ao tempo restante.
- O backup é do banco inteiro (um registro por loja). Com dois aparelhos, o servidor recusa um envio feito a partir de uma versão antiga e pede para restaurar ou substituir.
- O app guarda dados no navegador (limite de ~5 MB). Perder o celular antes de "Fechar o dia" perde o que não foi enviado.
- Os dados de clientes e vendas são dados pessoais. Tenha política de privacidade (LGPD) antes de vender.
- Quem deixa de pagar mantém o backup disponível para baixar por 90 dias (`retencaoBackupDias`). **Nada apaga os backups automaticamente.**

## Consumo na Netlify

O custo principal é o banco ficar ligado. O app envia dados só ao "Fechar o dia" ou ao abrir se passou de 12 horas, e consulta o plano a cada 4 horas quando há internet. Acompanhe o painel de uso nas primeiras semanas e ajuste `syncHoras` em `config/planos.js`.

## Problemas comuns

- **"Pagamento ainda não configurado"**: faltam `MP_ACCESS_TOKEN` ou o endereço do site, ou faltou novo deploy depois de criar as variáveis.
- **Pagamento aprovado e plano não liberou**: veja os logs da função `mp-webhook`. 401 = chave `MP_WEBHOOK_SECRET` errada. "valor diferente do plano" = o preço em `config/planos.js` mudou depois da cobrança.
- **Leitor de código de barras sem funcionar offline**: rode `npm install` (a biblioteca é copiada para o seu site no build). Sem ela, usa o CDN.
- **E-mails não chegam**: confira `BREVO_API_KEY` e `BREVO_SENDER_EMAIL` na Netlify. O remetente precisa estar verificado no Brevo em Senders & Domains > Add a sender.
- **"Conta suspensa"**: a coluna `suspended` da conta está `true` na tabela `accounts`.
- **"Seu plano permite N aparelho(s)"**: a conta já tem o máximo de aparelhos usados nos últimos 90 dias. Para liberar um aparelho, apague a linha dele na tabela `devices`.
- **Aviso de que o `esbuild` não está instalado no build**: rode `npm install` e confira que o `package.json` está no repositório.
