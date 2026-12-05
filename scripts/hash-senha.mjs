// Gera o hash de uma senha nova, para redefinir a senha de um cliente direto no banco.
// Uso:  node scripts/hash-senha.mjs "NovaSenha123"
// Depois, no console SQL do banco da Netlify:
//   UPDATE accounts SET pass_hash = '<hash gerado>' WHERE email = 'cliente@exemplo.com';
import { hashPassword } from '../netlify/lib/security.js';
const senha = process.argv[2];
if (!senha || senha.length < 8) { console.error('Informe uma senha de pelo menos 8 caracteres.'); process.exit(1); }
console.log(await hashPassword(senha));
