const mongoose = require('mongoose');

// Aviso de uma organização (por exemplo "mudámos de sala").
// Pode ser geral ou dizer respeito a um evento.
const announcementSchema = new mongoose.Schema(
  {
    organizacao: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'A organização é obrigatória.'],
    },
    // Opcional. Se existir, a rota tem de confirmar que o evento é da
    // mesma organização (o modelo não consegue verificar isso sozinho).
    evento: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      default: null,
    },
    texto: {
      type: String,
      required: [true, 'O aviso não pode estar vazio.'],
      trim: true,
      maxlength: [1000, 'O aviso tem no máximo 1000 caracteres.'],
    },
  },
  { timestamps: true }
);

// Avisos de uma organização e avisos de um evento, mais recentes primeiro.
announcementSchema.index({ organizacao: 1, createdAt: -1 });
announcementSchema.index({ evento: 1, createdAt: -1 });

module.exports = mongoose.model('Announcement', announcementSchema);
