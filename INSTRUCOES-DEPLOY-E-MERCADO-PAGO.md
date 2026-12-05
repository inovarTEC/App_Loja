# Instruções: GitHub, Netlify e Mercado Pago (passo a passo manual)

Siga na ordem. Os nomes dos menus da Netlify e do Mercado Pago podem mudar um pouco; se algum estiver diferente, procure o nome mais parecido.

## 1. Enviar para o GitHub

1. Descompacte `loja-app-final.zip`. Use a pasta `loja-app` que está dentro dele.
2. No seu repositório (privado) do GitHub, envie **todo o conteúdo** da pasta `loja-app`: os arquivos `package.json` e `netlify.toml` precisam ficar na **raiz** do repositório, e não dentro de uma subpasta.
   - Pelo site: **Add file > Upload files**, arraste os arquivos e pastas e clique em **Commit changes**.
   - Pelo terminal (dentro da pasta): `git init`, `git add .`, `git commit -m "versao final"`, `git branch -M main`, `git remote add origin <endereço do repositório>`, `git push -u origin main`.
3. Não envie as pastas `node_modules` e `public` (elas não vêm no zip; a Netlify gera sozinha). Nunca envie um arquivo `.env`.

## 2. Ligar à Netlify

1. Na Netlify: **Add new project > Import an existing project > GitHub** e escolha o repositório.
2. Confira: Build command `npm run build` e Publish directory `public` (já vêm do `netlify.toml`). Clique em **Deploy**.
3. Ative o **Netlify Database** no projeto, caso a Netlify peça. As quatro migrações (tabelas) são aplicadas no deploy.
4. O primeiro deploy pode funcionar sem pagamento. O app abre, mas comprar plano ainda não funciona até a etapa 4.

## 3. Criar o JWT_SECRET

É uma senha longa que assina o login. Gere uma de qualquer jeito:

- No computador com Node: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
- Ou um gerador de senha, com **pelo menos 40 caracteres** (letras e números).

Guarde só na Netlify. Se trocar depois, todos os clientes precisarão entrar de novo.

## 4. Mercado Pago (manual)

**A. Criar a aplicação**

1. Acesse <https://www.mercadopago.com.br/developers> com a sua conta do Mercado Pago.
2. **Suas integrações > Criar aplicação**. Nome: "Estoque da Loja".
3. Tipo: **Pagamentos online**. Plataforma de e-commerce: **Não** (desenvolvimento próprio). Produto: **Checkout Pro**. Salve.

**B. Credenciais de TESTE (primeiro teste sem dinheiro)**

1. Em **Suas integrações > Contas de teste**, crie duas contas: **Vendedor** e **Comprador**.
2. Entre no painel de desenvolvedor com a **conta de teste Vendedor**, crie uma aplicação igual à do passo A e copie o **Access Token** das credenciais dela. Esse é o `MP_ACCESS_TOKEN` de teste.
3. A Public Key não é usada neste projeto.

**C. Webhook (aviso de pagamento)**

1. Na aplicação: **Webhooks > Configurar notificações**.
2. URL (teste e produção iguais): `https://SEU-SITE.netlify.app/api/mp-webhook` (troque pelo endereço real do seu site, que aparece na Netlify).
3. Evento: marque **Pagamentos**. Salve.
4. Copie a **assinatura secreta** (chave secreta) que aparece. Esse é o `MP_WEBHOOK_SECRET`.

## 5. Colocar as variáveis na Netlify

1. Na Netlify: **Project configuration > Environment variables > Add a variable**.
2. Crie as três (marque como secretas, disponíveis para Functions):

| Nome | Valor |
|---|---|
| `JWT_SECRET` | o texto do passo 3 |
| `MP_ACCESS_TOKEN` | Access Token do Mercado Pago |
| `MP_WEBHOOK_SECRET` | assinatura secreta do webhook |

3. Faça um novo deploy: **Deploys > Trigger deploy > Deploy site**. Sem esse deploy as variáveis não valem.

## 6. Testar a compra

1. Abra o site, crie uma conta e vá em **Gestão > Plano**.
2. Escolha um plano. Na tela do Mercado Pago, entre com a **conta de teste Comprador** e pague com um cartão de teste da documentação do Mercado Pago.
3. Volte ao app: deve aparecer "Plano ativado". Se demorar, toque em **Atualizar plano**.
4. Se não liberar: Netlify > **Logs > Functions > mp-webhook**. 401 = `MP_WEBHOOK_SECRET` errado. "valor diferente" = preço mudou depois da cobrança.
5. No editor de dados (Database), a tabela `payments` mostra o pagamento e `entitlements` mostra o plano.

## 7. Ir para produção (dinheiro real)

1. Na aplicação da sua conta **real**, copie o Access Token de **produção** e troque `MP_ACCESS_TOKEN` na Netlify.
2. Confira que o webhook de produção está com a URL certa e que `MP_WEBHOOK_SECRET` é o dessa aplicação.
3. **Trigger deploy** de novo.
4. Compre o plano mais barato por Pix com o seu cartão/conta. Confirme a liberação. Se quiser, peça o reembolso no Mercado Pago: o plano volta ao que era antes.

## 8. Tarefas do dia a dia (editor de dados da Netlify)

| Tarefa | Como |
|---|---|
| Suspender cliente | Tabela `accounts`, coluna `suspended` = `true` (voltar para `false` libera) |
| Liberar aparelho de um cliente | Tabela `devices`, apague a linha do aparelho antigo |
| Criar cupom | Tabela `coupons`, edite uma linha `LIVRE01`…`LIVRE20` (deixe `active` = `false` até conferir) |
| Regras de indicação e preço mínimo | Tabela `settings`, coluna `value` |
| Dar dias de cortesia | Tabela `entitlements`, coluna `period_end` |

## 9. Importante

- Tudo foi testado com banco e Mercado Pago **simulados** (47 testes passando). Ainda **não** foi testado com o Postgres da Netlify nem com o Mercado Pago reais. Depois do deploy, volte aqui para conferirmos juntos.
- Ative na Netlify o recarregamento automático de créditos e um alerta de uso.
- Antes de vender: política de privacidade e termos de uso (LGPD).
