const crypto = require('crypto');
const express = require('express');
const { User, EmailToken } = require('../models');
const { validatePassword, hashPassword, checkPassword } = require('../utils/password');
const { signToken } = require('../utils/token');
const { validationDetails } = require('../middleware/errors');
const asyncHandler = require('../utils/asyncHandler');
const { sendEmail } = require('../services/email');

const router = express.Router();

// Só emails do IPVC: nome@ipvc.pt ou de uma escola, como nome@estg.ipvc.pt.
// O "(...)*" aceita zero ou mais partes antes de "ipvc.pt". Vale só para o
// registo: as contas que já existem (e as de demonstração, @demo.test, criadas
// pelo seed) continuam a entrar.
const EMAIL_IPVC = /@([a-z0-9-]+\.)*ipvc\.pt$/;

// ---------- Links enviados por email ----------
// Dois tipos: "confirmar" (o email, depois do registo) e "repor" (a
// palavra-passe). O link leva um token aleatório de 32 bytes; na base fica só o
// hash SHA-256 dele, para quem visse a base não conseguir usar os links.
// (Um hash simples chega: com 2^256 tokens possíveis não há como os adivinhar.)

const VALIDADE = { confirmar: 24 * 60 * 60 * 1000, repor: 60 * 60 * 1000 }; // 24 horas e 1 hora
const INTERVALO = 60 * 1000; // um email novo do mesmo tipo, no máximo, a cada minuto
const CAMINHO = { confirmar: '/confirmar', repor: '/repor' };

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

// O endereço do site vem da configuração e nunca do pedido: se usássemos o
// cabeçalho Host, alguém podia pedir um link para o email de outra pessoa com
// "Host: site-falso.com" e o email levava-a a entregar o token a esse site.
// O Render define RENDER_EXTERNAL_URL sozinho; no computador é o localhost.
const siteUrl = () => process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || `http://localhost:${process.env.PORT || 3000}`;

const TEXTOS = {
  confirmar: (nome, link) => ({
    assunto: 'Confirma o teu email no UNIPVC Circle',
    texto: `Olá, ${nome}.\n\nPara ativar a tua conta no UNIPVC Circle, abre este link (é válido durante 24 horas):\n\n${link}\n\nSe não foste tu que criaste a conta, ignora este email: sem confirmação, a conta não fica ativa.`,
  }),
  repor: (nome, link) => ({
    assunto: 'Escolhe uma palavra-passe nova no UNIPVC Circle',
    texto: `Olá, ${nome}.\n\nPara escolheres uma palavra-passe nova no UNIPVC Circle, abre este link (é válido durante 1 hora):\n\n${link}\n\nSe não foste tu que o pediste, ignora este email: a tua palavra-passe continua igual.`,
  }),
};

// Cria (ou substitui) o link deste tipo e envia-o. Devolve false, sem enviar,
// se já foi enviado um há menos de um minuto: assim ninguém usa a app para
// encher a caixa de correio de outra pessoa. Se o envio falhar, apaga o link e
// lança o erro.
async function sendLink(user, tipo) {
  const anterior = await EmailToken.findOne({ utilizador: user._id, tipo });
  if (anterior && Date.now() - anterior.updatedAt < INTERVALO) return false;

  const token = crypto.randomBytes(32).toString('base64url'); // base64url: pode ir num URL sem escapar
  await EmailToken.findOneAndUpdate(
    { utilizador: user._id, tipo },
    { tokenHash: hashToken(token), usado: false, expira: new Date(Date.now() + VALIDADE[tipo]) },
    { upsert: true }
  );
  const { assunto, texto } = TEXTOS[tipo](user.nome, `${siteUrl()}${CAMINHO[tipo]}?token=${token}`);
  try {
    await sendEmail({ para: user.email, nome: user.nome, assunto, texto });
  } catch (erro) {
    await EmailToken.deleteOne({ utilizador: user._id, tipo });
    throw erro;
  }
  return true;
}

