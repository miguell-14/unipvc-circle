const mongoose = require('mongoose');

// Comentário a um evento. A "data" do modelo planeado é o createdAt,
// que o timestamps preenche sozinho.
const commentSchema = new mongoose.Schema(
  {
    evento: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: [true, 'O evento é obrigatório.'],
    },
    autor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'O autor é obrigatório.'],
    },
    texto: {
      type: String,
      required: [true, 'O comentário não pode estar vazio.'],
      trim: true, // com trim, um texto só com espaços fica vazio e falha o required
      maxlength: [500, 'O comentário tem no máximo 500 caracteres.'],
    },
  },
  { timestamps: true }
);

// Comentários de um evento, por ordem de chegada.
commentSchema.index({ evento: 1, createdAt: 1 });

module.exports = mongoose.model('Comment', commentSchema);
