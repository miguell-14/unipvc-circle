const mongoose = require('mongoose');
const LINK_IMAGEM = require('../utils/imageLink');

const eventSchema = new mongoose.Schema(
  {
    titulo: {
      type: String,
      required: [true, 'O título é obrigatório.'],
      trim: true,
      minlength: [3, 'O título tem de ter pelo menos 3 caracteres.'],
      maxlength: [120, 'O título tem no máximo 120 caracteres.'],
    },
    descricao: {
      type: String,
      trim: true,
      maxlength: [2000, 'A descrição tem no máximo 2000 caracteres.'],
    },
    // Guardamos valores sem acentos e em minúsculas; o frontend mostra
    // "Festas", "Desporto", "Cultura" e "Académico".
    categoria: {
      type: String,
      required: [true, 'A categoria é obrigatória.'],
      enum: {
        values: ['festas', 'desporto', 'cultura', 'academico'],
        message: 'Categoria inválida: {VALUE}.',
      },
    },
    inicio: {
      type: Date,
      required: [true, 'A data de início é obrigatória.'],
    },
    // Obrigatória: é com ela que se sabe que eventos estão "a decorrer agora"
    // e quando é que um evento sai da agenda.
    fim: {
      type: Date,
      required: [true, 'A data de fim é obrigatória.'],
      validate: {
        // Num validador, "this" é o documento quando se faz save() ou create().
        // Em updates (findByIdAndUpdate com runValidators), "this" não é o
        // documento e this.inicio fica undefined, por isso o validador deixa
        // passar. Para editar um evento, usar doc.set(...) e doc.save().
        validator(fim) {
          return !this.inicio || fim > this.inicio;
        },
        message: 'O fim tem de ser depois do início.',
      },
    },
    local: {
      type: String,
      required: [true, 'O local é obrigatório.'],
      trim: true,
      maxlength: [150, 'O local tem no máximo 150 caracteres.'],
    },
    // Opcional. Guardamos só o caminho da imagem: uma enviada pela app (ver
    // models/Image.js) ou um link https para outro site (ver utils/imageLink.js).
    imagem: {
      type: String,
      trim: true,
      maxlength: [500, 'O link da imagem tem no máximo 500 caracteres.'],
      match: [LINK_IMAGEM, 'A imagem tem de ser enviada pela app ou ser um link https://.'],
    },
    organizacao: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'A organização é obrigatória.'],
    },
    // Um evento cancelado não se apaga: continua visível, com o motivo,
    // para quem marcou "Vou" ou "Tenho interesse" perceber o que aconteceu.
    estado: {
      type: String,
      enum: {
        values: ['ativo', 'cancelado'],
        message: 'Estado inválido: {VALUE}.',
      },
      default: 'ativo',
    },
    motivoCancelamento: {
      type: String,
      trim: true,
      maxlength: [500, 'O motivo tem no máximo 500 caracteres.'],
      // Só é obrigatório quando o evento está cancelado.
      required: [
        function () {
          return this.estado === 'cancelado';
        },
        'O motivo do cancelamento é obrigatório.',
      ],
    },
  },
  { timestamps: true }
);

// Agenda: eventos ordenados por data de início.
eventSchema.index({ inicio: 1 });
// Página da organização e feed: eventos de uma organização (ou de várias,
// com $in) ordenados por data.
eventSchema.index({ organizacao: 1, inicio: 1 });

module.exports = mongoose.model('Event', eventSchema);