// O link deste tipo com este token, se ainda for válido.
async function findLink(token, tipo) {
  if (typeof token !== 'string' || !token) return null;
  return EmailToken.findOne({ tokenHash: hashToken(token), tipo, expira: { $gt: new Date() } });
}

const falhaEnvio = (res, erro) => {
  console.error('Falhou o envio de um email:', erro.message);
  return res.status(502).json({ erro: 'Não foi possível enviar o email. Tenta daqui a pouco.' });
};

// POST /api/v1/auth/register
// Corpo: { nome, email, password, papel? }   papel: 'estudante' (por omissão) ou 'organizacao'
// Resposta: 201 { email }. A conta fica por confirmar e recebe um email com o
// link; só depois de o abrir é que se pode entrar. Não devolve token.
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { nome, email, password, papel } = req.body;

    // Passamos ao modelo só estes campos, e não o req.body inteiro. Assim
    // ninguém consegue enviar, por exemplo, o seu próprio passwordHash.
    const user = new User({ nome, email, papel, emailConfirmado: false });

    // Juntamos todos os erros numa só resposta, para o formulário os poder
    // mostrar ao mesmo tempo: os do modelo (nome, email, papel) e os da
    // palavra-passe. O passwordHash fica de fora porque ainda não existe.
    const erroModelo = user.validateSync(['nome', 'email', 'papel']);
    const detalhes = erroModelo ? validationDetails(erroModelo) : {};
    if (!detalhes.email && !EMAIL_IPVC.test(user.email)) {
      detalhes.email = 'Usa o teu email do IPVC (por exemplo, nome@ipvc.pt ou nome@estg.ipvc.pt).';
    }
    if (user.papel === 'admin') {
      detalhes.papel = 'Não é possível criar contas de admin pelo registo.';
    }
    const erroPassword = validatePassword(password);
    if (erroPassword) detalhes.password = erroPassword;

    if (Object.keys(detalhes).length > 0) {
      return res.status(400).json({ erro: 'Dados inválidos.', detalhes });
    }

    // Uma conta com este email que nunca foi confirmada (alguém se enganou no
    // email, ou usou o de outra pessoa) não impede o registo: é substituída.
    // Quem a criou nunca conseguiu entrar, por isso não se perde nada.
    const antiga = await User.findOne({ email: user.email, emailConfirmado: false });
    if (antiga) {
      await EmailToken.deleteMany({ utilizador: antiga._id });
      await antiga.deleteOne();
    }

    user.passwordHash = await hashPassword(password);
    // Se o email já existir (numa conta confirmada), o índice único faz o
    // save() falhar com o erro 11000 e o errorHandler responde 409.
    await user.save();

    try {
      await sendLink(user, 'confirmar');
    } catch (erro) {
      // Sem email, a conta nunca se podia ativar: apaga-a, para a pessoa poder
      // tentar outra vez com o mesmo email.
      await user.deleteOne();
      return falhaEnvio(res, erro);
    }
    res.status(201).json({ email: user.email });
  })
);

// POST /api/v1/auth/login
// Corpo: { email, password }
// Resposta: 200 { token, user }; 401 se o email ou a palavra-passe estiverem
// errados; 403 com codigo "email_por_confirmar" se a conta ainda não foi
// confirmada.
router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    // Os dois têm de ser texto. Sem esta verificação, alguém podia enviar
    // { "email": { "$ne": null } } e o MongoDB lia-o como uma condição
    // ("qualquer email diferente de null") em vez de um email. É a chamada
    // injeção NoSQL.
    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ erro: 'Indica o email e a palavra-passe.' });
    }

    // O passwordHash tem select: false no modelo, por isso pede-se aqui.
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
    const certa = user !== null && (await checkPassword(password, user.passwordHash));

    // A mesma resposta para "email não existe" e "palavra-passe errada",
    // para não revelar que emails estão registados.
    if (!certa) {
      return res.status(401).json({ erro: 'Email ou palavra-passe errados.' });
    }
    // Só se diz que falta confirmar a quem acertou na palavra-passe.
    if (!user.emailConfirmado) {
      return res.status(403).json({
        erro: 'Ainda não confirmaste o teu email. Abre o link que te enviámos (vê também o spam).',
        codigo: 'email_por_confirmar',
      });
    }

    res.json({ token: signToken(user), user });
  })
);

