# Estoque da Loja: documentação do aplicativo

Documento para quem opera e vende o aplicativo. Explica para que ele serve, como é feito, como o cliente recebe o que comprou, como funcionam planos, preços, cupons e indicação, como a Netlify conversa com o Mercado Pago e como o consumo de créditos da Netlify é reduzido.

Há um segundo documento, `DOCUMENTO-PARA-AGENTE-IA.md`, escrito para um agente de IA entender o código.

> Aviso de honestidade: o que está descrito aqui foi construído e testado com testes automáticos e em um navegador simulado. **Não foi testado com o banco real da Netlify, com o Mercado Pago real nem com o build real na Netlify.** Isso deve ser conferido no piloto (veja a seção 11).

---

## 1. Para que serve

Aplicativo para lojas pequenas e médias (de 100 a 1.000 produtos) controlarem o dia a dia:

- **Vender:** carrinho, leitura de código de barras pela câmera, desconto à vista, taxas por tipo de cartão, venda no crediário (talão) e comprovante.
- **Estoque:** produtos, entrada de mercadoria, ajustes, lista de compras e categorias.
- **Clientes:** cadastro, limite de crédito, extrato e envio por WhatsApp.
- **Relatórios:** painel, histórico, vendas e avisos.
- **Gestão:** resultado, funcionários, despesas e impostos, logotipo, tipos de cartão e backup.

O negócio funciona assim: o app é **grátis para usar no aparelho** e o dono da loja **paga por planos** (semestral ou anual) para ter limites maiores, logotipo no comprovante, **backup na nuvem** e mais aparelhos.

## 2. Como é feito

| Camada | O que é | Onde roda |
|---|---|---|
| **App** | HTML, CSS e JavaScript puros, sem framework. Instalável no celular (PWA) e abre sem internet | No celular ou computador do cliente |
| **Dados da loja** | Guardados no próprio aparelho (`localStorage` do navegador, limite de cerca de 5 MB) | No aparelho |
| **Servidor** | Funções da Netlify (Node.js), rotas `/api/...` | Na Netlify |
| **Banco de dados** | Netlify Database (Postgres): contas, planos, pagamentos, cupons, backups | Na Netlify |
| **Pagamento** | Mercado Pago, Checkout Pro (Pix e cartão) | No Mercado Pago |
| **Hospedagem** | Netlify (plano Pro, para repositório privado) ligada ao GitHub privado | Na Netlify |

**Ideia central:** o app funciona **primeiro no aparelho** (local-first). As vendas e consultas de produto nunca vão ao servidor. O servidor só cuida de **conta, plano, pagamento e backup**. Isso deixa o app rápido, funcionando sem internet e barato de manter.

### Estrutura de pastas

```
loja-app/
├─ config/planos.js            preços, limites e regras dos planos (arquivo que você edita)
├─ src/                        código-fonte do app
│  ├─ index.html, css/app.css
│  ├─ js/10-plano.js           conta, plano, limites, pagamento, cupom, indicação, nuvem
│  ├─ js/20-app.js             o app em si (vender, estoque, clientes, relatórios, gestão)
│  ├─ static/                  manifesto e ícones do app instalável
│  └─ sw.template.js           faz o app abrir sem internet
├─ netlify/
│  ├─ functions/               rotas do servidor (register, login, me, quote, checkout, mp-webhook, sync-push, sync-pull)
│  ├─ lib/                     regras de plano, preços, segurança, Mercado Pago, banco
│  └─ database/migrations/     criação das tabelas (a Netlify aplica no deploy)
├─ build.mjs                   gera a pasta "public" que vai para o celular
├─ netlify.toml, package.json, .gitignore, .env.example
├─ scripts/hash-senha.mjs      redefinir senha de um cliente
└─ test/                       testes automáticos do servidor
```

O celular recebe só o conteúdo de `public/`, gerado pelo build. O que vale dinheiro (preços, validade do plano, chave do Mercado Pago, dados e backups) fica no servidor.

