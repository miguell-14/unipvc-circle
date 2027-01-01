const mongoose = require('mongoose');

// Um link enviado por email, para confirmar o email no registo ("confirmar")
// ou para escolher uma palavra-passe nova ("repor"). Cada utilizador tem no
// máximo um de cada tipo (índice único em utilizador + tipo): pedir outro
// substitui o anterior.
const emailTokenSchema = new mongoose.Schema(
  {
    utilizador: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    tipo: { type: String, enum: ['confirmar', 'repor'], required: true },
    // O link leva o token; aqui fica só o hash SHA-256 dele (ver routes/auth.js).
    tokenHash: { type: String, required: true, unique: true },
    // Só no "confirmar": o link já foi aberto. Guardamos o documento até
    // expirar para, se o link for aberto outra vez, dizer "já está confirmado"
    // em vez de "link inválido".
    usado: { type: Boolean, default: false },
    expira: { type: Date, required: true },
  },
  { timestamps: true }
);

emailTokenSchema.index({ utilizador: 1, tipo: 1 }, { unique: true });
// Índice TTL: o MongoDB apaga sozinho o documento quando passa a hora de
// "expira" (verifica mais ou menos a cada minuto). As rotas também confirmam
// a data, por causa desse atraso.
emailTokenSchema.index({ expira: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('EmailToken', emailTokenSchema);
