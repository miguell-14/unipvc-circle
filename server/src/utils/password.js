const bcrypt = require('bcryptjs');

// Custo do bcrypt: o hash é calculado 2^10 vezes. Quanto mais alto, mais
// lento fica um ataque de força bruta, mas também cada login. Com 10, cada
// hash demora poucas dezenas de milissegundos.
const CUSTO = 10;

// Regras da palavra-passe. Devolve a mensagem de erro, ou null se estiver bem.
// O modelo User não as pode verificar, porque só recebe o hash.
function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return 'A palavra-passe tem de ter pelo menos 8 caracteres.';
  }
  // O bcrypt só usa os primeiros 72 bytes e ignora o resto sem avisar.
  // (Atenção: letras com acento ocupam 2 bytes.)
  if (Buffer.byteLength(password) > 72) {
    return 'A palavra-passe é demasiado longa (máximo 72 bytes).';
  }
  return null;
}

// O hash inclui um "sal" aleatório: duas contas com a mesma palavra-passe
// ficam com hashes diferentes.
function hashPassword(password) {
  return bcrypt.hash(password, CUSTO);
}

// Compara a palavra-passe escrita no login com o hash guardado.
function checkPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

module.exports = { validatePassword, hashPassword, checkPassword };
