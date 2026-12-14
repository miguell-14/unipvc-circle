// Copia do corpo do pedido só os campos permitidos. O resto é ignorado: assim
// ninguém consegue, por exemplo, validar a sua própria organização enviando
// { "estadoValidacao": "validada" }.
module.exports = (corpo, campos) => {
  const dados = {};
  for (const campo of campos) {
    if (campo in corpo) dados[campo] = corpo[campo];
  }
  return dados;
};
