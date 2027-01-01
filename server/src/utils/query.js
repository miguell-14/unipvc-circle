const mongoose = require('mongoose');
const HttpError = require('./httpError');

// Leitura dos parâmetros da query (por exemplo ?categoria=festas&limite=10).
//
// Nunca passamos req.query diretamente ao MongoDB: ?categoria[$ne]=festas chega
// como { $ne: 'festas' }, que ele lia como uma condição (injeção NoSQL). Por
// isso cada função confirma o valor e responde 400 se não servir.
// Um parâmetro em falta ou vazio dá undefined, ou seja, "sem filtro".

// Um valor de uma lista fechada, por exemplo as categorias.
function readOption(query, nome, opcoes) {
  const valor = query[nome];
  if (!valor) return undefined;
  if (!opcoes.includes(valor)) {
    throw new HttpError(400, `Valor inválido em "${nome}". Usa: ${opcoes.join(', ')}.`);
  }
  return valor;
}

function readDate(query, nome) {
  if (!query[nome]) return undefined;
  const data = new Date(query[nome]);
  if (Number.isNaN(data.getTime())) throw new HttpError(400, `Data inválida em "${nome}".`);
  return data;
}

function readId(query, nome) {
  if (!query[nome]) return undefined;
  if (!mongoose.isValidObjectId(query[nome])) throw new HttpError(400, `Id inválido em "${nome}".`);
  return query[nome];
}

// Texto de pesquisa (?q=python), transformado numa expressão regular que
// ignora maiúsculas e acentos: "comecou" encontra "Começou". Como no Explorar,
// tiramos primeiro os acentos ao que a pessoa escreveu; depois cada vogal (e o
// c) passa a aceitar as suas versões com acento, por exemplo "o" -> [oóòôõ].
// Os caracteres especiais das expressões regulares (. * + ? ( ) ...) são
// escapados: "c++" procura mesmo "c++" e ninguém consegue montar uma
// expressão pesada que deixe o servidor lento.
const VARIANTES = { a: 'aáàâãÁÀÂÃ', e: 'eéèêÉÈÊ', i: 'iíìÍÌ', o: 'oóòôõÓÒÔÕ', u: 'uúùüÚÙÜ', c: 'cçÇ' };
function readSearch(query, nome) {
  const valor = query[nome];
  if (valor === undefined || valor === '') return undefined;
  if (typeof valor !== 'string') throw new HttpError(400, `Valor inválido em "${nome}".`);
  const texto = valor.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (!texto) return undefined;
  if (texto.length > 60) throw new HttpError(400, `A pesquisa em "${nome}" tem no máximo 60 caracteres.`);
  const escapado = texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const padrao = [...escapado].map((letra) => (VARIANTES[letra] ? `[${VARIANTES[letra]}]` : letra)).join('');
  return new RegExp(padrao, 'i');
}

// Número inteiro entre 1 e o máximo. Se vier outra coisa, usa o valor por omissão.
function readNumber(query, nome, { porOmissao, maximo }) {
  const numero = Number.parseInt(query[nome], 10);
  return numero >= 1 ? Math.min(numero, maximo) : porOmissao;
}

// Quantos elementos vêm de cada vez.
const readLimit = (query) => readNumber(query, 'limite', { porOmissao: 20, maximo: 50 });
const readPage = (query) => readNumber(query, 'pagina', { porOmissao: 1, maximo: 1000 });

module.exports = { readOption, readDate, readId, readSearch, readLimit, readPage };
