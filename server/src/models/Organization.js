const mongoose = require('mongoose');
const LINK_IMAGEM = require('../utils/imageLink');

const organizationSchema = new mongoose.Schema(
  {
    nome: {
      type: String,
      required: [true, 'O nome é obrigatório.'],
      trim: true,
      unique: true, // não pode haver dois núcleos com o mesmo nome
      minlength: [2, 'O nome tem de ter pelo menos 2 caracteres.'],
      maxlength: [100, 'O nome tem no máximo 100 caracteres.'],
    },
    descricao: {
      type: String,
      trim: true,
      maxlength: [1000, 'A descrição tem no máximo 1000 caracteres.'],
    },
    // Opcional. Guarda-se como a imagem do evento (ver Event.js).
    logotipo: {
      type: String,
      trim: true,
      maxlength: [500, 'O link do logótipo tem no máximo 500 caracteres.'],
      match: [LINK_IMAGEM, 'O logótipo tem de ser enviado pela app ou ser um link https://.'],
    },
    tipo: {
      type: String,
      required: [true, 'O tipo é obrigatório.'],
      enum: {
        values: ['nucleo', 'associacao'],
        message: 'Tipo inválido: {VALUE}.',
      },
    },
    // Só organizações 'validada' podem publicar eventos e avisos.
    // Uma organização nova fica 'pendente' até o admin a validar.
    estadoValidacao: {
      type: String,
      enum: {
        values: ['pendente', 'validada', 'rejeitada'],
        message: 'Estado de validação inválido: {VALUE}.',
      },
      default: 'pendente',
    },
    // Utilizador (papel 'organizacao') que gere a organização.
    // unique: cada conta gere no máximo uma organização. Assim as rotas
    // descobrem a organização a partir do token, sem a pedir no corpo.
    dono: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'O dono é obrigatório.'],
      unique: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Organization', organizationSchema);
