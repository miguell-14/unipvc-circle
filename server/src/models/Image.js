const mongoose = require('mongoose');

// Uma imagem enviada pela app: a fotografia de um evento ou o logótipo de uma
// organização. Os bytes ficam na própria base de dados porque o disco do
// Render é apagado a cada deploy, e assim não é preciso outro serviço.
// O evento e a organização guardam só o caminho: /api/v1/images/<id>.
const imageSchema = new mongoose.Schema(
  {
    dados: { type: Buffer, required: true },
    // Lido dos próprios bytes (ver routes/images.js). É o Content-Type com
    // que a imagem volta a sair.
    tipo: { type: String, required: true, enum: ['image/jpeg', 'image/png', 'image/webp'] },
    // Conta que a enviou. Serve para limitar quantas imagens cada conta envia
    // por dia.
    dono: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

// Para contar depressa as imagens que uma conta enviou nas últimas 24 horas.
imageSchema.index({ dono: 1, createdAt: 1 });

module.exports = mongoose.model('Image', imageSchema);