## 3. Como o cliente recebe o que comprou (entrega)

Não há arquivo para baixar nem chave de ativação. O app é o mesmo para todos, e **o plano da conta libera os recursos**.

1. O cliente abre o endereço do app e usa o **plano grátis** no aparelho, sem conta.
2. Em **Gestão > Plano** ele cria uma conta (e-mail e senha) e ganha **7 dias de teste** com limites maiores, sem nuvem.
3. Ele escolhe um plano e paga no **Mercado Pago** (Pix ou cartão).
4. O Mercado Pago avisa o servidor. O servidor confere o pagamento e **libera o plano automaticamente**.
5. O cliente volta ao app, que consulta o servidor por alguns segundos e mostra "Plano ativado".
6. A partir daí o app aplica os limites do plano, libera o logotipo e a nuvem ("Fechar o dia" e "Restaurar da nuvem").
7. Para trocar de celular, ele entra na conta e usa **Restaurar da nuvem**.

**Instalação:** o app pode ser instalado pelo navegador ("Adicionar à tela inicial"). Depois de aberto uma vez com internet, ele abre sem internet.

**Vencimento:** nos últimos 15 dias aparece uma faixa de aviso. Depois de vencer há **3 dias de tolerância**. Sem pagamento, o app volta ao plano grátis com a mensagem "Não identificamos o pagamento do seu plano". **Nada é apagado:** os dados acima do limite continuam no aparelho e só ficam bloqueados para novos cadastros. O backup na nuvem pode ser baixado por mais 90 dias.

## 4. Planos e limites

Valores atuais do arquivo `config/planos.js` (são exemplos; você edita).

| | Grátis | Teste (7 dias) | Plano 100 | Plano 500 | Plano 1000 |
|---|---|---|---|---|---|
| Produtos | 30 | 500 | 100 | 500 | 1.000 |
| Clientes | 20 | 500 | 100 | 500 | 1.000 |
| Funcionários | 1 | 10 | 3 | 10 | 20 |
| Despesas | 5 | sem limite | sem limite | sem limite | sem limite |
| Tipos de cartão | 2 | sem limite | sem limite | sem limite | sem limite |
| Clientes no crediário | 5 | sem limite | sem limite | sem limite | sem limite |
| Logotipo no comprovante | não | sim | sim | sim | sim |
| Nuvem (backup) | não | não | sim | sim | sim |
| Aparelhos | 1 | 1 | 1 | 2 | 3 |

No plano grátis, o comprovante sai sem logotipo e com o rodapé "Feito com Estoque da Loja".

**Limite de aparelhos:** nos planos pagos o servidor conta os aparelhos usados nos últimos 90 dias. Um aparelho novo além do limite não consegue entrar: o app mostra "Seu plano permite N aparelho(s) e o limite já foi atingido". Uma conta corresponde a uma loja; quem tem 3 lojas cria 3 contas.

**Onde o limite é aplicado:** no app (bloqueia o cadastro com uma mensagem) e, nos planos pagos, também no servidor, que recusa um backup com mais cadastros que o plano permite. O limite do plano grátis vive só no app, então um usuário técnico consegue burlá-lo. Isso é aceito porque o valor pago (nuvem e restauração) está no servidor.

## 5. Preços

| Plano | Semestral | Anual |
|---|---|---|
| Até 100 produtos | R$ 149,00 | R$ 239,00 |
| Até 500 produtos | R$ 249,00 | R$ 399,00 |
| Até 1000 produtos | R$ 349,00 | R$ 559,00 |

- O pagamento é **pré-pago**: paga o semestre ou o ano de uma vez, sem renovação automática.
- **Renovar antes de vencer soma ao tempo que resta**, sem perder dias.
- O servidor **sempre** usa o preço do arquivo `config/planos.js`. O app só informa qual plano o cliente escolheu, nunca o valor.
- Para mudar preço ou limite: editar `config/planos.js`, fazer commit e enviar ao GitHub. A Netlify publica sozinha (um deploy custa 15 créditos).
- A taxa do Mercado Pago, segundo pesquisa feita durante o projeto, era de 0,99% no Pix e de 3,99% a 4,98% no cartão de crédito, conforme o prazo de recebimento. Confira os valores atuais no painel do Mercado Pago.

