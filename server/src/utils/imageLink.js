// O que se aceita na imagem de um evento e no logótipo de uma organização:
//   - o caminho de uma imagem enviada pela app: /api/v1/images/<id>
//     (o id do MongoDB tem 24 caracteres hexadecimais);
//   - um link https para uma imagem noutro site. Tem de ser https porque o
//     site também é, e o browser pode bloquear imagens http numa página https.
module.exports = /^(\/api\/v1\/images\/[0-9a-f]{24}|https:\/\/\S+)$/;
