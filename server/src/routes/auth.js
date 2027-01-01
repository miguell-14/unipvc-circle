const crypto = require('crypto');
const express = require('express');
const { User, PasswordReset } = require('../models');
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

// POST /api/v1/auth/register
// Corpo: { nome, email, password, papel? }   papel: 'estudante' (por omissão) ou 'organizacao'
// Resposta: 201 { token, user }
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { nome, email, password, papel } = req.body;

    // Passamos ao modelo só estes campos, e não o req.body inteiro. Assim
    // ninguém consegue enviar, por exemplo, o seu próprio passwordHash.
    const user = new User({ nome, email, papel });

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

    user.passwordHash = await hashPassword(password);
    // Se o email já existir, o índice único faz o save() falhar com o
    // erro 11000 e o errorHandler responde 409.
    await user.save();

    // O toJSON do modelo tira o passwordHash da resposta.
    res.status(201).json({ token: signToken(user), user });
  })
);

// POST /api/v1/auth/login
// Corpo: { email, password }
// Resposta: 200 { token, user }; 401 se o email ou a palavra-passe estiverem errados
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

    res.json({ token: signToken(user), user });
  })
);

// ---------- Recuperar a palavra-passe ----------
// 1. POST /auth/password/forgot { email }: se a conta existir, envia por email
//    um código de 6 dígitos, válido 15 minutos.
// 2. POST /auth/password/reset { email, codigo, nova }: com o código certo,
//    muda a palavra-passe e inicia a sessão.

const VALIDADE = 15 * 60 * 1000; // 15 minutos
const INTERVALO = 60 * 1000; // um código novo, no máximo, a cada minuto
const MAX_TENTATIVAS = 5;

// Guardamos um HMAC do código (um hash com o segredo do JWT), nunca o código.
// Com só um milhão de códigos possíveis, um hash simples descobria-se num
// instante; sem o segredo, quem visse a base de dados não conseguia.
const hashCodigo = (codigo) => crypto.createHmac('sha256', process.env.JWT_SECRET).update(codigo).digest('hex');

// Compara sem deixar que o tempo da comparação revele quantos caracteres
// estavam certos.
function mesmoCodigo(codigo, hash) {
  const a = Buffer.from(hashCodigo(codigo));
  const b = Buffer.from(hash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// POST /api/v1/auth/password/forgot
// Corpo: { email }
// Resposta: 204 sempre, exista ou não a conta, para não revelar que emails
// estão registados.
router.post(
  '/password/forgot',
  asyncHandler(async (req, res) => {
    const { email } = req.body;
    if (typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({ erro: 'Indica o teu email.', detalhes: { email: 'Indica o teu email.' } });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    const anterior = user && (await PasswordReset.findOne({ utilizador: user._id }));
    // Sem conta, ou com um código pedido há menos de um minuto: não envia
    // nada, mas responde igual. O intervalo impede que alguém use isto para
    // encher a caixa de correio de outra pessoa.
    if (!user || (anterior && Date.now() - anterior.updatedAt < INTERVALO)) return res.status(204).end();

    // randomInt usa o gerador criptográfico do Node (o Math.random não serve
    // para segredos). padStart: o 42 passa a "000042".
    const codigo = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    // upsert: substitui o código anterior, se houver, e volta a pôr as
    // tentativas a zero.
    await PasswordReset.findOneAndUpdate(
      { utilizador: user._id },
      { codigoHash: hashCodigo(codigo), tentativas: 0, expira: new Date(Date.now() + VALIDADE) },
      { upsert: true }
    );

    try {
      await sendEmail({
        para: user.email,
        nome: user.nome,
        assunto: `${codigo} é o teu código do UNIPVC Circle`,
        texto: `Olá, ${user.nome}.\n\nO teu código para mudar a palavra-passe do UNIPVC Circle é ${codigo}. É válido durante 15 minutos.\n\nSe não foste tu que o pediste, podes ignorar este email: a tua palavra-passe continua igual.`,
      });
    } catch (erro) {
      // Se o envio falhar, apaga o código (assim pode pedir outro logo) e diz
      // que não deu. Revela que a conta existe, mas só quando o envio falha.
      await PasswordReset.deleteOne({ utilizador: user._id });
      console.error('Falhou o envio do email de recuperação:', erro.message);
      return res.status(502).json({ erro: 'Não foi possível enviar o email. Tenta daqui a pouco.' });
    }
    res.status(204).end();
  })
);

// POST /api/v1/auth/password/reset
// Corpo: { email, codigo, nova }
// Resposta: 200 { token, user }, como o login; 400 se o código estiver errado
// ou expirado, ou se a palavra-passe nova não servir.
router.post(
  '/password/reset',
  asyncHandler(async (req, res) => {
    const { email, codigo, nova } = req.body;
    const erroPassword = validatePassword(nova);
    if (erroPassword) return res.status(400).json({ erro: 'Dados inválidos.', detalhes: { nova: erroPassword } });

    const errado = () => res.status(400).json({
      erro: 'Código errado ou expirado.',
      detalhes: { codigo: 'Código errado ou expirado. Confirma os 6 dígitos ou pede um novo.' },
    });
    if (typeof email !== 'string' || typeof codigo !== 'string') return errado();

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
    const pedido = user && (await PasswordReset.findOne({ utilizador: user._id, expira: { $gt: new Date() } }));
    if (!pedido || pedido.tentativas >= MAX_TENTATIVAS) return errado();
    if (!mesmoCodigo(codigo.trim(), pedido.codigoHash)) {
      // Conta a tentativa: com 5 tentativas em um milhão de códigos, adivinhar
      // é praticamente impossível.
      await PasswordReset.updateOne({ _id: pedido._id }, { $inc: { tentativas: 1 } });
      return errado();
    }

    user.passwordHash = await hashPassword(nova);
    await user.save();
    await pedido.deleteOne(); // cada código serve uma só vez
    res.json({ token: signToken(user), user });
  })
);

module.exports = router;
