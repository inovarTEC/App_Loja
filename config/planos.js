// =====================================================================
//  PLANOS, PREÇOS E LIMITES  (este é o ÚNICO arquivo que você edita)
//
//  Os valores abaixo são EXEMPLOS. Para mudar um preço ou limite:
//   1. edite este arquivo;  2. faça commit e envie ao GitHub;
//   3. a Netlify publica sozinha (um deploy custa 15 créditos).
//
//  O servidor sempre cobra o preço DESTE arquivo. O app só informa qual
//  plano o cliente escolheu, nunca o valor.
//
//  Em "limites": número = máximo permitido; null = sem limite.
//    p = produtos          k = clientes        f = funcionários
//    e = despesas          b = tipos de cartão
//    cred = clientes com crediário (talão) em aberto
// =====================================================================
export default {
  app: 'loja',                       // identificador interno (não mude depois de vender)
  nome: 'Estoque da Loja',           // aparece no checkout e no rodapé do plano grátis

  testeDias: 7,                      // teste grátis ao criar a conta
  carenciaDias: 3,                   // dias de tolerância depois de vencer
  retencaoBackupDias: 90,            // por quanto tempo o backup fica disponível para baixar após vencer
  syncHoras: 12,                     // o app lembra de enviar os dados se passou deste tempo
  avisos: [15, 7, 3, 1],             // avisa na tela quando faltam até estes dias (usa o primeiro como início)

  // Sem conta ou sem pagamento: funciona só no aparelho, sem nuvem.
  gratis: {
    limites: { p: 30, k: 20, f: 1, e: 5, b: 2, cred: 5 },
    logo: false,                     // sem logotipo no comprovante
    nuvem: false,
    aparelhos: 1,
  },

  // Teste grátis: usa os limites do nível abaixo, mas sem nuvem.
  teste: { nivel: 500 },

  // Níveis pagos (a chave é o número de produtos do plano).
  niveis: {
    100: {
      limites: { p: 100, k: 100, f: 3, e: null, b: null, cred: null },
      logo: true, nuvem: true, aparelhos: 1,
    },
    500: {
      limites: { p: 500, k: 500, f: 10, e: null, b: null, cred: null },
      logo: true, nuvem: true, aparelhos: 2,
    },
    1000: {
      limites: { p: 1000, k: 1000, f: 20, e: null, b: null, cred: null },
      logo: true, nuvem: true, aparelhos: 3,
    },
  },

  periodos: {
    semestral: { meses: 6, rotulo: 'Semestral' },
    anual: { meses: 12, rotulo: 'Anual' },
  },

  // Preços em reais, por nível e período.
  precos: {
    100: { semestral: 149.0, anual: 239.0 },
    500: { semestral: 249.0, anual: 399.0 },
    1000: { semestral: 349.0, anual: 559.0 },
  },
};
