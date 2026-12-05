// Monta as dependências reais (banco, Mercado Pago, variáveis). Os testes usam versões falsas no lugar.
import { makeRepo } from './repo.js';
import * as mp from './mp.js';
import { sendEmail } from './email.js';

let pool;
async function getPool() {
  if (!pool) {
    const { getDatabase } = await import('@netlify/database');
    pool = getDatabase().pool;
  }
  return pool;
}

export function deps() {
  return {
    repo: makeRepo(getPool),
    mp,
    env: process.env,
    sendEmail,
    now: () => Date.now(),
  };
}
