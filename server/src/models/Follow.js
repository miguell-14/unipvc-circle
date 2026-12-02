const mongoose = require('mongoose');

// Um estudante segue uma organização. É a tabela de ligação da relação
// muitos-para-muitos entre User e Organization.
const followSchema = new mongoose.Schema(
  {
    utilizador: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'O utilizador é obrigatório.'],
    },
    organizacao: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'A organização é obrigatória.'],
    },
  },
  { timestamps: true }
);

// Índice único: o mesmo utilizador não segue a mesma organização duas vezes.
// Também serve a consulta "que organizações sigo?" (começa por utilizador).
followSchema.index({ utilizador: 1, organizacao: 1 }, { unique: true });

// O índice acima não ajuda a procurar por organização, porque começa por
// utilizador. Este serve "quem segue esta organização?", usado para enviar
// event:new aos seguidores e para contar seguidores.
followSchema.index({ organizacao: 1 });

module.exports = mongoose.model('Follow', followSchema);
