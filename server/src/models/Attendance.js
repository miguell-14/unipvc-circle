const mongoose = require('mongoose');

// "Vou" ou "Tenho interesse" de um estudante num evento.
const attendanceSchema = new mongoose.Schema(
  {
    utilizador: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'O utilizador é obrigatório.'],
    },
    evento: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: [true, 'O evento é obrigatório.'],
    },
    tipo: {
      type: String,
      required: [true, 'O tipo é obrigatório.'],
      enum: {
        values: ['vou', 'interesse'],
        message: 'Tipo inválido: {VALUE}. Usa "vou" ou "interesse".',
      },
    },
  },
  { timestamps: true }
);

// Índice único em (utilizador, evento): cada estudante tem no máximo um
// registo por evento. Passar de "interesse" para "vou" altera o tipo do
// registo que já existe, em vez de criar um segundo. Na rota isto faz-se
// com findOneAndUpdate(..., { upsert: true }).
attendanceSchema.index({ utilizador: 1, evento: 1 }, { unique: true });

// Contar quantos "vou" e "interesse" tem um evento.
attendanceSchema.index({ evento: 1, tipo: 1 });

module.exports = mongoose.model('Attendance', attendanceSchema);
