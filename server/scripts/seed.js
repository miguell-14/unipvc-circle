// Cria (ou atualiza) as contas base: um admin e uma conta de demonstração por
// papel. Uso, dentro de server/:  npm run seed
//
// As credenciais vêm do .env (ADMIN_EMAIL, ADMIN_PASSWORD, DEMO_PASSWORD) e
// nunca ficam no código. Pode correr-se várias vezes: se a conta já existir,
// atualiza o nome, o papel e a palavra-passe em vez de criar outra.
// Atenção: usa a base do MONGODB_URI, que é a mesma do site público.
require('dotenv').config();

// O mesmo problema de DNS do src/index.js (ver DECISIONS.md).
require('node:dns').setServers(['1.1.1.1', '8.8.8.8']);

const mongoose = require('mongoose');
const { User } = require('../src/models');
const { validatePassword, hashPassword } = require('../src/utils/password');

const { MONGODB_URI, ADMIN_EMAIL, ADMIN_PASSWORD, DEMO_PASSWORD } = process.env;

// Os emails de demonstração usam o domínio .test, reservado para testes:
// nunca pertence a ninguém.
const contas = [
  { nome: 'Administração UNIPVC Circle', email: ADMIN_EMAIL, papel: 'admin', password: ADMIN_PASSWORD },
  { nome: 'Estudante Demo', email: 'estudante@demo.test', papel: 'estudante', password: DEMO_PASSWORD },
  { nome: 'Organização Demo', email: 'organizacao@demo.test', papel: 'organizacao', password: DEMO_PASSWORD },
];

async function main() {
  const faltam = ['MONGODB_URI', 'ADMIN_EMAIL', 'ADMIN_PASSWORD', 'DEMO_PASSWORD'].filter((n) => !process.env[n]);
  if (faltam.length > 0) {
    throw new Error(`faltam variáveis no .env: ${faltam.join(', ')}`);
  }
  for (const nome of ['ADMIN_PASSWORD', 'DEMO_PASSWORD']) {
    const erro = validatePassword(process.env[nome]);
    if (erro) throw new Error(`${nome}: ${erro}`);
  }

  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 8000 });

  for (const conta of contas) {
    let user = await User.findOne({ email: conta.email.trim().toLowerCase() });
    const nova = user === null;
    if (nova) user = new User({ email: conta.email });
    user.set({ nome: conta.nome, papel: conta.papel, passwordHash: await hashPassword(conta.password) });
    await user.save(); // corre todas as validações do modelo
    console.log(`${nova ? 'criada    ' : 'atualizada'} ${user.email} (${user.papel})`);
  }
}

main()
  .catch((err) => {
    console.error('O seed falhou:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
