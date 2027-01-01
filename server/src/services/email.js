// Envio de emails pela API HTTP do Brevo (https://www.brevo.com).
// Usamos a API e não SMTP porque é um simples pedido HTTPS, que funciona em
// qualquer alojamento (incluindo o Render).
//
// Variáveis de ambiente (no .env e no Render, nunca no código):
//   BREVO_API_KEY  a chave da API do Brevo
//   EMAIL_FROM     o remetente, um email confirmado no Brevo
//
// Sem BREVO_API_KEY, no computador de quem desenvolve, o email é escrito no
// terminal em vez de enviado, para se poder testar sem conta. No Render
// (a variável RENDER existe lá) isso seria mostrar os links nos registos, por
// isso dá erro.

const BREVO = 'https://api.brevo.com/v3/smtp/email';

// O test:api troca o envio por uma função que guarda os emails numa lista.
let transporteDeTeste = null;
function setEmailTransport(fn) {
  transporteDeTeste = fn;
}

// email: { para, nome, assunto, texto }
async function sendEmail(email) {
  if (transporteDeTeste) return transporteDeTeste(email);

  const { BREVO_API_KEY, EMAIL_FROM } = process.env;
  if (!BREVO_API_KEY || !EMAIL_FROM) {
    if (process.env.RENDER) throw new Error('Faltam BREVO_API_KEY ou EMAIL_FROM nas variáveis do Render.');
    console.log(`\n[email não enviado: falta BREVO_API_KEY]\nPara: ${email.para}\nAssunto: ${email.assunto}\n${email.texto}\n`);
    return undefined;
  }

  const res = await fetch(BREVO, {
    method: 'POST',
    headers: { 'api-key': BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'UNIPVC Circle', email: EMAIL_FROM },
      to: [{ email: email.para, name: email.nome }],
      subject: email.assunto,
      textContent: email.texto,
    }),
  });
  if (!res.ok) throw new Error(`O Brevo recusou o email (${res.status}): ${await res.text()}`);
  return undefined;
}

module.exports = { sendEmail, setEmailTransport };
