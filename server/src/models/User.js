const mongoose = require('mongoose');
const LINK_IMAGEM = require('../utils/imageLink');

const userSchema = new mongoose.Schema(
  {
    nome: {
      type: String,
      required: [true, 'O nome é obrigatório.'],
      trim: true,
      minlength: [2, 'O nome tem de ter pelo menos 2 caracteres.'],
      maxlength: [80, 'O nome tem no máximo 80 caracteres.'],
    },
    email: {
      type: String,
      required: [true, 'O email é obrigatório.'],
      // unique cria um índice único na base de dados. Não é um validador:
      // um email repetido dá o erro do MongoDB com code 11000, que as rotas
      // devem converter em 409.
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'O email não é válido.'],
    },
    // Guardamos só o hash do bcrypt, nunca a palavra-passe.
    // select: false faz com que as consultas não devolvam este campo.
    // No login é preciso pedi-lo: User.findOne({ email }).select('+passwordHash')
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    // Só as contas criadas pelo registo começam a false: a pessoa tem de abrir
    // o link que recebe no email (POST /auth/confirm). O valor por omissão é
    // true para as contas que já existiam antes desta regra e para as do seed,
    // que não têm o campo: o Mongoose dá-lhes o valor por omissão ao lê-las.
    emailConfirmado: { type: Boolean, default: true },
    // Fotografia de perfil: o caminho devolvido por POST /images (ou um link
    // https://), como o logótipo das organizações. Aparece no Perfil, nos
    // comentários e no separador Perfil.
    foto: {
      type: String,
      trim: true,
      maxlength: [500, 'O link da fotografia tem no máximo 500 caracteres.'],
      match: [LINK_IMAGEM, 'A fotografia tem de ser enviada pela app ou ser um link https://.'],
    },
    papel: {
      type: String,
      enum: {
        values: ['estudante', 'organizacao', 'admin'],
        message: 'Papel inválido: {VALUE}.',
      },
      default: 'estudante',
    },
  },
  {
    timestamps: true, // createdAt e updatedAt
    toJSON: {
      // Segunda proteção: mesmo que o documento tenha o hash carregado
      // (por exemplo logo a seguir a User.create), res.json(user) não o envia.
      transform(doc, ret) {
        delete ret.passwordHash;
        return ret;
      },
    },
  }
);

module.exports = mongoose.model('User', userSchema);
