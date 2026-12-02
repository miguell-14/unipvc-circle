const express = require('express');
const { User } = require('../models');
const { validatePassword, hashPassword, checkPassword } = require('../utils/password');
const { signToken } = require('../utils/token');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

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
    const detalhes = {};
    const erroModelo = user.validateSync(['nome', 'email', 'papel']);
    if (erroModelo) {
      for (const [campo, e] of Object.entries(erroModelo.errors)) detalhes[campo] = e.message;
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

module.exports = router;
