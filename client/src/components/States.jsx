// Os três estados que qualquer lista pode ter antes de haver o que mostrar.

export function Loading() {
  return (
    <div className="pagina" role="status" aria-label="A carregar">
      <div className="esqueleto" />
      <div className="esqueleto" />
      <div className="esqueleto" />
    </div>
  );
}

export function ErrorMessage({ erro, onRetry }) {
  return (
    <div className="pagina">
      <div className="estado" role="alert">
        <h2>Não foi possível carregar</h2>
        <p>{erro.message}</p>
        {onRetry && <button type="button" className="botao" onClick={onRetry}>Tentar outra vez</button>}
      </div>
    </div>
  );
}

export function Empty({ titulo, children }) {
  return (
    <div className="estado">
      <h2>{titulo}</h2>
      {children}
    </div>
  );
}