## 6. Cupons de desconto

Ficam numa tabela do banco e são editados **no painel da Netlify** (Database > editor de dados), sem deploy e sem código. A tabela `coupons` já vem com **20 linhas prontas e desligadas** (`LIVRE01` a `LIVRE20`).

| Coluna | O que escrever | Exemplo |
|---|---|---|
| `code` | nome em MAIÚSCULAS, sem espaço (3 a 30 caracteres) | `NATAL10` |
| `percent` | número de 1 a 90 | `10` |
| `valid_until` | data ano-mês-dia; vale até o fim do dia em Brasília; vazio = sem validade | `2026-12-31` |
| `max_uses` | máximo de compras; vazio = sem limite | `50` |
| `first_purchase_only` | `true` ou `false` | `true` |
| `tiers` | níveis permitidos, separados por vírgula; vazio = todos | `100,500` |
| `active` | `true` liga, `false` desliga | `true` |

Regras:

- O cliente digita o cupom em **Gestão > Plano** e os preços já aparecem com desconto.
- O servidor confere: ativo, validade, usos, nível e primeira compra.
- O contador `uses` só sobe quando o pagamento é **aprovado**, não quando o cliente abandona o checkout.
- Em cada compra vale **um único desconto**: o maior entre cupom e indicação.
- O **preço mínimo** (`preco_minimo`, padrão R$ 20) nunca é furado e nunca aumenta o preço de tabela.
- Há limite de tentativas de cupom (20 erros a cada 15 minutos por local) contra chute de códigos.
- O banco recusa valores fora do formato (por exemplo `10%`). Crie cupons novos com `active` desligado, confira e só então ligue: um erro de digitação vale na hora para todos.

## 7. Indicação (indique e ganhe)

- Cada conta tem um código e um link (`seusite/?ref=CODIGO`), com botões de copiar e enviar por WhatsApp na aba Plano.
- Quem se cadastra pelo link tem desconto na **primeira compra**.
- Quando essa primeira compra é **aprovada**, quem indicou ganha dias de plano, liberados depois de uma espera (proteção contra estorno).
- Se o plano de quem indicou não está ativo, os dias ficam **guardados** e entram na próxima compra.
- Regras de proteção: a recompensa só sai com pagamento aprovado (nunca no cadastro), é de **uma por pessoa indicada**, tem teto por ano, é **desfeita** se o pagamento for reembolsado ou estornado, e não vale indicar a si mesmo.

Valores (tabela `settings`, você troca só o número em `value`):

| key | Para que serve | Padrão |
|---|---|---|
| `bonus_dias` | dias grátis de quem indicou | 30 |
| `desconto_indicado_percent` | desconto do indicado na primeira compra (máx. 90) | 10 |
| `max_recompensas_ano` | máximo de recompensas por pessoa a cada 12 meses | 12 |
| `espera_dias` | espera antes de liberar o bônus | 7 |
| `preco_minimo` | valor mínimo cobrado, em reais | 20 |

Os dias são liberados quando quem indicou abre o app (não existe robô rodando, o que poupa créditos).

## 8. Como a Netlify se liga ao Mercado Pago

```
Cliente        App             Servidor (Netlify)              Mercado Pago
  │ escolhe plano │                 │                               │
  │──────────────>│ POST /api/checkout {nível, período, cupom}      │
  │               │────────────────>│ calcula o preço (servidor)    │
  │               │                 │ grava o PEDIDO (valor esperado)│
  │               │                 │ cria a cobrança ─────────────>│
  │               │<── link de pagamento ─────────────────────────  │
  │ paga (Pix/cartão) ─────────────────────────────────────────────>│
  │               │                 │<── aviso (webhook) assinado ──│
  │               │                 │ valida a assinatura           │
  │               │                 │ consulta o pagamento na API ─>│
  │               │                 │ confere valor, moeda e pedido │
  │               │                 │ libera o plano (transação)    │
  │<── volta ao app (?pagamento=ok) │                               │
  │               │ consulta /api/me e mostra "Plano ativado"       │
```

