// Funções partilhadas pelos scripts de teste.
let falhas = 0;

// Devolve uma função que faz pedidos à API e responde { status, json }.
//   const pedido = criaPedido('http://localhost:3000');
//   await pedido('POST', '/events', { token, corpo: { titulo: '...' } });
function criaPedido(url) {
  const base = `${url.replace(/\/$/, '')}/api/v1`;
  return async function pedido(metodo, caminho, { token, corpo } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (corpo !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(base + caminho, {
      method: metodo,
      headers,
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    const json = await res.json().catch(() => null);
    return { status: res.status, json };
  };
}

// Escreve uma linha por verificação. Se falhar, mostra também o que veio.
function verifica(descricao, condicao, extra) {
  if (!condicao) falhas += 1;
  const detalhe = condicao || extra === undefined ? '' : `  -> ${JSON.stringify(extra)}`;
  console.log(`${condicao ? 'ok    ' : 'FALHOU'} ${descricao}${detalhe}`);
}

// Resumo final. O código de saída 1 diz ao terminal que algo falhou.
function resumo() {
  console.log(falhas === 0 ? '\nTudo certo.' : `\n${falhas} verificação(ões) falharam.`);
  process.exitCode = falhas === 0 ? 0 : 1;
}

module.exports = { criaPedido, verifica, resumo };
