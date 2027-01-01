const mongoose = require('mongoose');

// Um pedido de recuperação da palavra-passe: o código de 6 dígitos enviado por
// email. Cada utilizador tem no máximo um (índice único): pedir outro código
// substitui o anterior.
const passwordResetSchema = new mongoose.Schema(
  {
    utilizador: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    // Nunca guardamos o código em claro, só um HMAC dele (ver routes/auth.js).
    codigoHash: { type: String, required: true },
    // Códigos errados já tentados. Ao fim de 5, este código deixa de servir.
    tentativas: { type: Number, default: 0 },
    expira: { type: Date, required: true },
  },
  { timestamps: true }
);

// Índice TTL: o MongoDB apaga sozinho o documento quando passa a hora de
// "expira" (verifica mais ou menos a cada minuto). As rotas também confirmam
// a data, por causa desse atraso.
passwordResetSchema.index({ expira: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('PasswordReset', passwordResetSchema);