Pontos de segurança desse vínculo:

1. **O app nunca informa o preço.** O servidor calcula e grava um **pedido** com o valor esperado, já com desconto.
2. O webhook **não confia no aviso**: valida a **assinatura** (HMAC-SHA256 com a chave secreta do webhook), depois **consulta o pagamento direto na API** do Mercado Pago e confere status aprovado, moeda BRL e valor igual ao do pedido.
3. O mesmo pagamento **nunca libera duas vezes** (o número do pagamento é único no banco; repetir o aviso não soma de novo).
4. **Reembolso ou estorno** de um pagamento já liberado desconta os meses do plano e cancela a recompensa de indicação.
5. Se o pagamento for **menor** que o pedido, nada é liberado.
6. Pix e cartão podem chegar como "pendente" e virar "aprovado" depois. O plano só é liberado na aprovação.

**Variáveis secretas** (ficam só no painel da Netlify, nunca no GitHub): `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `JWT_SECRET`, `BREVO_API_KEY` e `BREVO_SENDER_EMAIL` (remetente verificado no Brevo). Sem as duas do Brevo o app funciona, mas não envia e-mails.

O passo a passo resumido para fazer tudo manualmente está em `INSTRUCOES-DEPLOY-E-MERCADO-PAGO.md`. O passo a passo detalhado de criar a aplicação no Mercado Pago, as credenciais de teste, as contas de teste (vendedor e comprador), o webhook e a ida para produção está no `README.md` da pasta do projeto.

## 9. Como economiza créditos da Netlify

A Netlify cobra créditos por requisições, tráfego, computação (funções e banco) e deploys. O projeto foi desenhado para usar pouco de cada:

| Medida | O que economiza |
|---|---|
| **App local-first:** vender, bipar e consultar produto acontecem no aparelho | Elimina quase todas as requisições ao servidor e ao banco |
| **Plano grátis sem conta e sem nuvem** | Usuário que não paga não gera nenhum consumo |
| **"Fechar o dia":** um envio do banco inteiro, compactado, em vez de enviar item a item | Poucas requisições; menos tráfego; o banco fica pouco tempo ligado |
| **Lembrete só depois de 12 horas** sem envio (configurável) | Evita envios frequentes |
| **Consulta do plano a cada 4 horas** (só com internet) | Poucas chamadas, mas o vencimento, a suspensão e o limite de aparelhos são conferidos no mesmo dia. Sem internet o app continua funcionando |
| **Sem robôs agendados:** vencimento é calculado pela data; recompensas de indicação são liberadas quando a pessoa abre o app | Nenhuma computação rodando à toa |
| **Cupons e regras no banco** (e não no arquivo) | Mudar um cupom não gera deploy (15 créditos cada) |
| **Cache do app e service worker:** arquivos do app em cache longo | Menos requisições e menos tráfego |
| **Leitor de código de barras hospedado junto** (cópia própria no build) | Sem depender de terceiros e funciona offline |
| **Limites de tamanho e tentativas** nas rotas | Evita abuso que consumiria créditos |

Sobre o banco: pela documentação da Netlify lida durante o projeto, o custo do banco depende principalmente do **tempo em que ele fica ligado** (ele só dorme depois de 5 minutos sem uso), e não de quantos produtos a loja tem. Por isso o envio em **um só momento** (fechar o dia) é melhor do que envios espalhados o dia todo.

**O que ainda deve ser feito por você:**

- Ligar o **recarregamento automático de créditos** e criar um **alerta de uso**. Sem isso, se os créditos acabarem, todos os projetos da conta pausam.
- Fazer o **piloto** (3 a 5 lojas por 2 semanas) e olhar o consumo real no painel de uso da Netlify. As estimativas feitas durante o projeto são só estimativas e não foram medidas.
- Se precisar economizar mais, aumentar `syncHoras` em `config/planos.js`.

## 10. Segurança e limitações conhecidas

**Protegido de verdade (no servidor):** preços, validade do plano, chaves do Mercado Pago, dados e backups. Senhas com hash (scrypt), login com bloqueio por tentativas (15 erros em 15 minutos por local), limite de aparelhos por plano, suspensão de conta, desconto de primeira compra que não pode ser usado em dois pagamentos abertos ao mesmo tempo, login por token com validade de 30 dias, webhook com assinatura, limites de plano aplicados nos backups.

**Limitações:**

- **O código do app não dá para esconder.** O celular precisa baixá-lo para rodar. O build só minifica. Quem copiar leva o plano grátis; a nuvem e os planos pagos dependem do seu servidor.
- O limite do plano grátis é verificado no aparelho e pode ser burlado por quem entende do assunto.
- Os cabeçalhos de segurança permitem script embutido (`unsafe-inline`), porque o app usa `onclick` no HTML.
- **Recuperação de senha por e-mail** via link (Brevo). Se o Brevo não estiver configurado, o dono pode redefinir manualmente: `node scripts/hash-senha.mjs "NovaSenha123"` e colar o resultado na coluna `pass_hash` da conta, tabela `accounts`, no editor da Netlify.
- O teste grátis é por conta; alguém pode criar várias contas com e-mails diferentes.
- Com **dois aparelhos**, o servidor recusa o envio feito a partir de uma versão antiga e pede para restaurar ou substituir.
- O app guarda dados no navegador (cerca de 5 MB). Perder o celular antes de "Fechar o dia" perde o que não foi enviado.
- Nada apaga backups automaticamente.
- Os dados de clientes e vendas são **dados pessoais**: é preciso ter política de privacidade (LGPD) e termos de uso antes de vender. Esses textos não estão incluídos.

## 11. O que ainda precisa ser conferido antes de vender

1. Subir para o GitHub privado e conectar na Netlify (plano Pro).
2. Conferir se o deploy criou o banco e aplicou as quatro migrações.
3. Configurar `BREVO_API_KEY` e `BREVO_SENDER_EMAIL` na Netlify e confirmar que o e-mail de confirmação de cadastro chega.
4. Testar uma compra completa com as **credenciais e contas de teste** do Mercado Pago.
4. Testar vencimento, reembolso, cupom e indicação.
5. Trocar para as credenciais de **produção** e fazer uma compra real de valor baixo por Pix.
6. Rodar o piloto de 2 semanas e medir o consumo de créditos.
7. Escrever política de privacidade e termos de uso.

## 12. Rotina de operação

| Tarefa | Como |
|---|---|
| Mudar preço, limite ou período | Editar `config/planos.js`, commit, push |
| Criar ou desligar cupom | Editor de dados da Netlify, tabela `coupons` |
| Mudar regras da indicação ou preço mínimo | Editor de dados, tabela `settings` |
| Ver pagamentos e planos | Editor de dados, tabelas `payments` e `entitlements` |
| Dar dias de cortesia | Editar `period_end` da conta na tabela `entitlements` |
| Suspender uma conta (calote, abuso) | Editor de dados, tabela `accounts`, coluna `suspended` = `true` (ou SQL: `UPDATE accounts SET suspended = true WHERE email = 'cliente@email.com';`). Para liberar, volte para `false` |
| Redefinir senha de cliente | `scripts/hash-senha.mjs` e colar em `accounts.pass_hash` |
| Ver erros do pagamento | Painel da Netlify, Logs das Functions, função `mp-webhook` |
| Acompanhar consumo | Painel de uso de créditos da Netlify |
