// Moldura do login e do registo, que não têm navegação em baixo.
export default function AuthLayout({ titulo, children }) {
  return (
    <main className="app entrada">
      <header className="entrada-topo">
        <img src="/favicon.svg" alt="" width="56" height="56" />
        <p className="entrada-nome">UNIPVC Circle</p>
        <p>Os eventos dos núcleos e da associação, num só sítio.</p>
      </header>
      <section className="cartao entrada-cartao">
        <h1>{titulo}</h1>
        {children}
      </section>
    </main>
  );
}