// POST /api/v1/auth/confirm
// Corpo: { token }, o do link do email.
// Resposta: 200 { token, user }: confirma o email e inicia logo a sessão.
// Se o link já tinha sido aberto, 200 { jaConfirmado: true }, sem sessão (há
// programas de email que abrem os links sozinhos, para os analisar, antes de a
// pessoa lhes tocar). 400 se o link não existir ou tiver expirado.
router.post(
  '/confirm',
  asyncHandler(async (req, res) => {
    const link = await findLink(req.body.token, 'confirmar');
    if (!link) return res.status(400).json({ erro: 'Este link não é válido ou já expirou. Pede um novo.' });
    if (link.usado) return res.json({ jaConfirmado: true });

    const user = await User.findByIdAndUpdate(link.utilizador, { emailConfirmado: true }, { new: true });
    if (!user) return res.status(400).json({ erro: 'Este link não é válido ou já expirou. Pede um novo.' });
    link.usado = true;
    await link.save();
    res.json({ token: signToken(user), user });
  })
);

// POST /api/v1/auth/confirm/resend
// Corpo: { email }
// Resposta: 204 sempre, para não revelar que emails estão registados. Só envia
// se a conta existir e ainda estiver por confirmar.
router.post(
  '/confirm/resend',
  asyncHandler(async (req, res) => {
    const { email } = req.body;
    if (typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({ erro: 'Indica o teu email.', detalhes: { email: 'Indica o teu email.' } });
    }
    const user = await User.findOne({ email: email.trim().toLowerCase(), emailConfirmado: false });
    if (user) {
      try {
        await sendLink(user, 'confirmar');
      } catch (erro) {
        return falhaEnvio(res, erro);
      }
    }
    res.status(204).end();
  })
);

// POST /api/v1/auth/password/forgot
// Corpo: { email }
// Resposta: 204 sempre, exista ou não a conta. Se existir, envia um link para
// escolher uma palavra-passe nova, válido durante 1 hora.
router.post(
  '/password/forgot',
  asyncHandler(async (req, res) => {
    const { email } = req.body;
    if (typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({ erro: 'Indica o teu email.', detalhes: { email: 'Indica o teu email.' } });
    }
    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (user) {
      try {
        await sendLink(user, 'repor');
      } catch (erro) {
        // Revela que a conta existe, mas só quando o envio falha.
        return falhaEnvio(res, erro);
      }
    }
    res.status(204).end();
  })
);

// POST /api/v1/auth/password/reset
// Corpo: { token, nova }
// Resposta: 200 { token, user }, como o login. 400 se o link não for válido
// ou a palavra-passe nova não servir.
router.post(
  '/password/reset',
  asyncHandler(async (req, res) => {
    const { token, nova } = req.body;
    const erroPassword = validatePassword(nova);
    if (erroPassword) return res.status(400).json({ erro: 'Dados inválidos.', detalhes: { nova: erroPassword } });

    const link = await findLink(token, 'repor');
    const user = link && (await User.findById(link.utilizador));
    if (!user) return res.status(400).json({ erro: 'Este link não é válido ou já expirou. Pede um novo.' });

    user.passwordHash = await hashPassword(nova);
    // Quem abriu o link provou que recebe os emails desta conta.
    user.emailConfirmado = true;
    await user.save();
    await link.deleteOne(); // cada link serve uma só vez
    res.json({ token: signToken(user), user });
  })
);

module.exports = router;
