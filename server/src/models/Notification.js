const mongoose = require('mongoose');

// Notificação para um utilizador. Fica guardada para quem não estava ligado
// no momento; quem está ligado recebe-a também por Socket.IO
// (notification:new na sala user:ID).
const notificationSchema = new mongoose.Schema(
  {
    destinatario: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'O destinatário é obrigatório.'],
    },
    tipo: {
      type: String,
      required: [true, 'O tipo é obrigatório.'],
      enum: {
        values: [
          'evento_novo', // uma organização seguida publicou um evento
          'evento_cancelado', // um evento com "Vou" ou "Tenho interesse" foi cancelado
          'aviso', // aviso de uma organização seguida ou de um evento marcado
          'organizacao_validada', // para o dono, quando o admin valida
          'organizacao_rejeitada', // para o dono, quando o admin rejeita
        ],
        message: 'Tipo de notificação inválido: {VALUE}.',
      },
    },
    // Referência "polimórfica": pode apontar para um evento, um aviso ou uma
    // organização. O refPath diz ao Mongoose que o nome do modelo está no
    // campo modeloReferencia, e assim o populate('referencia') funciona.
    referencia: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, 'A referência é obrigatória.'],
      refPath: 'modeloReferencia',
    },
    modeloReferencia: {
      type: String,
      required: true,
      enum: ['Event', 'Announcement', 'Organization'],
    },
    // Texto já pronto a mostrar ("NEI publicou: Jantar de Natal").
    // Escreve-se quando a notificação é criada, para a lista e o evento
    // Socket.IO não precisarem de ir buscar mais dados.
    texto: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    lida: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// Notificações de um utilizador, mais recentes primeiro (e contar não lidas).
notificationSchema.index({ destinatario: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
