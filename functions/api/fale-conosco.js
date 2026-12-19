// Fale Conosco: recebe o formulário da página de Contato e manda e-mail para
// o destino verificado (CONTACT_TO_EMAIL=contato@dicasrio.com.br) via
// Cloudflare Email Sending (REST).
//
// Por que REST e não binding: o site é Cloudflare Pages, e Pages
// Functions não têm o binding send_email (só Workers têm). A REST
// API é a rota oficial equivalente. No plano gratuito, o envio é
// liberado para endereços de destino verificados na conta — que é
// exatamente o caso aqui (só mandamos para o nosso próprio e-mail).
//
// Configuração única do Leko na Cloudflare (sem apagar nenhum
// secret/variável existente):
//   1. Compute → Email Service → Email Routing → Destination
//      Addresses → adicionar contato@dicasrio.com.br e clicar no
//      link de verificação que chega nessa caixa.
//   2. Compute → Email Service → Email Sending → Onboard Domain →
//      subdomínio envios.dicasrio.com.br (subdomínio para NÃO mexer
//      no MX/e-mail atual do domínio principal) e aceitar os
//      registros DNS que a Cloudflare criar.
//   3. My Profile → API Tokens → Create Token → permissão
//      "Email Sending: Edit" na conta.
//   4. Workers & Pages → rj-dicas-site → Settings → Variables and
//      Secrets, em Production E Preview:
//        CF_ACCOUNT_ID       = ID da conta Cloudflare
//        CF_EMAIL_API_TOKEN  = token do passo 3 (como Secret)
//        CONTACT_FROM_EMAIL  = contato@envios.dicasrio.com.br
//      (opcional: CONTACT_TO_EMAIL, padrão contato@dicasrio.com.br)
// Sem essas variáveis, POST responde 503 e o formulário mostra o
// e-mail direto como alternativa — nada quebra.
//
// O e-mail chega "de" CONTACT_FROM_EMAIL (não dá para fingir que
// veio do e-mail da pessoa: SPF/DMARC barrariam), mas com
// reply-to da pessoa: apertar Responder escreve para ela.

const ASSUNTOS = {
  sugestao: 'Sugestão',
  parceria: 'Parceria',
  imprensa: 'Imprensa',
  outros: 'Outros',
};
const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function json(dados, status = 200) {
  return new Response(JSON.stringify(dados), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function texto(valor, maximo) {
  return typeof valor === 'string' ? valor.trim().slice(0, maximo) : '';
}

// Limite simples por IP reaproveitando o KV das curtidas (prefixo
// próprio, não mistura com os votos). Sem KV, segue sem limite —
// honeypot + tempo mínimo continuam valendo.
async function passouDoLimite(env, request) {
  const kv = env?.CURTIDAS;
  if (!kv || typeof kv.get !== 'function' || typeof kv.put !== 'function') return false;
  const ip = request.headers.get('cf-connecting-ip') || 'sem-ip';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
  const chave = `fale-conosco:${hash}:${new Date().toISOString().slice(0, 13)}`;
  const atual = Number((await kv.get(chave)) || 0);
  if (atual >= 5) return true;
  await kv.put(chave, String(atual + 1), { expirationTtl: 3600 });
  return false;
}

export async function onRequestPost({ request, env }) {
  // Só aceita envio vindo do próprio site.
  const origem = request.headers.get('origin');
  if (origem) {
    try {
      if (new URL(origem).host !== new URL(request.url).host) {
        return json({ ok: false, erro: 'origem' }, 403);
      }
    } catch {
      return json({ ok: false, erro: 'origem' }, 403);
    }
  }

  let corpo;
  try {
    const bruto = await request.text();
    if (bruto.length > 20000) return json({ ok: false, erro: 'grande' }, 413);
    corpo = JSON.parse(bruto);
  } catch {
    return json({ ok: false, erro: 'json' }, 400);
  }

  // Anti-spam: campo invisível preenchido = robô. Responde ok para
  // não ensinar o robô, mas não manda nada.
  if (texto(corpo.website, 200)) return json({ ok: true });
  // Preenchimento rápido demais (< 3s desde carregar a página) = robô.
  const abertoEm = Number(corpo.abertoEm || 0);
  if (abertoEm && Date.now() - abertoEm < 3000) return json({ ok: true });

  const nome = texto(corpo.nome, 100).replace(/[\r\n]+/g, ' ');
  const email = texto(corpo.email, 150);
  const assunto = ASSUNTOS[corpo.assunto] ? corpo.assunto : 'outros';
  const mensagem = texto(corpo.mensagem, 4000);
  const idioma = texto(corpo.idioma, 5) || 'pt';
  const pagina = texto(corpo.pagina, 200);

  if (!nome || !EMAIL_VALIDO.test(email) || mensagem.length < 3) {
    return json({ ok: false, erro: 'campos' }, 400);
  }
  // Spam clássico: enxurrada de links.
  if ((mensagem.match(/https?:\/\//gi) || []).length > 5) {
    return json({ ok: true });
  }

  if (await passouDoLimite(env, request)) {
    return json({ ok: false, erro: 'limite' }, 429);
  }

  const conta = env?.CF_ACCOUNT_ID;
  const token = env?.CF_EMAIL_API_TOKEN;
  const remetente = env?.CONTACT_FROM_EMAIL;
  const destino = env?.CONTACT_TO_EMAIL || 'contato@dicasrio.com.br';
  if (!conta || !token || !remetente) {
    return json({ ok: false, erro: 'nao-configurado' }, 503);
  }

  const textoEmail = [
    `Nome: ${nome}`,
    `E-mail: ${email}`,
    `Assunto: ${ASSUNTOS[assunto]}`,
    `Idioma da página: ${idioma}`,
    pagina ? `Página: https://dicasrio.com.br${pagina}` : null,
    '',
    mensagem,
    '',
    '— Enviado pelo Fale Conosco do dicasrio.com.br. Responder este e-mail escreve para a pessoa.',
  ]
    .filter((linha) => linha !== null)
    .join('\n');

  let resposta;
  try {
    resposta = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${conta}/email/sending/send`,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          from: { address: remetente, name: 'Dicas Rio — Fale Conosco' },
          to: destino,
          reply_to: email,
          subject: `[Fale Conosco] ${ASSUNTOS[assunto]} — ${nome}`,
          text: textoEmail,
        }),
      },
    );
  } catch {
    return json({ ok: false, erro: 'envio' }, 502);
  }

  const resultado = await resposta.json().catch(() => ({}));
  if (!resposta.ok || resultado.success === false) {
    const detalhe = Array.isArray(resultado.errors) && resultado.errors[0] ? resultado.errors[0] : null;
    return json({ ok: false, erro: 'envio', codigo: detalhe?.code || resposta.status, detalhe: detalhe?.message || null }, 502);
  }
  return json({ ok: true });
}

