const mongoose = require('mongoose');

const MAX_TEXTO = 300;

// Um aviso pode ter 1000 caracteres e um motivo de cancelamento 500. Na lista
// de notificações basta o início; o texto completo está no documento referido.
// [...texto] separa por caracteres e assim não corta um emoji ao meio.
function shorten(texto) {
  if (typeof texto !== 'string') return texto;
  const caracteres = [...texto.trim()];
  if (caracteres.length <= MAX_TEXTO) return texto;
  return `${caracteres.slice(0, MAX_TEXTO - 1).join('').trimEnd()}…`;
}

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
          'evento_alterado', // mudou a hora ou o local de um evento com "Vou" ou "Tenho interesse"
          'evento_cancelado', // foi cancelado um evento marcado ou de uma organização seguida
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
      set: shorten, // corta o que passar de 300 caracteres, em vez de dar erro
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
