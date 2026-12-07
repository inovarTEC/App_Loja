# Instruções: GitHub, Netlify, Mercado Pago e Brevo (passo a passo manual)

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
3. Ative o **Netlify Database** no projeto, caso a Netlify peça. As cinco migrações (tabelas) são aplicadas no deploy.
4. O primeiro deploy pode funcionar sem pagamento. O app abre, mas comprar plano ainda não funciona até a etapa 5.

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
2. URL (teste e produção iguais): `https://my-loja.netlify.app/api/mp-webhook` (no seu site atual). Em outro site, troque pelo endereço que aparece na Netlify.
3. Evento: marque **Pagamentos** (pode aparecer como **Pagamentos (legacy)**). Salve.
4. Copie a **assinatura secreta** (chave secreta) que aparece. Esse é o `MP_WEBHOOK_SECRET`.

## 5. Colocar as variáveis na Netlify

1. Na Netlify: **Project configuration > Environment variables > Add a variable**.
2. Crie as variáveis abaixo. Marque **Contains secret values** (só assim aparecem os escopos) e deixe disponível para **Functions**:

| Nome | Valor |
|---|---|
| `JWT_SECRET` | o texto do passo 3 |
| `MP_ACCESS_TOKEN` | Access Token do Mercado Pago |
| `MP_WEBHOOK_SECRET` | assinatura secreta do webhook |
| `BREVO_API_KEY` | chave da API do Brevo (etapa 6) |
| `BREVO_SENDER_EMAIL` | e-mail de remetente verificado no Brevo |
| `BREVO_SENDER_NAME` | (opcional) nome que aparece no e-mail, ex.: Estoque da Loja |
| `BREVO_LIST_ID` | (opcional) número da lista no Brevo onde cada novo cadastro entra (Contacts > Lists > Create list) |

3. Faça um novo deploy: **Deploys > Trigger deploy > Deploy site**. Sem esse deploy as variáveis não valem.

## 6. Brevo (e-mails de confirmação e recuperação de senha)

O app envia dois e-mails: **confirmação de cadastro** e **"Esqueci minha senha"**. Sem o Brevo configurado o app continua funcionando, só não envia os e-mails.

1. Crie uma conta grátis em <https://www.brevo.com> (300 e-mails por dia no plano gratuito).
2. **Remetente:** menu **Senders, Domains & Dedicated IPs > Senders > Add a sender**. Informe nome e e-mail (ex.: seu Gmail ou um e-mail do seu domínio) e confirme pelo link que o Brevo envia. Sem remetente verificado o e-mail não sai.
3. **Chave:** menu **SMTP & API > API Keys > Generate a new API key**. Copie a chave (começa com `xkeysib-`). Ela só aparece uma vez.
4. Na Netlify, crie `BREVO_API_KEY` e `BREVO_SENDER_EMAIL` (e, se quiser, `BREVO_SENDER_NAME`) como na etapa 5.
5. Para campanhas/cupons: no Brevo, Contacts > Lists > Create list; copie o número (ID) da lista e crie `BREVO_LIST_ID` na Netlify (secreta). Cada novo cadastro entra nessa lista.
5. **Deploys > Trigger deploy > Deploy site**.
6. Teste: crie uma conta nova e veja se chega o e-mail "Confirme seu e-mail". Depois, na tela de login, toque em **Esqueci minha senha** e confira o e-mail com o link (vale 1 hora).
7. Se não chegar: olhe a caixa de spam; no Brevo, **Transactional > Logs**; na Netlify, **Logs > Functions > register** ou **forgot-password**.
8. Dica: com domínio próprio, autentique o domínio no Brevo (registros DKIM/DMARC) para cair menos no spam.

## 7. Testar a compra

1. Abra o site, crie uma conta e vá em **Gestão > Plano**.
2. Escolha um plano. Na tela do Mercado Pago, entre com a **conta de teste Comprador** e pague com um cartão de teste da documentação do Mercado Pago.
3. Volte ao app: deve aparecer "Plano ativado". Se demorar, toque em **Atualizar plano**.
4. Se não liberar: Netlify > **Logs > Functions > mp-webhook**. 401 = `MP_WEBHOOK_SECRET` errado. "valor diferente" = preço mudou depois da cobrança.
5. No editor de dados (Database), a tabela `payments` mostra o pagamento e `entitlements` mostra o plano.

## 8. Ir para produção (dinheiro real)

1. Na aplicação da sua conta **real**, copie o Access Token de **produção** e troque `MP_ACCESS_TOKEN` na Netlify.
2. Confira que o webhook de produção está com a URL certa e que `MP_WEBHOOK_SECRET` é o dessa aplicação.
3. **Trigger deploy** de novo.
4. Compre o plano mais barato por Pix com o seu cartão/conta. Confirme a liberação. Se quiser, peça o reembolso no Mercado Pago: o plano volta ao que era antes.

## 9. Tarefas do dia a dia (editor de dados da Netlify)

| Tarefa | Como |
|---|---|
| Suspender cliente | Tabela `accounts`, coluna `suspended` = `true` (voltar para `false` libera) |
| Liberar aparelho de um cliente | Tabela `devices`, apague a linha do aparelho antigo |
| Criar cupom | Tabela `coupons`, edite uma linha `LIVRE01`…`LIVRE20` (deixe `active` = `false` até conferir) |
| Regras de indicação e preço mínimo | Tabela `settings`, coluna `value` |
| Dar dias de cortesia | Tabela `entitlements`, coluna `period_end` |
| Ver quem confirmou o e-mail | Tabela `accounts`, coluna `email_confirmed` |

## 10. Importante

- Já testado ao vivo em my-loja.netlify.app: cadastro, login, cotação, link de pagamento real do Mercado Pago e bloqueio de webhook falso. Ainda **não** testado: um pagamento concluído de ponta a ponta e o envio real de e-mails pelo Brevo (50 testes automáticos passando).
- Ative na Netlify o recarregamento automático de créditos e um alerta de uso.
- Antes de vender: política de privacidade e termos de uso (LGPD).
