const IDIOMAS = {
  en: 'Inglês americano (en-US)',
  es: 'Espanhol neutro latino-americano (es-419)',
  fr: 'Francês (fr-FR)',
  ja: 'Japonês (ja-JP)',
  zh: 'Chinês Simplificado / Mandarim (zh-CN)',
};

const REGIOES = new Set([
  'zona-sul',
  'centro',
  'barra-zona-oeste',
  'zona-norte',
  'arredores',
  'regiao-serrana',
  'regiao-dos-lagos',
  'baixada-fluminense',
  'costa-verde',
]);

const PARCEIROS = new Set([
  'getyourguide',
  'awin',
  'mercadolivre',
  'amazon',
  'outro',
]);

const SESSION_COOKIE = 'dicasrio_admin_session';
const SESSION_MAX_AGE = 60 * 60 * 8;
const MAX_REQUEST_SIZE = 6 * 1024 * 1024;

class HttpError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function jsonResponse(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers,
    },
  });
}

function gerarSlug(texto) {
  return texto
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[-\s]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function escaparYaml(texto) {
  return String(texto || '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .trim();
}

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary);
}

function toBase64Url(str) {
  return toBase64Utf8(str)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function fromBase64Url(value) {
  const base64 =
    value.replace(/-/g, '+').replace(/_/g, '/') +
    '='.repeat((4 - (value.length % 4)) % 4);

  const binary = atob(base64);

  return new TextDecoder().decode(
    Uint8Array.from(binary, (char) => char.charCodeAt(0))
  );
}

function parseCookies(header) {
  const cookies = Object.create(null);

  for (const item of String(header || '').split(';')) {
    const separator = item.indexOf('=');

    if (separator <= 0) continue;

    const key = item.slice(0, separator).trim();
    const value = item.slice(separator + 1).trim();

    try {
      cookies[key] = decodeURIComponent(value);
    } catch {
      cookies[key] = '';
    }
  }

  return cookies;
}

function sameText(a, b) {
  if (a.length !== b.length) return false;

  let difference = 0;

  for (let index = 0; index < a.length; index++) {
    difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }

  return difference === 0;
}

// Compara segredos por meio de hashes SHA-256 de tamanho fixo.
async function sameSecret(a, b) {
  const encoder = new TextEncoder();

  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(a)),
    crypto.subtle.digest('SHA-256', encoder.encode(b)),
  ]);

  const hexA = Array.from(new Uint8Array(hashA))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');

  const hexB = Array.from(new Uint8Array(hashB))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');

  return sameText(hexA, hexB);
}

async function signSession(payload, secret) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    {
      name: 'HMAC',
      hash: 'SHA-256',
    },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(payload)
  );

  let binary = '';

  for (const byte of new Uint8Array(signature)) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

async function criarSessao(secret, usuario = 'admin', papel = 'admin', nome = 'Leko Castro') {
  const payload = toBase64Url(
    JSON.stringify({
      exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE,
      usuario,
      papel,
      nome,
    })
  );

  return `${payload}.${await signSession(payload, secret)}`;
}

async function sessaoValida(request, secret) {
  try {
    const token = parseCookies(
      request.headers.get('Cookie')
    )[SESSION_COOKIE];

    if (!token || token.length > 1000) return false;

    const partes = token.split('.');

    if (partes.length !== 2) return false;

    const [payload, signature] = partes;

    if (!payload || !signature) return false;

    const assinaturaEsperada = await signSession(
      payload,
      secret
    );

    if (!sameText(assinaturaEsperada, signature)) {
      return false;
    }

    const dados = JSON.parse(fromBase64Url(payload));

    if (
      !Number.isSafeInteger(dados.exp) ||
      dados.exp <= Math.floor(Date.now() / 1000)
    ) {
      return false;
    }

    return {
      usuario: dados.usuario || 'admin',
      papel: dados.papel || 'admin',
      nome: dados.nome || 'Leko Castro',
    };
  } catch {
    return false;
  }
}

async function hashSenha(salt, senha) {
  const hash = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`${salt}:${senha}`)
  );
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function branchPadrao(request) {
  try {
    const host = new URL(request.url).hostname;
    return host === 'dicasrio.com.br' || host.endsWith('.dicasrio.com.br') ? 'main' : 'desenv';
  } catch {
    return 'main';
  }
}

function githubEnv(env, request) {
  return {
    owner: textoObrigatorio(env.GITHUB_OWNER || 'rjdicas', 'GITHUB_OWNER', 100),
    repo: textoObrigatorio(env.GITHUB_REPO || 'rj-dicas-site', 'GITHUB_REPO', 100),
    branch: textoObrigatorio(env.GITHUB_BRANCH || branchPadrao(request), 'GITHUB_BRANCH', 100),
    token: textoObrigatorio(env.GITHUB_TOKEN, 'GITHUB_TOKEN', 500),
  };
}

async function lerUsuarios(env, request) {
  const { owner, repo, branch, token } = githubEnv(env, request);
  let response;
  try {
    response = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/contents/src/data/usuarios.json?ref=${encodeURIComponent(branch)}`,
      {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'DicasRio-Admin' },
        signal: AbortSignal.timeout(8000),
      }
    );
  } catch (error) {
    const motivo = error && (error.name === 'TimeoutError' || error.name === 'AbortError')
      ? 'o GitHub demorou mais de 8 segundos para responder'
      : 'falha de rede ao falar com o GitHub';
    throw new HttpError(`Não foi possível ler os usuários (branch ${branch}): ${motivo}. Confira o GITHUB_TOKEN no Cloudflare.`, 502);
  }
  if (response.status === 404) {
    throw new HttpError(`Arquivo de usuários não encontrado em ${owner}/${repo} na branch ${branch}. Confira GITHUB_OWNER, GITHUB_REPO e GITHUB_BRANCH no Cloudflare.`, 502);
  }
  if (response.status === 401 || response.status === 403) {
    throw new HttpError(`GitHub recusou a leitura dos usuários (branch ${branch}, erro ${response.status}). O GITHUB_TOKEN do Cloudflare pode estar vencido ou sem permissão.`, 502);
  }
  if (!response.ok) throw new HttpError(`Não foi possível ler os usuários (branch ${branch}, erro ${response.status} do GitHub).`, 502);
  const dados = await response.json();
  const texto = new TextDecoder().decode(
    Uint8Array.from(atob(dados.content.replace(/\n/g, '')), (c) => c.charCodeAt(0))
  );
  const lista = JSON.parse(texto);
  return Array.isArray(lista.usuarios) ? lista.usuarios : [];
}

async function salvarUsuarios(env, usuarios, mensagem, request) {
  const { owner, repo, branch, token } = githubEnv(env, request);
  await criarCommitAtomico({
    owner, repo, branch, token,
    files: [{ path: 'src/data/usuarios.json', contentBase64: toBase64Utf8(JSON.stringify({ usuarios }, null, 2) + '\n') }],
    message: mensagem,
  });
}

function cookieDeSessao(token, request) {
  const secure =
    new URL(request.url).protocol === 'https:'
      ? '; Secure'
      : '';

  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/api/publicar; HttpOnly; SameSite=Strict; Max-Age=${SESSION_MAX_AGE}${secure}`;
}

function limparCookie(request) {
  const secure =
    new URL(request.url).protocol === 'https:'
      ? '; Secure'
      : '';

  return `${SESSION_COOKIE}=; Path=/api/publicar; HttpOnly; SameSite=Strict; Max-Age=0${secure}`;
}

function origemPermitida(request) {
  const origin = request.headers.get('Origin');

  return Boolean(
    origin && origin === new URL(request.url).origin
  );
}

async function lerCorpoJson(request) {
  const contentLength = Number(
    request.headers.get('Content-Length') || 0
  );

  if (
    Number.isFinite(contentLength) &&
    contentLength > MAX_REQUEST_SIZE
  ) {
    throw new HttpError(
      'A solicitação excede o limite permitido de 6 MB.',
      413
    );
  }

  const texto = await request.text();

  const tamanho = new TextEncoder().encode(texto).length;

  if (tamanho > MAX_REQUEST_SIZE) {
    throw new HttpError(
      'A solicitação excede o limite permitido de 6 MB.',
      413
    );
  }

  try {
    return JSON.parse(texto);
  } catch {
    throw new HttpError('JSON inválido.', 400);
  }
}

function textoObrigatorio(value, nome, maximo = 4000) {
  if (typeof value !== 'string') {
    throw new HttpError(`${nome} é obrigatório.`);
  }

  const texto = value.trim();

  if (!texto) {
    throw new HttpError(`${nome} é obrigatório.`);
  }

  if (texto.length > maximo) {
    throw new HttpError(
      `${nome} excede o limite de ${maximo} caracteres.`
    );
  }

  return texto;
}

function textoOpcional(value, nome, maximo = 4000) {
  if (
    value === undefined ||
    value === null ||
    value === ''
  ) {
    return '';
  }

  return textoObrigatorio(value, nome, maximo);
}

function urlSegura(value, nome, obrigatoria = true) {
  if (
    !obrigatoria &&
    (value === undefined || value === null || value === '')
  ) {
    return '';
  }

  const texto = textoObrigatorio(value, nome, 2048);

  let url;

  try {
    url = new URL(texto);
  } catch {
    throw new HttpError(`${nome} deve ser uma URL válida.`);
  }

  if (url.protocol === 'http:') {
    // Aceita e converte para HTTPS (sites de agenda ainda usam http).
    url.protocol = 'https:';
  } else if (url.protocol !== 'https:') {
    throw new HttpError(`${nome} deve usar HTTPS.`);
  }

  return url.toString();
}

function booleano(value, nome) {
  if (typeof value !== 'boolean') {
    throw new HttpError(
      `${nome} deve ser verdadeiro ou falso.`
    );
  }

  return value;
}

function converterAncorasSegurasParaMarkdown(texto) {
  // Pacotes antigos traziam link de afiliado inline como HTML:
  // <a href="..." data-afiliado data-parceiro="..." ...>texto</a>
  // Isso é convertido para Markdown puro com metadado no título:
  // [texto](url "dicasrio-afiliado|parceiro|inline|item")
  // O site (rehypeLinksAfiliados no astro.config) restaura
  // rel="sponsored", target e data-* na renderização. Só âncora
  // estrita entra: href https ou interno, atributos da lista abaixo,
  // sem evento, sem estilo, sem aninhamento. Qualquer outra HTML
  // continua proibida na validação seguinte.
  const atributosPermitidos = new Set([
    'href',
    'target',
    'rel',
    'data-afiliado',
    'data-parceiro',
    'data-posicao',
    'data-item',
  ]);

  return texto.replace(
    /<a\s+([^<>]+)>([^<>]+)<\/a>/gi,
    (original, atributosTexto, rotulo) => {
      const atributos = {};
      const resto = atributosTexto.replace(
        /([a-zA-Z-]+)(?:\s*=\s*"([^"]*)")?/g,
        (_trecho, nome, valor) => {
          atributos[nome.toLowerCase()] = valor ?? '';
          return '';
        }
      );

      if (
        resto.trim() ||
        Object.keys(atributos).some(
          (nome) => !atributosPermitidos.has(nome)
        ) ||
        !atributos.href ||
        /[\s()[\]{}<>"]/.test(atributos.href) ||
        /[[\]{}<>]/.test(rotulo)
      ) {
        return original;
      }

      const href = atributos.href;
      const interno = href.startsWith('/') && !href.startsWith('//');
      let externoSeguro = false;
      try {
        externoSeguro = new URL(href).protocol === 'https:';
      } catch {}

      if (!interno && !externoSeguro) return original;

      const textoLink = rotulo.trim();
      if (!textoLink) return original;

      if ('data-afiliado' in atributos) {
        const parceiro = atributos['data-parceiro'] || '';
        const posicao = atributos['data-posicao'] || 'inline';
        const item = (atributos['data-item'] || '')
          .replace(/[|"{}\\]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 100);

        if (
          interno ||
          !PARCEIROS.has(parceiro) ||
          !/^[a-z-]+$/.test(posicao)
        ) {
          return original;
        }

        return `[${textoLink}](${href} "dicasrio-afiliado|${parceiro}|${posicao}|${item}")`;
      }

      // Âncora comum segura vira link Markdown simples.
      return `[${textoLink}](${href})`;
    }
  );
}

function validarMarkdownSeguro(markdown, idioma) {
  const textoOriginal = textoObrigatorio(
    markdown,
    `Artigo (${idioma})`,
    50000
  );

  const texto = converterAncorasSegurasParaMarkdown(textoOriginal);

  // MDX permite executar código e incorporar componentes.
  // O publicador aceita Markdown editorial, não código executável.

  const padroesProibidos = [
    /^\s*(?:import|export)\s/m,
    /<\/?[A-Za-z][^>]*>/,
    /\{[^{}\n]*\}/,
  ];

  if (padroesProibidos.some((padrao) => padrao.test(texto))) {
    throw new HttpError(
      `O artigo (${idioma}) contém sintaxe JSX, HTML ou expressão não permitida. Remova esses elementos e mantenha o conteúdo em Markdown.`
    );
  }

  return texto;
}

function validarDadosIdioma(dados, idioma) {
  if (
    !dados ||
    typeof dados !== 'object' ||
    Array.isArray(dados)
  ) {
    throw new HttpError(
      `Dados do idioma ${idioma} são inválidos.`
    );
  }

  const titulo = textoObrigatorio(
    dados.title,
    `Título (${idioma})`,
    100
  );

  return {
    title: titulo,

    description: textoObrigatorio(
      dados.description,
      `Descrição (${idioma})`,
      220
    ),

    coverAlt:
      textoOpcional(
        dados.coverAlt,
        `Alt da capa (${idioma})`,
        250
      ) || titulo,

    bairro: textoOpcional(
      dados.bairro,
      `Bairro (${idioma})`,
      200
    ),

    horario: textoObrigatorio(
      dados.horario,
      `Horário (${idioma})`,
      500
    ),

    ingresso: textoObrigatorio(
      dados.ingresso,
      `Ingresso (${idioma})`,
      500
    ),

    transporte: textoObrigatorio(
      dados.transporte,
      `Transporte (${idioma})`,
      1000
    ),

    markdown: validarMarkdownSeguro(
      dados.markdown,
      idioma
    ),
  };
}

// Aplica textos e descrições de afiliados já traduzidos (vindos de
// traducoesProntas ou da tradução de só os campos que mudaram).
// Itens sem tradução mantêm o texto original em português.
function aplicarAfiliadosTraduzidos(afiliados, fonte) {
  const textos = Array.isArray(fonte?.afiliados_textos)
    ? fonte.afiliados_textos
    : [];

  const descricoes = Array.isArray(fonte?.afiliados_descricoes)
    ? fonte.afiliados_descricoes
    : [];

  return afiliados.map((item, index) => ({
    ...item,

    texto:
      typeof textos[index] === 'string' && textos[index].trim()
        ? textos[index].slice(0, 240).trim()
        : item.texto,

    descricao:
      typeof descricoes[index] === 'string' && descricoes[index].trim()
        ? descricoes[index].slice(0, 200).trim()
        : item.descricao || '',
  }));
}

// Mercado Livre só nas páginas em português: idioma, entrega e CPF
// criam atrito para o visitante estrangeiro. Nos outros idiomas os
// cards do Mercado Livre nunca são gravados — o pacote pode trazer
// substitutos internacionais em traducoesProntas[codigo].afiliados.
function semMercadoLivre(afiliados) {
  return afiliados.filter((item) => {
    if (item.parceiro === 'mercadolivre') return false;
    try {
      const host = new URL(item.url).hostname;
      return !/(^|\.)meli\.la$/.test(host) && !/mercadolivre/.test(host);
    } catch {
      return true;
    }
  });
}


// Reserva de cards internacionais (links já usados no site, textos
// traduzidos): quando o pacote não traz substitutos para os cards do
// Mercado Livre removidos — inclusive aba antiga do /publicar que
// descartava os substitutos — o servidor completa o idioma até o
// total de cards do PT (máx. 6), sem duplicar link. Assim nenhum
// guia nasce com 3 cards fora do PT nem precisa de PR de correção.
const CARDS_INTERNACIONAIS_RESERVA = {
  "en": [
    {
      "parceiro": "getyourguide",
      "texto": "Christ the Redeemer cog train ticket",
      "url": "https://www.getyourguide.com/rio-de-janeiro-l9/christ-the-redeemer-cog-train-ticket-t161850/?partner_id=GNC9WBP&utm_medium=online_publisher",
      "imagem": "https://commons.wikimedia.org/wiki/Special:FilePath/Trem_do_Corcovado_na_Esta%C3%A7%C3%A3o_Paineiras_01.jpg?width=800",
      "descricao": "The classic way up Corcovado. Check times and what is included when booking."
    },
    {
      "parceiro": "getyourguide",
      "texto": "Guided Tijuca National Park tour (4.5h)",
      "url": "https://www.getyourguide.com/rio-de-janeiro-l9/rio-de-janeiro-tijuca-national-park-tour-t729395/?partner_id=GNC9WBP&utm_medium=online_publisher",
      "imagem": "https://commons.wikimedia.org/wiki/Special:FilePath/Cascatinha_Taunay_do_Rio_Cachoeira_01.jpg?width=800",
      "descricao": "Waterfalls and viewpoints in Tijuca National Park, with a guide."
    },
    {
      "parceiro": "awin",
      "texto": "Where to stay in Copacabana",
      "url": "https://www.awin1.com/cread.php?awinmid=105937&awinaffid=1949675&ued=https%3A%2F%2Fwww.trivago.com.br%2Fpt-BR%2Fopr%2Fhot%C3%A9is-perto-de-praia-de-copacabana%3Fsearch%3D500-137425%3Bdrs-3%3Bso-5",
      "imagem": "https://commons.wikimedia.org/wiki/Special:FilePath/LuciolaVilella_Copacabana_Forte_de_Copacabana_Rio_de_Janeiro_RJ_(26091819097).jpg?width=800",
      "descricao": "A practical South Zone base, no fixed dates: pick your days and compare prices."
    }
  ],
  "es": [
    {
      "parceiro": "getyourguide",
      "texto": "Entrada del tren del Corcovado al Cristo Redentor",
      "url": "https://www.getyourguide.com/rio-de-janeiro-l9/christ-the-redeemer-cog-train-ticket-t161850/?partner_id=GNC9WBP&utm_medium=online_publisher",
      "imagem": "https://commons.wikimedia.org/wiki/Special:FilePath/Trem_do_Corcovado_na_Esta%C3%A7%C3%A3o_Paineiras_01.jpg?width=800",
      "descricao": "La forma clásica de subir al Corcovado. Confirma horarios y qué incluye al reservar."
    },
    {
      "parceiro": "getyourguide",
      "texto": "Parque Nacional de Tijuca con guía (4 h 30)",
      "url": "https://www.getyourguide.com/rio-de-janeiro-l9/rio-de-janeiro-tijuca-national-park-tour-t729395/?partner_id=GNC9WBP&utm_medium=online_publisher",
      "imagem": "https://commons.wikimedia.org/wiki/Special:FilePath/Cascatinha_Taunay_do_Rio_Cachoeira_01.jpg?width=800",
      "descricao": "Cascadas y miradores en el Parque Nacional de Tijuca, con guía."
    },
    {
      "parceiro": "awin",
      "texto": "Dónde hospedarse en Copacabana",
      "url": "https://www.awin1.com/cread.php?awinmid=105937&awinaffid=1949675&ued=https%3A%2F%2Fwww.trivago.com.br%2Fpt-BR%2Fopr%2Fhot%C3%A9is-perto-de-praia-de-copacabana%3Fsearch%3D500-137425%3Bdrs-3%3Bso-5",
      "imagem": "https://commons.wikimedia.org/wiki/Special:FilePath/LuciolaVilella_Copacabana_Forte_de_Copacabana_Rio_de_Janeiro_RJ_(26091819097).jpg?width=800",
      "descricao": "Base práctica en la Zona Sur, sin fechas fijas: elige tus días y compara precios."
    }
  ],
  "fr": [
    {
      "parceiro": "getyourguide",
      "texto": "Billet du train du Corcovado pour le Christ Rédempteur",
      "url": "https://www.getyourguide.com/rio-de-janeiro-l9/christ-the-redeemer-cog-train-ticket-t161850/?partner_id=GNC9WBP&utm_medium=online_publisher",
      "imagem": "https://commons.wikimedia.org/wiki/Special:FilePath/Trem_do_Corcovado_na_Esta%C3%A7%C3%A3o_Paineiras_01.jpg?width=800",
      "descricao": "La montée classique du Corcovado. Vérifiez horaires et inclusions à la réservation."
    },
    {
      "parceiro": "getyourguide",
      "texto": "Parc national de Tijuca avec guide (4 h 30)",
      "url": "https://www.getyourguide.com/rio-de-janeiro-l9/rio-de-janeiro-tijuca-national-park-tour-t729395/?partner_id=GNC9WBP&utm_medium=online_publisher",
      "imagem": "https://commons.wikimedia.org/wiki/Special:FilePath/Cascatinha_Taunay_do_Rio_Cachoeira_01.jpg?width=800",
      "descricao": "Cascades et belvédères dans le parc national de Tijuca, avec guide."
    },
    {
      "parceiro": "awin",
      "texto": "Où dormir à Copacabana",
      "url": "https://www.awin1.com/cread.php?awinmid=105937&awinaffid=1949675&ued=https%3A%2F%2Fwww.trivago.com.br%2Fpt-BR%2Fopr%2Fhot%C3%A9is-perto-de-praia-de-copacabana%3Fsearch%3D500-137425%3Bdrs-3%3Bso-5",
      "imagem": "https://commons.wikimedia.org/wiki/Special:FilePath/LuciolaVilella_Copacabana_Forte_de_Copacabana_Rio_de_Janeiro_RJ_(26091819097).jpg?width=800",
      "descricao": "Une base pratique dans la Zone Sud, sans dates fixes : choisissez vos jours et comparez les prix."
    }
  ],
  "ja": [
    {
      "parceiro": "getyourguide",
      "texto": "コルコバード登山鉄道チケット（キリスト像）",
      "url": "https://www.getyourguide.com/rio-de-janeiro-l9/christ-the-redeemer-cog-train-ticket-t161850/?partner_id=GNC9WBP&utm_medium=online_publisher",
      "imagem": "https://commons.wikimedia.org/wiki/Special:FilePath/Trem_do_Corcovado_na_Esta%C3%A7%C3%A3o_Paineiras_01.jpg?width=800",
      "descricao": "コルコバードへ登る定番の方法。予約時に時間と含まれるものを確認してください。"
    },
    {
      "parceiro": "getyourguide",
      "texto": "ガイド付きチジュカ国立公園ツアー（4時間半）",
      "url": "https://www.getyourguide.com/rio-de-janeiro-l9/rio-de-janeiro-tijuca-national-park-tour-t729395/?partner_id=GNC9WBP&utm_medium=online_publisher",
      "imagem": "https://commons.wikimedia.org/wiki/Special:FilePath/Cascatinha_Taunay_do_Rio_Cachoeira_01.jpg?width=800",
      "descricao": "チジュカ国立公園の滝と展望台をガイドと巡ります。"
    },
    {
      "parceiro": "awin",
      "texto": "コパカバーナの宿泊先",
      "url": "https://www.awin1.com/cread.php?awinmid=105937&awinaffid=1949675&ued=https%3A%2F%2Fwww.trivago.com.br%2Fpt-BR%2Fopr%2Fhot%C3%A9is-perto-de-praia-de-copacabana%3Fsearch%3D500-137425%3Bdrs-3%3Bso-5",
      "imagem": "https://commons.wikimedia.org/wiki/Special:FilePath/LuciolaVilella_Copacabana_Forte_de_Copacabana_Rio_de_Janeiro_RJ_(26091819097).jpg?width=800",
      "descricao": "リオ南部の便利な拠点。日付固定なし：日程を選んで価格を比較できます。"
    }
  ],
  "zh": [
    {
      "parceiro": "getyourguide",
      "texto": "科尔科瓦多小火车票（基督像）",
      "url": "https://www.getyourguide.com/rio-de-janeiro-l9/christ-the-redeemer-cog-train-ticket-t161850/?partner_id=GNC9WBP&utm_medium=online_publisher",
      "imagem": "https://commons.wikimedia.org/wiki/Special:FilePath/Trem_do_Corcovado_na_Esta%C3%A7%C3%A3o_Paineiras_01.jpg?width=800",
      "descricao": "登科尔科瓦多山的经典方式。预订时确认时间和包含内容。"
    },
    {
      "parceiro": "getyourguide",
      "texto": "蒂茹卡国家公园导览游（4.5 小时）",
      "url": "https://www.getyourguide.com/rio-de-janeiro-l9/rio-de-janeiro-tijuca-national-park-tour-t729395/?partner_id=GNC9WBP&utm_medium=online_publisher",
      "imagem": "https://commons.wikimedia.org/wiki/Special:FilePath/Cascatinha_Taunay_do_Rio_Cachoeira_01.jpg?width=800",
      "descricao": "蒂茹卡国家公园的瀑布与观景台，由导游带领。"
    },
    {
      "parceiro": "awin",
      "texto": "科帕卡巴纳住宿推荐",
      "url": "https://www.awin1.com/cread.php?awinmid=105937&awinaffid=1949675&ued=https%3A%2F%2Fwww.trivago.com.br%2Fpt-BR%2Fopr%2Fhot%C3%A9is-perto-de-praia-de-copacabana%3Fsearch%3D500-137425%3Bdrs-3%3Bso-5",
      "imagem": "https://commons.wikimedia.org/wiki/Special:FilePath/LuciolaVilella_Copacabana_Forte_de_Copacabana_Rio_de_Janeiro_RJ_(26091819097).jpg?width=800",
      "descricao": "南区的实用据点，不固定日期：自选日期比价。"
    }
  ]
};

function completarCardsInternacionais(codigo, cards, totalPt) {
  const alvo = Math.min(6, Math.max(cards.length, totalPt || 0));
  if (cards.length >= alvo) return cards;
  const urls = new Set(cards.map((c) => c.url));
  const resultado = [...cards];
  for (const reserva of CARDS_INTERNACIONAIS_RESERVA[codigo] || []) {
    if (resultado.length >= alvo) break;
    if (urls.has(reserva.url)) continue;
    resultado.push({ ...reserva, imagemUploadBase64: '' });
    urls.add(reserva.url);
  }
  return resultado;
}

// Slug próprio por idioma: o pacote pode trazer slugsPorIdioma
// {en, es, fr, ja, zh} (ou traducoesProntas[codigo].slug). Sem isso,
// o servidor deriva do título traduzido — JA/ZH, sem letras latinas,
// usam o slug do inglês. O mapa src/data/slugs-por-idioma.json é
// gravado no mesmo commit, então hreflang, seletor, Combine e
// edição já nascem certos, sem PR de correção depois.
const SLUG_IDIOMA_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PALAVRAS_VAZIAS_SLUG = new Set([
  'a','an','the','and','or','of','to','in','on','at','for','with',
  'y','e','o','de','del','la','el','los','las','un','una','en','con','por','para','como',
  'et','ou','du','des','le','les','au','aux','dans','sur','pour','avec','comment',
]);

function validarSlugIdioma(valor, codigo) {
  if (valor === undefined || valor === null || valor === '') return '';
  if (typeof valor !== 'string' || valor.length > 120 || !SLUG_IDIOMA_RE.test(valor.trim())) {
    throw new HttpError(
      `Slug do idioma ${codigo.toUpperCase()} inválido: use só letras minúsculas, números e hífens.`
    );
  }
  return valor.trim();
}

function derivarSlugIdioma(titulo, slugPt) {
  const palavras = gerarSlug(titulo || '')
    .split('-')
    .filter((p) => p && !PALAVRAS_VAZIAS_SLUG.has(p));
  let slug = palavras.slice(0, 5).join('-');
  if (slug.length > 64) {
    slug = slug.slice(0, 64).replace(/-[^-]*$/, '');
  }
  return slug || slugPt;
}

function validarAfiliados(afiliados, slug) {
  if (
    !Array.isArray(afiliados) ||
    afiliados.length > 10
  ) {
    throw new HttpError(
      'Links de afiliados devem conter no máximo 10 itens.'
    );
  }

  return afiliados.map((afiliado, index) => {
    if (
      !afiliado ||
      typeof afiliado !== 'object' ||
      Array.isArray(afiliado)
    ) {
      throw new HttpError(
        `Afiliado ${index + 1} é inválido.`
      );
    }

    const parceiro = afiliado.parceiro || 'outro';

    if (!PARCEIROS.has(parceiro)) {
      throw new HttpError(
        `Parceiro do afiliado ${index + 1} é inválido.`
      );
    }

    // Foto do cartão: arquivo enviado (upload) tem prioridade sobre a
    // URL digitada. O upload é salvo em public/afiliados/ no mesmo
    // commit e o campo imagem vira o caminho local do arquivo.
    const imagemUploadBase64 = validarImagemBase64(
      afiliado.imagemBase64,
      `Foto do afiliado ${index + 1}`,
      1.5 * 1024 * 1024
    );

    let imagem = '';

    if (imagemUploadBase64) {
      imagem = `/afiliados/${slug}-${index + 1}.webp`;
    } else if (
      typeof afiliado.imagem === 'string' &&
      afiliado.imagem.trim().startsWith('/afiliados/')
    ) {
      // Foto já enviada antes (edição de guia): mantém o caminho local.
      const caminho = afiliado.imagem.trim();

      if (!/^\/afiliados\/[a-z0-9-]+\.webp$/.test(caminho)) {
        throw new HttpError(
          `Foto do afiliado ${index + 1} é inválida.`
        );
      }

      imagem = caminho;
    } else {
      imagem = urlSegura(
        afiliado.imagem,
        `Foto do afiliado ${index + 1}`,
        false
      );
    }

    return {
      parceiro,

      texto: textoObrigatorio(
        afiliado.texto,
        `Texto do afiliado ${index + 1}`,
        240
      ),

      url: urlSegura(
        afiliado.url,
        `URL do afiliado ${index + 1}`
      ),

      imagem,

      imagemUploadBase64,

      descricao:
        afiliado.descricao === undefined ||
        afiliado.descricao === null ||
        afiliado.descricao === ''
          ? ''
          : textoObrigatorio(
              afiliado.descricao,
              `Descrição do afiliado ${index + 1}`,
              200
            ),
    };
  });
}

// Região opcional e múltipla: aceita lista (formato novo), texto único
// (formato antigo/pacotes JSON antigos) ou nada. Devolve lista limpa,
// sem repetidos, só com valores conhecidos.
function validarRegioes(regiao) {
  if (regiao === undefined || regiao === null || regiao === '') {
    return [];
  }

  const lista = Array.isArray(regiao) ? regiao : [regiao];
  const limpas = [];

  for (const item of lista) {
    if (typeof item !== 'string' || !REGIOES.has(item.trim())) {
      throw new HttpError('Região inválida.');
    }

    const valor = item.trim();

    if (!limpas.includes(valor)) {
      limpas.push(valor);
    }
  }

  return limpas;
}

const ACESSIBILIDADE_VALIDA = [
  'cadeirantes',
  'banheiro',
  'piso-tatil',
  'libras',
  'meia-pcd',
];

const ESTILOS_VALIDOS = ['praia', 'noite', 'cultura', 'natureza'];

function validarEstilos(estilos) {
  if (estilos === undefined || estilos === null) {
    return [];
  }

  if (!Array.isArray(estilos)) {
    throw new HttpError('Estilos inválidos.');
  }

  return ESTILOS_VALIDOS.filter((item) => estilos.includes(item));
}

function validarAcessibilidade(acessibilidade) {
  if (acessibilidade === undefined || acessibilidade === null) {
    return [];
  }

  if (!Array.isArray(acessibilidade)) {
    throw new HttpError('Acessibilidade inválida.');
  }

  return ACESSIBILIDADE_VALIDA.filter((item) =>
    acessibilidade.includes(item)
  );
}

function validarRelacionadas(relacionadas) {
  if (
    !Array.isArray(relacionadas) ||
    relacionadas.length > 3
  ) {
    throw new HttpError(
      'Combine com esse passeio deve ter no máximo 3 guias.'
    );
  }

  const vistos = new Set();

  return relacionadas.map((slug, index) => {
    if (
      typeof slug !== 'string' ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug.trim())
    ) {
      throw new HttpError(
        `Guia relacionado ${index + 1} é inválido.`
      );
    }

    const limpo = slug.trim();

    if (vistos.has(limpo)) {
      throw new HttpError('Guia relacionado repetido.');
    }

    vistos.add(limpo);

    return limpo;
  });
}

// Evento com data marcada (opcional): início e fim andam juntos.
// Aceita o formato do campo de data/hora do formulário
// ("2026-12-31T18:00", horário do Rio) e o formato completo com fuso
// ("2026-12-31T18:00:00-03:00", vindo de Pacote JSON). Devolve os dois
// normalizados com fuso -03:00, ou os dois vazios (sem evento).
function validarEvento(inicio, fim) {
  const normalizar = (valor, nome) => {
    if (valor === undefined || valor === null || valor === '') return '';
    if (typeof valor !== 'string') {
      throw new HttpError(`${nome} do evento é inválido.`);
    }
    const texto = valor.trim();
    // Campo de data/hora do formulário: sem segundos e sem fuso.
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(texto)) {
      const completo = `${texto}:00-03:00`;
      if (Number.isNaN(Date.parse(completo))) {
        throw new HttpError(`${nome} do evento é inválido.`);
      }
      return completo;
    }
    // Formato completo com fuso (ex.: 2026-12-31T18:00:00-03:00 ou Z).
    if (
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(
        texto
      ) &&
      !Number.isNaN(Date.parse(texto))
    ) {
      return texto;
    }
    throw new HttpError(
      `${nome} do evento deve ser uma data e hora válidas.`
    );
  };

  const eventoInicio = normalizar(inicio, 'Início');
  const eventoFim = normalizar(fim, 'Fim');

  if (Boolean(eventoInicio) !== Boolean(eventoFim)) {
    throw new HttpError(
      'Evento precisa de início e fim. Preencha os dois ou deixe os dois vazios.'
    );
  }

  if (
    eventoInicio &&
    Date.parse(eventoFim) <= Date.parse(eventoInicio)
  ) {
    throw new HttpError('O fim do evento precisa ser depois do início.');
  }

  return { eventoInicio, eventoFim };
}

function validarImagemBase64(value, nome = 'A capa', tamanhoMaximo = 4 * 1024 * 1024) {
  if (
    value === undefined ||
    value === null ||
    value === ''
  ) {
    return '';
  }

  if (typeof value !== 'string') {
    throw new HttpError(
      `${nome} deve ser uma imagem WebP em Base64.`
    );
  }

  const base64 = value.replace(/\s/g, '');

  if (
    base64.length === 0 ||
    base64.length % 4 !== 0 ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
      base64
    )
  ) {
    throw new HttpError(
      `${nome} possui codificação Base64 inválida.`
    );
  }

  let bytes;

  try {
    bytes = atob(base64);
  } catch {
    throw new HttpError(
      'Não foi possível decodificar a imagem enviada.'
    );
  }

  if (bytes.length > tamanhoMaximo) {
    throw new HttpError(
      `${nome} excede o limite de ${Math.round(tamanhoMaximo / (1024 * 1024) * 10) / 10} MB.`
    );
  }

  if (bytes.length < 12) {
    throw new HttpError(
      `${nome}: o arquivo enviado não é uma imagem WebP válida.`
    );
  }

  const assinaturaRIFF = bytes.slice(0, 4) === 'RIFF';
  const assinaturaWEBP = bytes.slice(8, 12) === 'WEBP';

  if (!assinaturaRIFF || !assinaturaWEBP) {
    throw new HttpError(
      'Formato inválido. Envie uma imagem WebP legítima.'
    );
  }

  const tamanhoDeclarado =
    bytes.charCodeAt(4) |
    (bytes.charCodeAt(5) << 8) |
    (bytes.charCodeAt(6) << 16) |
    (bytes.charCodeAt(7) << 24);

  if (tamanhoDeclarado !== bytes.length - 8) {
    throw new HttpError(
      'A estrutura do arquivo WebP está inconsistente.'
    );
  }

  return base64;
}

// Valida imagem de identidade (logo PNG ou compartilhamento JPEG) em Base64.
function validarImagemIdentidade(value, nome, tipo) {
  if (typeof value !== 'string' || !value) {
    throw new HttpError(`${nome} deve ser uma imagem em Base64.`);
  }
  const base64 = value.replace(/\s/g, '');
  if (
    base64.length === 0 ||
    base64.length % 4 !== 0 ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(base64)
  ) {
    throw new HttpError(`${nome} possui codificação Base64 inválida.`);
  }
  let bytes;
  try {
    bytes = atob(base64);
  } catch {
    throw new HttpError('Não foi possível decodificar a imagem enviada.');
  }
  if (bytes.length > 3 * 1024 * 1024) {
    throw new HttpError(`${nome} excede o limite de 3 MB.`);
  }
  const byte = (i) => bytes.charCodeAt(i);
  if (tipo === 'png') {
    const ok = bytes.length > 8 &&
      byte(0) === 0x89 && byte(1) === 0x50 && byte(2) === 0x4e && byte(3) === 0x47 &&
      byte(4) === 0x0d && byte(5) === 0x0a && byte(6) === 0x1a && byte(7) === 0x0a;
    if (!ok) throw new HttpError(`${nome}: o arquivo enviado não é um PNG válido.`);
  } else {
    const ok = bytes.length > 4 &&
      byte(0) === 0xff && byte(1) === 0xd8 && byte(2) === 0xff &&
      byte(bytes.length - 2) === 0xff && byte(bytes.length - 1) === 0xd9;
    if (!ok) throw new HttpError(`${nome}: o arquivo enviado não é um JPEG válido.`);
  }
  return base64;
}

function montarMdx(
  dadosIdioma,
  comum,
  coverRelativo,
  afiliadosIdioma,
  pubDate,
  updatedDate,
  author,
  destaque,
  relacionadas
) {
  const linhas = [
    '---',
    `title: "${escaparYaml(dadosIdioma.title)}"`,
    `description: "${escaparYaml(dadosIdioma.description)}"`,
    `pubDate: ${pubDate}`,
  ];

  // Edição: mantém a data de publicação original e registra a atualização.
  if (updatedDate && updatedDate !== pubDate) {
    linhas.push(`updatedDate: ${updatedDate}`);
  }

  // Autor do guia (padrão: Leko Castro).
  if (author) {
    linhas.push(`author: "${escaparYaml(author)}"`);
  }

  // Destaque na home (carrossel). Só grava quando marcado;
  // sem a linha, o guia fica fora do carrossel.
  if (destaque) {
    linhas.push('destaque: true');
  }

  if (coverRelativo) {
    linhas.push(`cover: "${coverRelativo}"`);

    linhas.push(
      `coverAlt: "${escaparYaml(dadosIdioma.coverAlt)}"`
    );

    if (comum.coverCredit) {
      linhas.push(
        `coverCredit: "${escaparYaml(comum.coverCredit)}"`
      );
    }
  }

  // Região opcional e múltipla: grava como lista; sem região, omite.
  if (comum.regiao && comum.regiao.length) {
    linhas.push('regiao:');

    for (const regiao of comum.regiao) {
      linhas.push(`  - "${regiao}"`);
    }
  }

  // Bairro opcional: sem bairro, omite a linha.
  if (dadosIdioma.bairro) {
    linhas.push(`bairro: "${escaparYaml(dadosIdioma.bairro)}"`);
  }

  linhas.push(
    `gratuito: ${comum.gratuito}`,
    `pertoMetro: ${comum.pertoMetro}`,
    `diaDeChuva: ${comum.diaDeChuva}`,
    `comCriancas: ${comum.comCriancas}`,
    `porDoSol: ${comum.porDoSol}`,
    'servico:',
    `  endereco: "${escaparYaml(comum.endereco)}"`,
    `  horario: "${escaparYaml(dadosIdioma.horario)}"`,
    `  ingresso: "${escaparYaml(dadosIdioma.ingresso)}"`,
    `  transporte: "${escaparYaml(dadosIdioma.transporte)}"`
  );

  // mapsUrl é opcional: não incluir no YAML quando estiver vazio.
  if (comum.mapsUrl) {
    linhas.push(`  mapsUrl: "${comum.mapsUrl}"`);
  }

  if (comum.reelUrl) {
    linhas.push(`reelUrl: "${comum.reelUrl}"`);
  }

  // Evento com data marcada: campos comuns (iguais nos 6 idiomas).
  // Só grava quando preenchidos; sem evento, nenhuma linha aparece.
  if (comum.eventoInicio && comum.eventoFim) {
    linhas.push(`eventoInicio: "${comum.eventoInicio}"`);
    linhas.push(`eventoFim: "${comum.eventoFim}"`);
  }

  if (afiliadosIdioma.length) {
    linhas.push('afiliados:');

    for (const af of afiliadosIdioma) {
      linhas.push(`  - parceiro: "${af.parceiro}"`);
      linhas.push(`    texto: "${escaparYaml(af.texto)}"`);
      linhas.push(`    url: "${af.url}"`);

      if (af.imagem) {
        linhas.push(`    imagem: "${af.imagem}"`);
      }

      if (af.descricao) {
        linhas.push(`    descricao: "${escaparYaml(af.descricao)}"`);
      }
    }
  }

  // Categorias de estilo: só grava quando algo foi marcado.
  if (comum.estilos && comum.estilos.length) {
    linhas.push('estilos:');

    for (const item of comum.estilos) {
      linhas.push(`  - "${item}"`);
    }
  }

  // Acessibilidade do lugar: só grava quando algo foi marcado.
  if (comum.acessibilidade && comum.acessibilidade.length) {
    linhas.push('acessibilidade:');

    for (const item of comum.acessibilidade) {
      linhas.push(`  - "${item}"`);
    }
  }

  // Guias do "Combine com esse passeio", escolhidos no /publicar.
  // Sem nada aqui, a seção não aparece.
  if (relacionadas.length) {
    linhas.push('relacionadas:');

    for (const slug of relacionadas) {
      linhas.push(`  - "${slug}"`);
    }
  }

  linhas.push(
    '---',
    '',
    dadosIdioma.markdown.trim(),
    ''
  );

  return linhas.join('\n');
}

// Link de compartilhamento do Instagram (instagram.com/share/...) não
// funciona no embed do guia. Resolve o redirecionamento e devolve o
// link direto no formato /p/CODIGO/ ou /reel/CODIGO/.
// Atenção: com User-Agent completo de Chrome o Instagram responde 200
// com página de erro (sem Location); com UA simples responde 302 para
// o post. Por isso tenta UA simples primeiro e segue a cadeia de
// redirecionamentos manualmente (share -> /p/ ou /reel/).
async function normalizarReelUrl(url) {
  if (!url) return url;
  const direta = url.match(/instagram\.com\/(reel|reels|p)\/([A-Za-z0-9_-]+)/);
  if (direta) {
    return `https://www.instagram.com/${direta[1] === 'p' ? 'p' : 'reel'}/${direta[2]}/`;
  }
  if (!/instagram\.com\/share\//.test(url)) return url;
  const agentes = [
    'Mozilla/5.0',
    'facebookexternalhit/1.1',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
  ];
  for (const agente of agentes) {
    try {
      let atual = url;
      for (let salto = 0; salto < 5; salto++) {
        const resposta = await fetch(atual, {
          redirect: 'manual',
          headers: { 'User-Agent': agente },
        });
        const destino = resposta.headers.get('location') || '';
        const achou = destino.match(/\/(reel|reels|p)\/([A-Za-z0-9_-]+)/);
        if (achou) {
          return `https://www.instagram.com/${achou[1] === 'p' ? 'p' : 'reel'}/${achou[2]}/`;
        }
        if (!destino) {
          // Sem Location: procura o link direto no HTML (canonical/og:url).
          const html = await resposta.text();
          const noHtml = html.match(
            /instagram\.com\/(reel|reels|p)\/([A-Za-z0-9_-]+)/
          );
          if (noHtml) {
            return `https://www.instagram.com/${noHtml[1] === 'p' ? 'p' : 'reel'}/${noHtml[2]}/`;
          }
          break;
        }
        atual = new URL(destino, atual).toString();
        const final = atual.match(/instagram\.com\/(reel|reels|p)\/([A-Za-z0-9_-]+)/);
        if (final) {
          return `https://www.instagram.com/${final[1] === 'p' ? 'p' : 'reel'}/${final[2]}/`;
        }
      }
    } catch {
      // Tenta o próximo User-Agent.
    }
  }
  // Se não resolver, mantém o link original.
  return url;
}

async function githubRequest(
  owner,
  repo,
  path,
  token,
  options = {}
) {
  const response = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/${path}`,
    {
      ...options,

      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'User-Agent': 'DicasRio-Admin',
        ...(options.headers || {}),
      },
    }
  );

  if (!response.ok) {
    const detalhe = (
      await response.text()
    ).slice(0, 300);

    throw new HttpError(
      `GitHub respondeu ${response.status}: ${detalhe}`,
      400
    );
  }

  return response;
}

async function githubGetSha(
  owner,
  repo,
  branch,
  path,
  token
) {
  const response = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/contents/${path}?ref=${encodeURIComponent(branch)}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'DicasRio-Admin',
      },
    }
  );

  if (response.status === 404) return null;

  if (!response.ok) {
    throw new HttpError(
      `Não foi possível consultar o arquivo no GitHub (${response.status}).`,
      400
    );
  }

  return (await response.json()).sha;
}

async function verificarSlugDisponivel(
  owner,
  repo,
  branch,
  slug,
  token,
  imagemNova,
  slugsPorIdioma = {}
) {
  // Uma única leitura da árvore do repositório em vez de um GET por
  // idioma + capa: cada fetch conta como subrequest do Worker e o
  // limite do plano gratuito (50 por invocação) estourava na
  // publicação de guia com Combine recíproco.
  const arvore = await (
    await githubRequest(
      owner,
      repo,
      `git/trees/${encodeURIComponent(branch)}?recursive=1`,
      token
    )
  ).json();

  if (arvore.truncated) {
    throw new HttpError(
      'Não foi possível conferir os slugs existentes (árvore do repositório truncada).',
      400
    );
  }

  const caminhos = new Set(
    (arvore.tree || []).map((item) => item.path)
  );
  const codigos = ['pt', ...Object.keys(IDIOMAS)];

  for (const codigo of codigos) {
    const slugLang = slugsPorIdioma[codigo] || slug;
    const caminho = `src/content/dicas/${codigo}/${slugLang}.mdx`;

    if (caminhos.has(caminho)) {
      throw new HttpError(
        `Já existe uma matéria com o slug "${slugLang}" no idioma ${codigo.toUpperCase()}. Escolha outro slug.`,
        409
      );
    }
  }

  const capaExistente = caminhos.has(
    `src/assets/dicas/${slug}.webp`
  );

  if (imagemNova && capaExistente) {
    throw new HttpError(
      `Já existe uma imagem com o nome "${slug}.webp". Escolha outro slug para evitar sobrescrever um arquivo existente.`,
      409
    );
  }

  return capaExistente;
}

// Lê um arquivo de texto do repositório (null se não existir).
async function githubGetArquivoTexto(owner, repo, branch, path, token) {
  const response = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/contents/${path}?ref=${encodeURIComponent(branch)}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'DicasRio-Admin',
      },
    }
  );

  if (response.status === 404) return null;

  if (!response.ok) {
    throw new HttpError(
      `Não foi possível ler ${path} no GitHub (${response.status}).`,
      400
    );
  }

  const dados = await response.json();
  return fromBase64Url(String(dados.content || '').replace(/\s/g, ''));
}

// Lê vários arquivos de texto numa única subrequest (GraphQL com um
// alias por arquivo). O Combine recíproco lia até 3 guias x 6
// idiomas = 18 GETs separados; somados ao resto da publicação,
// passavam do limite de 50 subrequests do Worker. Devolve um array
// na mesma ordem de `paths`, com null para arquivo inexistente.
async function githubGetArquivosTexto(owner, repo, branch, paths, token) {
  if (!paths.length) return [];

  const campos = paths
    .map(
      (path, indice) =>
        `f${indice}: object(expression: ${JSON.stringify(
          `${branch}:${path}`
        )}) { ... on Blob { text } }`
    )
    .join('\n');

  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': 'DicasRio-Admin',
    },
    body: JSON.stringify({
      query: `query($owner: String!, $name: String!) {
        repository(owner: $owner, name: $name) {
          ${campos}
        }
      }`,
      variables: { owner, name: repo },
    }),
  });

  if (!response.ok) {
    throw new HttpError(
      `Não foi possível ler os guias do Combine no GitHub (${response.status}).`,
      400
    );
  }

  const dados = await response.json();
  if (dados.errors?.length || !dados.data?.repository) {
    throw new HttpError(
      'Não foi possível ler os guias do Combine no GitHub.',
      400
    );
  }

  return paths.map((_, indice) => {
    const texto = dados.data.repository[`f${indice}`]?.text;
    return typeof texto === 'string' ? texto : null;
  });
}

// Combine recíproco: acrescenta slugAtual à lista "relacionadas:" do
// cabeçalho de um guia alvo, sem tocar em mais nada do arquivo (a data
// de "Atualizado em" do guia alvo não muda). Devolve o status:
// 'adicionado', 'ja-tinha', 'cheio' (já tem 3 e o atual não está entre
// eles: não força nem apaga nada) ou 'sem-frontmatter'.
function adicionarRelacionadaReciproca(texto, slugAtual) {
  const eol = texto.includes('\r\n') ? '\r\n' : '\n';
  const linhas = texto.split(/\r?\n/);

  if (!linhas.length || linhas[0].trim() !== '---') {
    return { status: 'sem-frontmatter', texto };
  }

  let fim = -1;
  for (let i = 1; i < linhas.length; i++) {
    if (linhas[i].trim() === '---') {
      fim = i;
      break;
    }
  }
  if (fim < 0) return { status: 'sem-frontmatter', texto };

  let inicio = -1;
  let ultimoItem = -1;
  const itens = [];

  for (let i = 1; i < fim; i++) {
    const emLinha = linhas[i].match(/^relacionadas:\s*\[(.*)\]\s*$/);
    if (emLinha) {
      inicio = i;
      ultimoItem = i;
      for (const parte of emLinha[1].split(',')) {
        const slug = parte.trim().replace(/^"|"$/g, '');
        if (slug) itens.push(slug);
      }
      break;
    }
    if (/^relacionadas:\s*$/.test(linhas[i])) {
      inicio = i;
      ultimoItem = i;
      for (let j = i + 1; j < fim; j++) {
        const item = linhas[j].match(/^\s+-\s*"?([a-z0-9-]+)"?\s*$/);
        if (!item) break;
        itens.push(item[1]);
        ultimoItem = j;
      }
      break;
    }
  }

  if (itens.includes(slugAtual)) return { status: 'ja-tinha', texto };
  if (itens.length >= 3) return { status: 'cheio', texto };

  if (inicio >= 0 && ultimoItem > inicio) {
    // Lista em bloco já existente: entra como último item.
    linhas.splice(ultimoItem + 1, 0, `  - "${slugAtual}"`);
  } else if (inicio >= 0) {
    // "relacionadas:" vazio ou em linha única: regrava como bloco.
    linhas.splice(
      inicio,
      1,
      'relacionadas:',
      ...itens.map((slug) => `  - "${slug}"`),
      `  - "${slugAtual}"`
    );
  } else {
    // Sem a lista ainda: cria no fim do cabeçalho.
    linhas.splice(fim, 0, 'relacionadas:', `  - "${slugAtual}"`);
  }

  return { status: 'adicionado', texto: linhas.join(eol) };
}

// Para cada guia marcado no "Combine", prepara a entrada recíproca nos
// 6 idiomas (relacionadas guardam o slug canônico PT; o arquivo
// de cada idioma é resolvido pelo mapa de slugs). Se o guia
// alvo já estiver cheio (3) ou não existir em algum idioma, pula o guia
// inteiro (para os idiomas não divergirem) e devolve um aviso para
// mostrar no retorno do salvamento. Desmarcar não remove o recíproco.
async function prepararCombineReciproco({
  owner,
  repo,
  branch,
  token,
  slugAtual,
  relacionadas,
  mapaSlugs: mapaInformado,
}) {
  const files = [];
  const adicionados = [];
  const avisos = [];
  const codigos = ['pt', ...Object.keys(IDIOMAS)];

  // Guias com slug próprio por idioma (Jardim Botânico, Parque
  // Lage): o arquivo de cada idioma tem nome diferente do slug
  // canônico (PT) guardado nas relacionadas. O mapa resolve.
  // Quem chama já leu o mapa de slugs nesta mesma invocação:
  // reaproveita em vez de gastar outra subrequest relendo.
  let mapaSlugs = mapaInformado || {};
  if (!mapaInformado) {
    try {
      const mapaTexto = await githubGetArquivoTexto(
        owner,
        repo,
        branch,
        'src/data/slugs-por-idioma.json',
        token
      );
      if (mapaTexto) mapaSlugs = JSON.parse(mapaTexto);
    } catch {
      mapaSlugs = {};
    }
  }
  const slugDoIdioma = (canonico, codigo) =>
    (mapaSlugs[canonico] && mapaSlugs[canonico][codigo]) || canonico;

  // Todos os arquivos alvo (até 3 guias x 6 idiomas) numa leitura
  // só; antes eram até 18 GETs e a publicação estourava o limite
  // de subrequests do Worker.
  const alvos = [...new Set(relacionadas)].filter(
    (alvo) => alvo && alvo !== slugAtual
  );
  const caminhosAlvos = alvos.flatMap((alvo) =>
    codigos.map(
      (codigo) =>
        `src/content/dicas/${codigo}/${slugDoIdioma(alvo, codigo)}.mdx`
    )
  );
  const textosLidos = await githubGetArquivosTexto(
    owner,
    repo,
    branch,
    caminhosAlvos,
    token
  );

  for (const [indiceAlvo, alvo] of alvos.entries()) {
    const textos = {};
    let faltou = false;

    for (const [indiceCodigo, codigo] of codigos.entries()) {
      const texto =
        textosLidos[indiceAlvo * codigos.length + indiceCodigo];
      if (texto === null) {
        faltou = true;
        break;
      }
      textos[codigo] = texto;
    }

    if (faltou) {
      avisos.push(
        `Combine recíproco: o guia "${alvo}" não foi encontrado em todos os idiomas, então nada foi alterado nele.`
      );
      continue;
    }

    const resultados = codigos.map((codigo) => ({
      codigo,
      ...adicionarRelacionadaReciproca(textos[codigo], slugAtual),
    }));

    if (resultados.some((r) => r.status === 'cheio')) {
      avisos.push(
        `Combine recíproco: "${alvo}" já tem 3 guias no Combine e "${slugAtual}" não está entre eles, então nada foi alterado nele.`
      );
      continue;
    }

    if (resultados.some((r) => r.status === 'sem-frontmatter')) {
      avisos.push(
        `Combine recíproco: não deu para ler o cabeçalho de "${alvo}", então nada foi alterado nele.`
      );
      continue;
    }

    const mudados = resultados.filter((r) => r.status === 'adicionado');
    if (!mudados.length) continue;

    for (const r of mudados) {
      files.push({
        path: `src/content/dicas/${r.codigo}/${slugDoIdioma(alvo, r.codigo)}.mdx`,
        contentBase64: toBase64Utf8(r.texto),
      });
    }
    adicionados.push(alvo);
  }

  return { files, adicionados, avisos };
}

async function criarCommitAtomico({
  owner,
  repo,
  branch,
  token,
  files,
  message,
}) {
  const ref = await (
    await githubRequest(
      owner,
      repo,
      `git/ref/heads/${encodeURIComponent(branch)}`,
      token
    )
  ).json();

  const parentSha = ref.object.sha;

  const parentCommit = await (
    await githubRequest(
      owner,
      repo,
      `git/commits/${parentSha}`,
      token
    )
  ).json();

  const tree = [];

  // Arquivo de texto entra inline na árvore (campo `content` da
  // API de trees), sem criar blob: antes era um POST git/blobs por
  // arquivo — 6 idiomas + mapa + até 18 recíprocos do Combine —
  // e a soma passava do limite de 50 subrequests do Worker
  // ("Too many subrequests by single Worker invocation"). Blob
  // separado só para binário (capa e fotos de afiliados).
  const porCaminho = new Map(files.map((file) => [file.path, file]));

  for (const file of porCaminho.values()) {
    if (/\.(mdx|md|json|txt)$/i.test(file.path)) {
      tree.push({
        path: file.path,
        mode: '100644',
        type: 'blob',
        content: fromBase64Url(file.contentBase64),
      });
      continue;
    }

    const blob = await (
      await githubRequest(
        owner,
        repo,
        'git/blobs',
        token,
        {
          method: 'POST',
          body: JSON.stringify({
            content: file.contentBase64,
            encoding: 'base64',
          }),
        }
      )
    ).json();

    tree.push({
      path: file.path,
      mode: '100644',
      type: 'blob',
      sha: blob.sha,
    });
  }

  const newTree = await (
    await githubRequest(
      owner,
      repo,
      'git/trees',
      token,
      {
        method: 'POST',
        body: JSON.stringify({
          base_tree: parentCommit.tree.sha,
          tree,
        }),
      }
    )
  ).json();

  const commit = await (
    await githubRequest(
      owner,
      repo,
      'git/commits',
      token,
      {
        method: 'POST',
        body: JSON.stringify({
          message,
          tree: newTree.sha,
          parents: [parentSha],
        }),
      }
    )
  ).json();

  await githubRequest(
    owner,
    repo,
    `git/refs/heads/${encodeURIComponent(branch)}`,
    token,
    {
      method: 'PATCH',
      body: JSON.stringify({
        sha: commit.sha,
        force: false,
      }),
    }
  );
}

// Glossário fixo de tradução (pacote rápido 24/12/2026): nome que o
// visitante de cada idioma realmente busca primeiro, com o original
// em português entre parênteses só na primeira menção. Vale para o
// prompt do Gemini e para a checagem automática pós-tradução abaixo.
const GLOSSARIO_TRADUCAO = {
  en: [
    ['Pão de Açúcar', 'Sugarloaf Mountain'],
    ['Cristo Redentor', 'Christ the Redeemer'],
    ['Baía de Guanabara', 'Guanabara Bay'],
    ['Escadaria Selarón', 'Selarón Steps'],
    ['Zona Sul', 'South Zone'],
    ['bondinho (do Pão de Açúcar)', 'cable car'],
    ['trem do Corcovado', 'Corcovado train'],
    ['PcD', 'disabled visitors (written out, never the Brazilian abbreviation)'],
  ],
  es: [
    ['Pão de Açúcar', 'Pan de Azúcar'],
    ['Cristo Redentor', 'Cristo Redentor'],
    ['Baía de Guanabara', 'Bahía de Guanabara'],
    ['Escadaria Selarón', 'Escalera Selarón'],
    ['Zona Sul', 'Zona Sur'],
    ['bondinho (do Pão de Açúcar)', 'teleférico'],
    ['trem do Corcovado', 'tren del Corcovado'],
    ['PcD', 'personas con discapacidad'],
  ],
  fr: [
    ['Pão de Açúcar', 'Pain de Sucre'],
    ['Cristo Redentor', 'Christ Rédempteur'],
    ['Baía de Guanabara', 'baie de Guanabara'],
    ['Escadaria Selarón', 'Escaliers Selarón'],
    ['Zona Sul', 'Zone Sud'],
    ['bondinho (do Pão de Açúcar)', 'téléphérique'],
    ['trem do Corcovado', 'train du Corcovado'],
    ['PcD', 'personnes handicapées'],
  ],
  ja: [
    ['Pão de Açúcar', 'シュガーローフ（ポン・ヂ・アスーカル）'],
    ['Cristo Redentor', 'コルコバードのキリスト像'],
    ['Baía de Guanabara', 'グアナバラ湾'],
    ['Escadaria Selarón', 'セラロン階段'],
    ['Zona Sul', 'リオ南部'],
    ['bondinho (do Pão de Açúcar)', 'ロープウェイ（ケーブルカーは使わない）'],
    ['trem do Corcovado', 'コルコバード登山電車'],
    ['PcD', '障害のある方'],
  ],
  zh: [
    ['Pão de Açúcar', '糖面包山'],
    ['Cristo Redentor', '基督像'],
    ['Baía de Guanabara', '瓜纳巴拉湾'],
    ['Escadaria Selarón', '塞拉隆阶梯'],
    ['Zona Sul', '南区'],
    ['bondinho (do Pão de Açúcar)', '缆车'],
    ['trem do Corcovado', '科尔科瓦多小火车'],
    ['PcD', '残障人士'],
  ],
};

const REGRAS_TRADUCAO = {
  en: 'American English (meters, center, program). Dates written out (Dec 10, 2026) and times as 10am-5pm. Use "landmark/icon", never the calque "postcard" for a sight.',
  es: 'Español neutro latinoamericano: entrada/boleto (nunca "billete"), boletería/taquilla, fila, auto (nunca "coche"), snack (nunca "tentempié"). Fechas por extenso y horas como 10:00-17:00.',
  fr: 'Français de France, sentence case nos títulos e rótulos. Datas por extenso e horas como 10h-17h. "en-cas", não "collation"; "billet à part", não "billet propre".',
  ja: '日本語：地名はカタカナで、初出時に原語を括弧で。日付は2026年12月10日、時刻は10時〜17時。場所の見学は「見学/訪問」で「ツアー」は使わない。「リオ」を使い「Rio」と混ぜない。',
  zh: '简体中文：地名用中文名，首次出现时括号内加葡萄牙语原名。日期写全（2026年12月10日），时间如10:00-17:00。统一用“糖面包山”。',
};

function instrucoesTraducao(idiomaCodigo) {
  const glossario = (GLOSSARIO_TRADUCAO[idiomaCodigo] || [])
    .map(([pt, local]) => `- ${pt} -> ${local}`)
    .join('\n');
  return [
    'Regras obrigatórias:',
    '1. Glossário fixo (nome local primeiro; original em português entre parênteses só na primeira menção):',
    glossario,
    `2. Variante e formato: ${REGRAS_TRADUCAO[idiomaCodigo] || ''}`,
    '3. Manter a formatação Markdown e o negrito (**...**) exatamente como no original: não criar, apagar nem deslocar asteriscos.',
    '4. Nenhum vazamento de português: nada de "às", "s/nº", "produtos à venda", "PcD" ou trechos sem traduzir (nomes próprios de bairros, estações e atrações podem ficar).',
    '5. Títulos orientados pelo termo que o visitante busca nesse idioma, sem exagero de palavras-chave e sem prometer o que o guia não entrega.',
  ].join('\n');
}

// Correções determinísticas pós-tradução (vale para Gemini, DeepL e
// Cloudflare): troca vazamentos conhecidos pelo termo do glossário,
// preservando o original entre parênteses da primeira menção.
const CORRECOES_VAZAMENTO = {
  en: [['Pão de Açúcar','Sugarloaf Mountain'],['Cristo Redentor','Christ the Redeemer'],['Baía de Guanabara','Guanabara Bay'],['Escadaria Selarón','Selarón Steps'],['Zona Sul','South Zone'],['metres','meters'],['kilometres','kilometers']],
  es: [['Pão de Açúcar','Pan de Azúcar'],['Baía de Guanabara','Bahía de Guanabara'],['Escadaria Selarón','Escalera Selarón'],['Zona Sul','Zona Sur'],['tentempié','snack']],
  fr: [['Pão de Açúcar','Pain de Sucre'],['Cristo Redentor','Christ Rédempteur'],['Baía de Guanabara','baie de Guanabara'],['Escadaria Selarón','Escaliers Selarón'],['Zona Sul','Zone Sud'],['billet propre','billet à part']],
  ja: [['ケーブルカー','ロープウェイ'],['Pão de Açúcar','シュガーローフ'],['Cristo Redentor','キリスト像'],['Baía de Guanabara','グアナバラ湾'],['Escadaria Selarón','セラロン階段'],['ゾーナ・スール','リオ南部']],
  zh: [['Pão de Açúcar','糖面包山'],['Cristo Redentor','基督像'],['Baía de Guanabara','瓜纳巴拉湾'],['Escadaria Selarón','塞拉隆阶梯'],['塞勒隆','塞拉隆']],
};

// Termos que, se sobrarem fora de parênteses, reprovam a tradução e
// fazem o publicador tentar o próximo tradutor em vez de publicar
// com vazamento.
const TERMOS_PROIBIDOS = {
  en: ['Pão de Açúcar','Cristo Redentor','Baía de Guanabara','Escadaria Selarón','PcD','s/nº','produtos à venda'],
  es: ['Pão de Açúcar','Baía de Guanabara','Escadaria Selarón','PcD','PCD','s/nº','produtos à venda','billete','tentempié'],
  fr: ['Pão de Açúcar','Cristo Redentor','Baía de Guanabara','Escadaria Selarón','PcD','s/nº','produtos à venda','le Cristo'],
  ja: ['ケーブルカー','ゾーナ・スール','PcD','s/nº','produtos à venda'],
  zh: ['PcD','s/nº','produtos à venda'],
};

function corrigirEValidarTraducao(resultado, idiomaCodigo) {
  if (!resultado || typeof resultado !== 'object') return resultado;
  const correcoes = CORRECOES_VAZAMENTO[idiomaCodigo] || [];
  const corrigirTexto = (texto) => {
    if (typeof texto !== 'string') return texto;
    let saida = texto;
    const protegidos = [];
    correcoes.forEach(([pt], i) => {
      for (const pat of [`(${pt})`, `（${pt}）`]) {
        if (saida.includes(pat)) {
          const marcador = `\u0000${i}\u0000`;
          protegidos.push([marcador, pat]);
          saida = saida.split(pat).join(marcador);
        }
      }
    });
    for (const [pt, local] of correcoes) saida = saida.split(pt).join(local);
    if (idiomaCodigo === 'es') {
      saida = saida
        .replace(/\bPcD\b/g, 'personas con discapacidad')
        .replace(/\bPCD\b/g, 'personas con discapacidad')
        .replace(/\bbilletes\b/g, 'entradas')
        .replace(/\bbillete\b/g, 'entrada')
        .replace(/\bcoches\b/g, 'autos')
        .replace(/\bcoche\b/g, 'auto');
    }
    if (idiomaCodigo === 'fr') saida = saida.replace(/\ble Cristo\b/g, 'le Christ Rédempteur');
    for (const [marcador, pat] of protegidos) saida = saida.split(marcador).join(pat);
    return saida;
  };
  const aplicar = (valor) => {
    if (typeof valor === 'string') return corrigirTexto(valor);
    if (Array.isArray(valor)) return valor.map(aplicar);
    return valor;
  };
  const corrigido = {};
  for (const [chave, valor] of Object.entries(resultado)) corrigido[chave] = aplicar(valor);

  const proibidos = TERMOS_PROIBIDOS[idiomaCodigo] || [];
  const textoTodo = JSON.stringify(corrigido).replace(/\([^)]*\)/g, '').replace(/（[^）]*）/g, '');
  const vazamentos = proibidos.filter((termo) => textoTodo.includes(termo));
  if (/(^|[\s\"'(])às(?=[\s\d])/.test(textoTodo)) vazamentos.push('às');
  if (vazamentos.length) {
    throw new HttpError(
      `Tradução para ${idiomaCodigo.toUpperCase()} com vazamento de português (${vazamentos.join(', ')}) - tentando o próximo tradutor.`,
      400
    );
  }
  return corrigido;
}

// Modelos do Gemini, na ordem de tentativa (igual ao publicador em Python).
// Se o Google recusar um modelo (limite de uso, sobrecarga, indisponível),
// tenta o próximo em vez de falhar na hora.
const MODELOS_GEMINI = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash',
];

async function traduzirComGemini(
  payloadPt,
  idiomaNome,
  apiKey,
  idiomaCodigo
) {
  const prompt = `Traduza e adapte naturalmente para ${idiomaNome} os campos turísticos abaixo do guia Dicas Rio (Rio de Janeiro). Mantenha nomes próprios de bairros, estações de metrô e atrações reconhecíveis, mantendo a formatação Markdown intacta. Retorne APENAS um JSON válido com as mesmas chaves do objeto de entrada.

${instrucoesTraducao(idiomaCodigo)}

Objeto:
${JSON.stringify(payloadPt)}`;

  // Erros do Gemini voltam como 400, nunca 502: com status 502 o Cloudflare
  // troca a resposta pela página de erro dele e esconde o motivo de verdade.
  // Com 400, a mensagem chega até o painel e dá para saber o que houve.
  let ultimoErro = null;

  for (const modelo of MODELOS_GEMINI) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [{ text: prompt }],
              },
            ],
            generationConfig: {
              responseMimeType: 'application/json',
            },
          }),
        }
      );

      if (!response.ok) {
        ultimoErro = new HttpError(
          `Erro Gemini (${idiomaNome}, ${modelo}): ${(await response.text()).slice(0, 300)}`,
          400
        );
        continue;
      }

      const rawText = (
        await response.json()
      )?.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!rawText) {
        ultimoErro = new HttpError(
          `Gemini não retornou conteúdo para ${idiomaNome} (${modelo}).`,
          400
        );
        continue;
      }

      try {
        return JSON.parse(rawText);
      } catch {
        ultimoErro = new HttpError(
          `Gemini retornou um JSON inválido para ${idiomaNome} (${modelo}).`,
          400
        );
        continue;
      }
    } catch (error) {
      ultimoErro = error;
    }
  }

  throw (
    ultimoErro ||
    new HttpError(`Gemini falhou para ${idiomaNome}.`, 400)
  );
}

// Lista os textos de um guia para traduzir, na ordem, para remontar
// o objeto depois. Textos vazios (por exemplo, frase de afiliado que
// não mudou) não são enviados: voltam vazios do mesmo jeito.
function listarTextosParaTraduzir(payloadPt) {
  const chavesTexto = [
    'title',
    'description',
    'coverAlt',
    'bairro',
    'horario',
    'ingresso',
    'transporte',
    'markdown',
  ];

  const itens = [];

  for (const chave of chavesTexto) {
    if (
      typeof payloadPt[chave] === 'string' &&
      payloadPt[chave].trim()
    ) {
      itens.push({ tipo: 'campo', chave, texto: payloadPt[chave] });
    }
  }

  for (const chave of ['afiliados_textos', 'afiliados_descricoes']) {
    if (Array.isArray(payloadPt[chave])) {
      payloadPt[chave].forEach((texto, indice) => {
        if (typeof texto === 'string' && texto.trim()) {
          itens.push({ tipo: chave, indice, texto });
        }
      });
    }
  }

  return itens;
}

// Remonta o objeto traduzido a partir da lista de textos, na ordem.
// Preenche com '' os índices que não foram enviados.
function remontarTraducao(payloadPt, itens, textos) {
  const resultado = {};

  itens.forEach((item, i) => {
    const texto = textos[i] || '';

    if (item.tipo === 'campo') {
      resultado[item.chave] = texto;
    } else {
      if (!Array.isArray(resultado[item.tipo])) {
        resultado[item.tipo] = [];
      }

      resultado[item.tipo][item.indice] = texto;
    }
  });

  for (const chave of ['afiliados_textos', 'afiliados_descricoes']) {
    if (Array.isArray(payloadPt[chave])) {
      if (!Array.isArray(resultado[chave])) {
        resultado[chave] = [];
      }

      payloadPt[chave].forEach((_, indice) => {
        if (resultado[chave][indice] === undefined) {
          resultado[chave][indice] = '';
        }
      });
    }
  }

  return resultado;
}

// DeepL: segunda opção de tradução, usada só quando o Gemini falha.
// O Gemini continua sendo a primeira opção, porque a chave já está
// configurada e não tem cota mensal curta. O DeepL entra como reserva:
// se o Google recusar (limite de uso, sobrecarga), o Publicador tenta
// o DeepL antes de desistir.
// Chave: DEEPL_API_KEY no Cloudflare. Conta nova ganha o plano
// Developer: 1 milhão de caracteres no total, de uma vez só (não
// renova por mês). Por isso ele é reserva, não primeira opção.
// Chave grátis termina em ":fx" e usa api-free.deepl.com; chave paga
// usa api.deepl.com.
const IDIOMAS_DEEPL = {
  en: 'EN-US',
  es: 'ES-419',
  fr: 'FR',
  ja: 'JA',
  zh: 'ZH',
};

const CONTEXTO_DEEPL =
  'Guia turístico do Rio de Janeiro, Brasil, tom informal e acolhedor. Glossário: Pão de Açúcar=Sugarloaf Mountain/Pan de Azúcar/Pain de Sucre/シュガーローフ/糖面包山; Cristo Redentor=Christ the Redeemer/Christ Rédempteur/キリスト像/基督像; Baía de Guanabara=Guanabara Bay/Bahía de Guanabara/baie de Guanabara/グアナバラ湾/瓜纳巴拉湾; Escadaria Selarón=Selarón Steps/Escalera Selarón/Escaliers Selarón/セラロン階段/塞拉隆阶梯. Sem vazamento de português (às, s/nº, PcD).';

async function traduzirComDeepL(payloadPt, idiomaCodigo, apiKey) {
  if (!apiKey) return null;

  const alvo = IDIOMAS_DEEPL[idiomaCodigo];
  if (!alvo) return null;

  const itens = listarTextosParaTraduzir(payloadPt);
  if (itens.length === 0) return {};

  const endpoint = apiKey.endsWith(':fx')
    ? 'https://api-free.deepl.com/v2/translate'
    : 'https://api.deepl.com/v2/translate';

  const montarCorpo = (comContexto) => ({
    text: itens.map((item) => item.texto),
    source_lang: 'PT',
    target_lang: alvo,
    preserve_formatting: true,
    ...(comContexto ? { context: CONTEXTO_DEEPL } : {}),
  });

  const cabecalhos = {
    Authorization: `DeepL-Auth-Key ${apiKey}`,
    'Content-Type': 'application/json',
  };

  let response = await fetch(endpoint, {
    method: 'POST',
    headers: cabecalhos,
    body: JSON.stringify(montarCorpo(true)),
  });

  // Se o DeepL recusar o parâmetro de contexto, tenta de novo sem ele.
  if (!response.ok && response.status === 400) {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: cabecalhos,
      body: JSON.stringify(montarCorpo(false)),
    });
  }

  if (!response.ok) {
    const detalhe = (await response.text()).slice(0, 300);

    if (response.status === 456) {
      throw new HttpError(
        `Cota do DeepL esgotada (${idiomaCodigo.toUpperCase()}): ${detalhe}`,
        400
      );
    }

    throw new HttpError(
      `Erro DeepL (${idiomaCodigo.toUpperCase()}): ${detalhe}`,
      400
    );
  }

  const dados = await response.json();
  const traduzidos = dados?.translations;

  if (
    !Array.isArray(traduzidos) ||
    traduzidos.length !== itens.length
  ) {
    throw new HttpError(
      `DeepL retornou uma resposta incompleta para ${idiomaCodigo.toUpperCase()}.`,
      400
    );
  }

  return remontarTraducao(
    payloadPt,
    itens,
    traduzidos.map((t) => t?.text || '')
  );
}

// IA do Cloudflare: terceira opção de tradução, usada só quando o
// Gemini e o DeepL falham. Não precisa de conta nova nem de chave:
// basta ligar a Workers AI no painel do projeto Pages (Settings >
// Bindings > Add > Workers AI, com o nome AI) e publicar de novo.
// O modelo é o m2m100, da Meta: traduz bem textos curtos, mas em
// textos longos às vezes corta o resto. Por isso o texto do guia é
// traduzido por parágrafos, e se a tradução sair muito curta o
// Publicador desiste e mostra o erro, em vez de publicar cortado.
// É rede de segurança, não primeira opção.
const IDIOMAS_CLOUDFLARE = {
  en: 'en',
  es: 'es',
  fr: 'fr',
  ja: 'ja',
  zh: 'zh',
};

async function traduzirComCloudflare(payloadPt, idiomaCodigo, ai) {
  if (!ai) return null;

  const alvo = IDIOMAS_CLOUDFLARE[idiomaCodigo];
  if (!alvo) return null;

  const itens = listarTextosParaTraduzir(payloadPt);
  if (itens.length === 0) return {};

  const traduzirTextoCurto = async (texto) => {
    const resposta = await ai.run('@cf/meta/m2m100-1.2b', {
      text: texto,
      source_lang: 'pt',
      target_lang: alvo,
    });

    const traduzido =
      resposta?.translated_text ||
      (typeof resposta === 'string' ? resposta : '');

    if (!traduzido.trim()) {
      throw new HttpError(
        `IA do Cloudflare não retornou tradução para ${idiomaCodigo.toUpperCase()}.`,
        400
      );
    }

    // Se a tradução sair muito menor que o original, é sinal de que
    // o modelo cortou o texto: desiste em vez de publicar cortado.
    if (texto.length > 100 && traduzido.length < texto.length * 0.2) {
      throw new HttpError(
        `IA do Cloudflare cortou a tradução para ${idiomaCodigo.toUpperCase()}.`,
        400
      );
    }

    return traduzido;
  };

  const textos = await Promise.all(
    itens.map(async (item) => {
      // O texto do guia é longo: traduz por parágrafos, para o modelo
      // não cortar o resto.
      if (item.chave === 'markdown') {
        const paragrafos = item.texto.split('\n\n');
        const traduzidos = await Promise.all(
          paragrafos.map((p) =>
            p.trim() ? traduzirTextoCurto(p) : Promise.resolve(p)
          )
        );
        return traduzidos.join('\n\n');
      }

      return traduzirTextoCurto(item.texto);
    })
  );

  return remontarTraducao(payloadPt, itens, textos);
}

// Limite de tempo por tradutor: se um deles travar, a tentativa é
// abandonada e o próximo tradutor entra na hora. Sem isso, a
// publicação inteira estoura o tempo do servidor (erro 524).
async function comLimiteDeTempo(promessa, ms, rotulo) {
  let timer;
  const limite = new Promise((_, rejeitar) => {
    timer = setTimeout(
      () =>
        rejeitar(
          new HttpError(
            `${rotulo} demorou mais de ${Math.round(ms / 1000)}s - tentando o próximo tradutor.`,
            400
          )
        ),
      ms
    );
  });
  try {
    return await Promise.race([promessa, limite]);
  } finally {
    clearTimeout(timer);
  }
}

// Traduz um guia: tenta o Gemini primeiro, depois o DeepL e, por
// último, a IA do Cloudflare. Se todos falharem, mostra os motivos,
// para dar para saber o que houve.
async function traduzirTexto(
  payloadPt,
  idiomaNome,
  idiomaCodigo,
  apiKeyGemini,
  apiKeyDeepL,
  ai
) {
  let erroGemini = null;

  if (apiKeyGemini) {
    try {
      return corrigirEValidarTraducao(await comLimiteDeTempo(
        traduzirComGemini(payloadPt, idiomaNome, apiKeyGemini, idiomaCodigo),
        20000,
        `Gemini (${idiomaNome})`
      ), idiomaCodigo);
    } catch (error) {
      erroGemini = error;
    }
  }

  let erroDeepL = null;

  if (apiKeyDeepL) {
    try {
      const resultadoDeepL = await comLimiteDeTempo(
        traduzirComDeepL(payloadPt, idiomaCodigo, apiKeyDeepL),
        15000,
        `DeepL (${idiomaCodigo.toUpperCase()})`
      );

      if (resultadoDeepL) return corrigirEValidarTraducao(resultadoDeepL, idiomaCodigo);
    } catch (error) {
      erroDeepL = error;
    }
  }

  if (ai) {
    try {
      const resultadoCloudflare = await comLimiteDeTempo(
        traduzirComCloudflare(payloadPt, idiomaCodigo, ai),
        20000,
        `Cloudflare (${idiomaCodigo.toUpperCase()})`
      );

      if (resultadoCloudflare) return corrigirEValidarTraducao(resultadoCloudflare, idiomaCodigo);
    } catch (error) {
      const motivos = [
        erroGemini ? `Gemini: ${erroGemini.message}` : null,
        erroDeepL ? `DeepL: ${erroDeepL.message}` : null,
        `Cloudflare: ${error.message}`,
      ]
        .filter(Boolean)
        .join(' ');

      throw new HttpError(
        `Tradução falhou para ${idiomaNome}. ${motivos}`,
        400
      );
    }
  }

  throw (
    erroGemini ||
    erroDeepL ||
    new HttpError(
      'Nenhuma tradução configurada no Cloudflare (GEMINI_API_KEY, DEEPL_API_KEY ou ligação Workers AI).',
      400
    )
  );
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    if (!origemPermitida(request)) {
      return jsonResponse(
        { error: 'Origem não permitida.' },
        403
      );
    }

    const body = await lerCorpoJson(request);

    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body)
    ) {
      throw new HttpError(
        'Corpo da solicitação inválido.'
      );
    }

    if (!env.ADMIN_PASSWORD) {
      return jsonResponse(
        { error: 'ADMIN_PASSWORD não configurada.' },
        500
      );
    }

    if (!env.ADMIN_SESSION_SECRET) {
      return jsonResponse(
        { error: 'ADMIN_SESSION_SECRET não configurada.' },
        500
      );
    }

    if (body.action === 'login') {
      const loginUsuario = typeof body.username === 'string'
        ? body.username.trim().toLowerCase()
        : '';

      if (!loginUsuario || loginUsuario === 'admin') {
        if (
          typeof body.password !== 'string' ||
          !(await sameSecret(body.password, env.ADMIN_PASSWORD))
        ) {
          return jsonResponse(
            { error: 'Senha de administrador incorreta.' },
            401
          );
        }

        return jsonResponse(
          { ok: true, papel: 'admin', nome: 'Leko Castro' },
          200,
          {
            'Set-Cookie': cookieDeSessao(
              await criarSessao(env.ADMIN_SESSION_SECRET),
              request
            ),
          }
        );
      }

      const usuarios = await lerUsuarios(env, request);
      const usuario = usuarios.find((u) => u.login === loginUsuario);

      if (
        !usuario ||
        typeof body.password !== 'string' ||
        !sameText(await hashSenha(usuario.salt, body.password), usuario.hash)
      ) {
        return jsonResponse(
          { error: 'Login ou senha incorretos.' },
          401
        );
      }

      return jsonResponse(
        { ok: true, papel: 'editor', nome: usuario.nome },
        200,
        {
          'Set-Cookie': cookieDeSessao(
            await criarSessao(env.ADMIN_SESSION_SECRET, usuario.login, 'editor', usuario.nome),
            request
          ),
        }
      );
    }

    const autenticado = await sessaoValida(
      request,
      env.ADMIN_SESSION_SECRET
    );

    if (body.action === 'session') {
      return autenticado
        ? jsonResponse({ ok: true, papel: autenticado.papel, nome: autenticado.nome, usuario: autenticado.usuario })
        : jsonResponse(
            { error: 'Sessão expirada.' },
            401
          );
    }

    if (body.action === 'logout') {
      return jsonResponse(
        { ok: true },
        200,
        {
          'Set-Cookie': limparCookie(request),
        }
      );
    }

    if (!autenticado) {
      return jsonResponse(
        {
          error: 'Sessão expirada. Entre novamente.',
        },
        401
      );
    }

    if (typeof body.action === 'string' && body.action.startsWith('usuarios_')) {
      if (autenticado.papel !== 'admin') {
        return jsonResponse({ error: 'Só o administrador gerencia usuários.' }, 403);
      }

      const usuarios = await lerUsuarios(env, request);

      if (body.action === 'usuarios_listar') {
        return jsonResponse({
          ok: true,
          branch: githubEnv(env, request).branch,
          usuarios: usuarios.map((u) => ({ login: u.login, nome: u.nome })),
        });
      }

      if (body.action === 'usuarios_criar') {
        const login = textoObrigatorio(body.login, 'Login', 40).toLowerCase();
        const nome = textoObrigatorio(body.nome, 'Nome', 80);
        const senha = textoObrigatorio(body.senha, 'Senha', 100);
        if (!/^[a-z0-9._-]+$/.test(login) || login === 'admin') {
          throw new HttpError('Login inválido: use letras minúsculas, números, ponto, hífen ou underline.');
        }
        if (senha.length < 8) throw new HttpError('A senha precisa ter pelo menos 8 caracteres.');
        if (usuarios.some((u) => u.login === login)) throw new HttpError('Já existe um usuário com esse login.', 409);
        const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)))
          .map((b) => b.toString(16).padStart(2, '0')).join('');
        usuarios.push({ login, nome, salt, hash: await hashSenha(salt, senha) });
        await salvarUsuarios(env, usuarios, `Adiciona usuario editor ${login}`, request);
        return jsonResponse({ ok: true });
      }

      if (body.action === 'usuarios_remover') {
        const login = textoObrigatorio(body.login, 'Login', 40).toLowerCase();
        const restantes = usuarios.filter((u) => u.login !== login);
        if (restantes.length === usuarios.length) throw new HttpError('Usuário não encontrado.', 404);
        await salvarUsuarios(env, restantes, `Remove usuario editor ${login}`, request);
        return jsonResponse({ ok: true });
      }

      if (body.action === 'usuarios_senha') {
        const login = textoObrigatorio(body.login, 'Login', 40).toLowerCase();
        const senha = textoObrigatorio(body.senha, 'Senha', 100);
        if (senha.length < 8) throw new HttpError('A senha precisa ter pelo menos 8 caracteres.');
        const usuario = usuarios.find((u) => u.login === login);
        if (!usuario) throw new HttpError('Usuário não encontrado.', 404);
        usuario.salt = Array.from(crypto.getRandomValues(new Uint8Array(16)))
          .map((b) => b.toString(16).padStart(2, '0')).join('');
        usuario.hash = await hashSenha(usuario.salt, senha);
        await salvarUsuarios(env, usuarios, `Redefine senha do usuario ${login}`, request);
        return jsonResponse({ ok: true });
      }

      throw new HttpError('Ação inválida.');
    }

    if (body.action === 'identidade_salvar') {
      if (autenticado.papel !== 'admin') {
        return jsonResponse({ error: 'Só o administrador altera a identidade visual.' }, 403);
      }
      const files = [];
      if (body.logo) {
        files.push({
          path: 'public/logo.png',
          contentBase64: validarImagemIdentidade(body.logo, 'A logo', 'png'),
        });
      }
      if (body.og) {
        files.push({
          path: 'public/og-default.jpg',
          contentBase64: validarImagemIdentidade(body.og, 'A imagem de compartilhamento', 'jpeg'),
        });
      }
      if (!files.length) {
        throw new HttpError('Envie a logo, a imagem de compartilhamento ou as duas.');
      }
      const { owner, repo, branch, token } = githubEnv(env, request);
      await criarCommitAtomico({
        owner, repo, branch, token, files,
        message: 'Atualiza identidade visual do site (logo/compartilhamento)',
      });
      return jsonResponse({ ok: true, arquivos: files.map((f) => f.path) });
    }

    if (body.action === 'home_blocos_salvar') {
      if (autenticado.papel !== 'admin') {
        return jsonResponse({ error: 'Só o administrador altera os blocos da home.' }, 403);
      }
      const entrada = body.blocos;
      if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) {
        throw new HttpError('Envie os blocos da home.');
      }
      const limites = { emAlta: 4, classicos: 12, bateVolta: 8 };
      const camposPorSecao = {
        emAlta: ['linhas', 'titulos'],
        classicos: ['linhas'],
        bateVolta: ['nomes'],
      };
      const idiomasBlocos = ['pt', 'en', 'es', 'fr', 'ja', 'zh'];
      const blocos = {};
      for (const secao of Object.keys(limites)) {
        const lista = entrada[secao];
        if (!Array.isArray(lista) || lista.length > limites[secao]) {
          throw new HttpError(
            'Lista inválida em ' + secao + ' (máximo ' + limites[secao] + ' itens).'
          );
        }
        const vistos = new Set();
        blocos[secao] = lista.map((item) => {
          if (
            !item || typeof item !== 'object' ||
            typeof item.slug !== 'string' ||
            !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug)
          ) {
            throw new HttpError('Slug de guia inválido nos blocos da home.');
          }
          if (vistos.has(item.slug)) {
            throw new HttpError('Guia repetido no mesmo bloco da home: ' + item.slug);
          }
          vistos.add(item.slug);
          const saida = { slug: item.slug };
          if (secao === 'emAlta' && item.href) {
            const href = typeof item.href === 'string' ? item.href.trim() : '';
            if (!/^\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*\/?$/.test(href)) {
              throw new HttpError('Link inválido no Em alta agora: use um caminho do site, ex.: /natal-no-rio');
            }
            saida.href = href;
          }
          for (const campo of camposPorSecao[secao]) {
            const origem = item[campo];
            if (origem != null && (typeof origem !== 'object' || Array.isArray(origem))) {
              throw new HttpError('Texto inválido nos blocos da home.');
            }
            const textos = {};
            for (const idioma of idiomasBlocos) {
              const valor = origem ? origem[idioma] : null;
              if (valor == null) continue;
              if (typeof valor !== 'string') {
                throw new HttpError('Texto inválido nos blocos da home.');
              }
              const limpo = valor.trim();
              const maximo = campo === 'linhas' ? 160 : 120;
              if (limpo.length > maximo) {
                throw new HttpError('Texto longo demais nos blocos da home (máximo ' + maximo + ' caracteres).');
              }
              if (limpo) textos[idioma] = limpo;
            }
            if (campo !== 'titulos' && !textos.pt) {
              throw new HttpError('Preencha o texto em português de todos os itens dos blocos da home.');
            }
            if (Object.keys(textos).length) saida[campo] = textos;
          }
          return saida;
        });
      }
      const { owner, repo, branch, token } = githubEnv(env, request);
      await criarCommitAtomico({
        owner, repo, branch, token,
        files: [{
          path: 'src/data/home-blocos.json',
          contentBase64: toBase64Utf8(JSON.stringify(blocos, null, 2) + '\n'),
        }],
        message: 'Atualiza blocos da home pelo admin',
      });
      return jsonResponse({ ok: true, blocos });
    }

    if (body.action === 'gerar_ia') {
      if (!env.GEMINI_API_KEY) {
        return jsonResponse(
          {
            error: 'GEMINI_API_KEY não configurada no Cloudflare.',
          },
          400
        );
      }

      const roteiroBruto = textoObrigatorio(
        body.roteiroBruto,
        'Roteiro',
        12000
      );

      const bairroRoteiro = textoOpcional(
        body.bairroRoteiro,
        'Bairro',
        120
      );

      const prompt = `Você é redator editorial do guia turístico Dicas Rio (dicasrio.com.br). Use sempre a grafia "rolé" (com acento agudo) caso utilize essa gíria. Retorne APENAS um JSON válido com as chaves title, description, coverAlt, bairro, endereco, horario, ingresso, transporte e markdown.

Bairro informado: ${bairroRoteiro || 'Rio de Janeiro'}
Anotações:
${roteiroBruto}`;

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${env.GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [{ text: prompt }],
              },
            ],
            generationConfig: {
              responseMimeType: 'application/json',
            },
          }),
        }
      );

      if (!response.ok) {
        throw new HttpError(
          `Erro Gemini: ${(await response.text()).slice(0, 300)}`,
          400
        );
      }

      const rawText = (
        await response.json()
      )?.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!rawText) {
        throw new HttpError(
          'Gemini não retornou um rascunho.',
          400
        );
      }

      try {
        return jsonResponse(JSON.parse(rawText));
      } catch {
        throw new HttpError(
          'Gemini retornou um JSON inválido.',
          400
        );
      }
    }

    // Edição: traduz só os campos que mudaram, nos 5 idiomas.
    // O painel compara com o original e manda só o que mudou.
    if (body.action === 'traduzir_campos') {
      if (!env.GEMINI_API_KEY && !env.DEEPL_API_KEY && !env.AI) {
        return jsonResponse(
          {
            error: 'Nenhuma tradução configurada no Cloudflare (GEMINI_API_KEY, DEEPL_API_KEY ou ligação Workers AI).',
          },
          400
        );
      }

      const campos = body.campos;

      if (
        !campos ||
        typeof campos !== 'object' ||
        Array.isArray(campos)
      ) {
        throw new HttpError('Campos para traduzir são inválidos.');
      }

      const pedido = {};
      const chavesTexto = [
        'title',
        'description',
        'coverAlt',
        'bairro',
        'horario',
        'ingresso',
        'transporte',
        'markdown',
      ];

      for (const chave of chavesTexto) {
        if (
          typeof campos[chave] === 'string' &&
          campos[chave].trim()
        ) {
          pedido[chave] = campos[chave];
        }
      }

      for (const chave of [
        'afiliados_textos',
        'afiliados_descricoes',
      ]) {
        if (campos[chave] !== undefined) {
          if (
            !Array.isArray(campos[chave]) ||
            !campos[chave].every((v) => typeof v === 'string')
          ) {
            throw new HttpError(
              'Textos de afiliados para traduzir são inválidos.'
            );
          }

          pedido[chave] = campos[chave];
        }
      }

      // Blocos do texto que mudaram (edição parágrafo a parágrafo):
      // viajam junto dos textos de afiliados para reaproveitar o
      // caminho de tradução que já existe, e voltam separados.
      let blocosPedido = null;
      if (campos.markdown_blocos !== undefined) {
        if (
          !Array.isArray(campos.markdown_blocos) ||
          !campos.markdown_blocos.every((v) => typeof v === 'string')
        ) {
          throw new HttpError('Blocos de texto para traduzir são inválidos.');
        }
        blocosPedido = campos.markdown_blocos;
      }

      if (Object.keys(pedido).length === 0 && !(blocosPedido && blocosPedido.length > 0)) {
        throw new HttpError('Nenhum campo para traduzir.');
      }

      const textosAfiliados = Array.isArray(pedido.afiliados_textos)
        ? pedido.afiliados_textos
        : null;
      if (blocosPedido && blocosPedido.length > 0) {
        pedido.afiliados_textos = [
          ...(textosAfiliados || []),
          ...blocosPedido,
        ];
      }

      // Traduz os 5 idiomas ao mesmo tempo, em paralelo.
      // Antes era um de cada vez: 5 traduções em fila demoravam tanto
      // que o Cloudflare cortava a resposta com erro 502.
      const traducoes = Object.fromEntries(
        await Promise.all(
          Object.entries(IDIOMAS).map(async ([codigo, idiomaNome]) => {
            const trad = await traduzirTexto(
              pedido,
              idiomaNome,
              codigo,
              env.GEMINI_API_KEY,
              env.DEEPL_API_KEY,
              env.AI
            );
            if (blocosPedido && blocosPedido.length > 0) {
              const todos = Array.isArray(trad.afiliados_textos)
                ? trad.afiliados_textos
                : [];
              const corte = textosAfiliados ? textosAfiliados.length : 0;
              trad.markdown_blocos = todos.slice(corte);
              if (textosAfiliados) {
                trad.afiliados_textos = todos.slice(0, corte);
              } else {
                delete trad.afiliados_textos;
              }
            }
            return [codigo, trad];
          })
        )
      );

      return jsonResponse({ ok: true, traducoes });
    }

    if (body.action === 'salvar_eventos') {
      const owner = textoObrigatorio(env.GITHUB_OWNER || 'rjdicas', 'GITHUB_OWNER', 100);
      const repo = textoObrigatorio(env.GITHUB_REPO || 'rj-dicas-site', 'GITHUB_REPO', 100);
      const branch = textoObrigatorio(env.GITHUB_BRANCH || branchPadrao(request), 'GITHUB_BRANCH', 100);
      const token = textoObrigatorio(env.GITHUB_TOKEN, 'GITHUB_TOKEN', 500);

      if (!Array.isArray(body.eventos) || body.eventos.length > 200) {
        throw new HttpError('Lista de eventos inválida.');
      }

      const eventos = body.eventos.map((e) => {
        if (!e || typeof e !== 'object') throw new HttpError('Evento inválido.');
        const data = textoObrigatorio(e.data, 'Data do evento', 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || Number.isNaN(Date.parse(data))) {
          throw new HttpError('Data do evento inválida (AAAA-MM-DD).');
        }
        return {
          nome: textoObrigatorio(e.nome, 'Nome do evento', 200),
          data,
          hora: textoOpcional(e.hora, 'Hora', 60),
          local: textoOpcional(e.local, 'Local', 200),
          preco: textoOpcional(e.preco, 'Preço', 120),
          descricao: textoOpcional(e.descricao, 'Descrição do evento', 1000),
          link: e.link ? urlSegura(e.link, 'Link do evento', false) : '',
          gratis: e.gratis === true,
          acessivel: e.acessivel === true,
          criancas: e.criancas === true,
          guia: textoOpcional(e.guia, 'Guia', 120),
          destaque: e.destaque === true,
          manual: e.manual === true,
          traducoes: (e.traducoes && typeof e.traducoes === 'object')
            ? Object.fromEntries(
                ['en', 'es', 'fr', 'ja', 'zh']
                  .filter((l) => e.traducoes[l] && typeof e.traducoes[l] === 'object')
                  .map((l) => [l, {
                    nome: textoOpcional(e.traducoes[l].nome, 'Nome traduzido', 200),
                    preco: textoOpcional(e.traducoes[l].preco, 'Preço traduzido', 120),
                    descricao: textoOpcional(e.traducoes[l].descricao, 'Descrição traduzida', 1000),
                  }])
              )
            : {},
        };
      });

      let pubBruta = body.publicidade && typeof body.publicidade === 'object' ? body.publicidade : {};
      if (autenticado.papel !== 'admin') {
        // Editor não mexe na publicidade: mantém a que já está publicada.
        try {
          const respAtual = await fetch(
            `https://api.github.com/repos/${owner}/${repo}/contents/src/data/eventos.json?ref=${encodeURIComponent(branch)}`,
            { headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'DicasRio-Admin' } }
          );
          if (respAtual.ok) {
            const dadosAtual = await respAtual.json();
            const textoAtual = new TextDecoder().decode(
              Uint8Array.from(atob(dadosAtual.content.replace(/\n/g, '')), (c) => c.charCodeAt(0))
            );
            pubBruta = JSON.parse(textoAtual).publicidade || {};
          }
        } catch { pubBruta = {}; }
      }
      const publicidade = {
        ativa: pubBruta.ativa === true,
        titulo: textoOpcional(pubBruta.titulo, 'Título da publicidade', 200),
        texto: textoOpcional(pubBruta.texto, 'Texto da publicidade', 300),
        link: pubBruta.link ? urlSegura(pubBruta.link, 'Link da publicidade', false) : '',
        botao: textoOpcional(pubBruta.botao, 'Botão da publicidade', 60),
      };

      const conteudo = JSON.stringify(
        { atualizadoEm: new Date().toISOString().slice(0, 10), eventos, publicidade },
        null,
        2
      ) + '\n';

      await criarCommitAtomico({
        owner,
        repo,
        branch,
        token,
        files: [{ path: 'src/data/eventos.json', contentBase64: toBase64Utf8(conteudo) }],
        message: 'Atualiza calendario de eventos pelo publicar',
      });

      return jsonResponse({ ok: true, total: eventos.length });
    }

    if (body.action !== 'publish') {
      throw new HttpError('Ação inválida.');
    }

    const owner = textoObrigatorio(
      env.GITHUB_OWNER || 'rjdicas',
      'GITHUB_OWNER',
      100
    );

    const repo = textoObrigatorio(
      env.GITHUB_REPO || 'rj-dicas-site',
      'GITHUB_REPO',
      100
    );

    const branch = textoObrigatorio(
      env.GITHUB_BRANCH || branchPadrao(request),
      'GITHUB_BRANCH',
      100
    );

    const token = textoObrigatorio(
      env.GITHUB_TOKEN,
      'GITHUB_TOKEN',
      500
    );

    // Edição (igual ao publicador em Python): mantém o pubDate original
    // e grava o updatedDate de hoje. Guia novo usa a data de hoje nos dois.
    const modoEdicao = body.modoEdicao === true;
    const author =
      textoOpcional(body.author, 'Autor', 120) || 'Leko Castro';

    function validarDataIso(value, nome) {
      if (!value) return '';
      const texto = String(value).trim();
      if (!/^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/.test(texto) || Number.isNaN(Date.parse(texto))) {
        throw new HttpError(`${nome} deve ser uma data válida (AAAA-MM-DD).`);
      }
      return texto;
    }

    const pubDateOriginal = validarDataIso(body.pubDateOriginal, 'Data de publicação original');
    const updatedDateEnviada = validarDataIso(body.updatedDate, 'Data de atualização');

    if (modoEdicao && !pubDateOriginal) {
      throw new HttpError('Edição sem data de publicação original.');
    }

    const dadosPt = validarDadosIdioma(
      body.pt,
      'pt'
    );

    const slug = gerarSlug(
      textoObrigatorio(
        body.slug || dadosPt.title,
        'Slug',
        160
      )
    );

    if (
      !slug ||
      slug.length > 120 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
    ) {
      throw new HttpError('Slug inválido.');
    }

    const comum = {
      regiao: validarRegioes(body.regiao),

      gratuito: booleano(
        body.gratuito,
        'gratuito'
      ),

      pertoMetro: booleano(
        body.pertoMetro,
        'pertoMetro'
      ),

      diaDeChuva: booleano(
        body.diaDeChuva,
        'diaDeChuva'
      ),

      comCriancas: booleano(
        body.comCriancas,
        'comCriancas'
      ),

      porDoSol: booleano(
        body.porDoSol,
        'porDoSol'
      ),

      acessibilidade: validarAcessibilidade(body.acessibilidade),

      estilos: validarEstilos(body.estilos),

      // Opcional para não quebrar a página /admin antiga, que não envia o campo.
      destaque:
        body.destaque === undefined
          ? false
          : booleano(body.destaque, 'destaque'),

      endereco: textoObrigatorio(
        body.endereco,
        'Endereço',
        500
      ),

      mapsUrl: urlSegura(
        body.mapsUrl,
        'Link do Google Maps',
        false
      ),

      reelUrl: await normalizarReelUrl(
        urlSegura(
          body.reelUrl,
          'Link do Reel',
          false
        )
      ),

      coverCredit: textoOpcional(
        body.coverCredit,
        'Crédito da capa',
        250
      ),

      // Evento opcional: validarEvento devolve os dois campos
      // normalizados, ou os dois vazios quando não há evento.
      ...validarEvento(body.eventoInicio, body.eventoFim),
    };

    const afiliados = validarAfiliados(
      body.afiliados || [],
      slug
    );

    // Limite total das fotos de afiliados enviadas de uma vez, para a
    // publicação não estourar o tamanho máximo da solicitação (6 MB).
    const totalUploadAfiliados = afiliados.reduce(
      (soma, af) => soma + (af.imagemUploadBase64?.length || 0),
      0
    );

    if (totalUploadAfiliados > 4.5 * 1024 * 1024) {
      throw new HttpError(
        'As fotos dos afiliados juntas são grandes demais. Envie fotos menores ou menos fotos de uma vez.'
      );
    }

    const relacionadas = validarRelacionadas(
      body.relacionadas || []
    );

    if (relacionadas.includes(slug)) {
      throw new HttpError(
        'Um guia não pode entrar no próprio "Combine com esse passeio".'
      );
    }

    const imagemBase64 = validarImagemBase64(
      body.coverBase64
    );

    let traducoesProntas = {};

    if (
      body.traducoesProntas !== undefined &&
      body.traducoesProntas !== null
    ) {
      if (
        typeof body.traducoesProntas !== 'object' ||
        Array.isArray(body.traducoesProntas)
      ) {
        throw new HttpError(
          'As traduções fornecidas são inválidas.'
        );
      }

      traducoesProntas = body.traducoesProntas;
    }

    const dadosPorIdioma = {
      pt: dadosPt,
    };

    const afiliadosPorIdioma = {
      pt: afiliados,
    };

    for (const [codigo, idiomaNome] of Object.entries(IDIOMAS)) {
      let dadosLang;
      let afiliadosLang = afiliados;

      if (traducoesProntas[codigo]) {
        dadosLang = validarDadosIdioma(
          traducoesProntas[codigo],
          codigo
        );

        // Pacote pode trazer os afiliados completos do idioma
        // (substitutos internacionais); sem isso, usa os do PT
        // traduzidos. Mercado Livre nunca entra fora do PT.
        afiliadosLang = Array.isArray(
          traducoesProntas[codigo].afiliados
        )
          ? validarAfiliados(
              traducoesProntas[codigo].afiliados,
              slug
            )
          : aplicarAfiliadosTraduzidos(
              afiliados,
              traducoesProntas[codigo]
            );

        afiliadosLang = completarCardsInternacionais(
          codigo,
          semMercadoLivre(afiliadosLang),
          afiliados.length
        );
      } else {
        if (
          body.traduzirAuto !== true ||
          (!env.GEMINI_API_KEY && !env.DEEPL_API_KEY && !env.AI)
        ) {
          throw new HttpError(
            `A publicação exige a tradução completa para ${codigo.toUpperCase()}.`
          );
        }

        const resposta = await traduzirTexto(
          {
            ...dadosPt,
            afiliados_textos: afiliados.map(
              (item) => item.texto
            ),

            afiliados_descricoes: afiliados.map(
              (item) => item.descricao || ''
            ),
          },
          idiomaNome,
          codigo,
          env.GEMINI_API_KEY,
          env.DEEPL_API_KEY,
          env.AI
        );

        dadosLang = validarDadosIdioma(
          resposta,
          codigo
        );

        afiliadosLang = completarCardsInternacionais(
          codigo,
          semMercadoLivre(
            aplicarAfiliadosTraduzidos(afiliados, resposta)
          ),
          afiliados.length
        );
      }

      dadosPorIdioma[codigo] = dadosLang;
      afiliadosPorIdioma[codigo] = afiliadosLang;
    }

    // Bairro vazio no português = sem bairro em todos os idiomas
    // (não deixa uma tradução antiga ou automática ressuscitar o campo).
    if (!dadosPt.bairro) {
      for (const codigo of Object.keys(dadosPorIdioma)) {
        dadosPorIdioma[codigo].bairro = '';
      }
    }

    // Resolve o slug de cada idioma ANTES de gravar: pacote
    // (slugsPorIdioma / traducoesProntas[codigo].slug), mapa já
    // existente na edição, ou derivado do título traduzido no
    // guia novo. É isto que evita o guia nascer com slug em
    // português nos outros idiomas.
    let mapaSlugs = {};
    try {
      const mapaTexto = await githubGetArquivoTexto(
        owner,
        repo,
        branch,
        'src/data/slugs-por-idioma.json',
        token
      );
      if (mapaTexto) mapaSlugs = JSON.parse(mapaTexto);
    } catch {
      mapaSlugs = {};
    }

    const slugsInformados =
      body.slugsPorIdioma &&
      typeof body.slugsPorIdioma === 'object' &&
      !Array.isArray(body.slugsPorIdioma)
        ? body.slugsPorIdioma
        : {};

    const slugsFinais = { pt: slug };
    const avisosSlugs = [];
    for (const codigo of Object.keys(IDIOMAS)) {
      const informadoBruto =
        slugsInformados[codigo] ??
        traducoesProntas[codigo]?.slug;
      const existente = mapaSlugs[slug]?.[codigo] || '';
      if (modoEdicao) {
        // Edição não renomeia arquivo (deixaria o antigo órfão):
        // vale o slug já publicado. Colar o pacote JSON de novo por
        // cima da edição é o caminho de corrigir o guia, então slug
        // do pacote divergente (ou inválido) NÃO bloqueia: é
        // ignorado e vira aviso no retorno.
        slugsFinais[codigo] = existente || slug;
        const informadoTexto =
          typeof informadoBruto === 'string'
            ? informadoBruto.trim()
            : '';
        if (informadoTexto && informadoTexto !== slugsFinais[codigo]) {
          avisosSlugs.push(
            `Slug ${codigo.toUpperCase()} do pacote ("${informadoTexto}") ignorado na edição: mantido o já publicado ("${slugsFinais[codigo]}").`
          );
        }
      } else {
        const informado = validarSlugIdioma(
          informadoBruto,
          codigo
        );
        slugsFinais[codigo] =
          informado ||
          derivarSlugIdioma(
            dadosPorIdioma[codigo]?.title,
            slug
          );
      }
    }
    // JA/ZH: título sem palavras latinas suficientes deriva slug
    // fraco (ex.: só "arpoador"); nesses casos usa o do inglês.
    for (const codigo of ['ja', 'zh']) {
      const informadoJaZh = modoEdicao
        ? ''
        : validarSlugIdioma(
            slugsInformados[codigo] ??
              traducoesProntas[codigo]?.slug,
            codigo
          );
      if (
        !modoEdicao &&
        !informadoJaZh &&
        slugsFinais[codigo].split('-').length < 3
      ) {
        slugsFinais[codigo] = slugsFinais.en;
      }
    }

    const caminhoCapa = `src/assets/dicas/${slug}.webp`;

    let capaExistente = false;
    if (modoEdicao) {
      // Na edição o slug já existe em todos os idiomas: não bloquear.
      // Só verifica se já existe uma capa com esse nome, para mantê-la.
      capaExistente = Boolean(
        await githubGetSha(owner, repo, branch, caminhoCapa, token)
      );
    } else {
      capaExistente = await verificarSlugDisponivel(
        owner,
        repo,
        branch,
        slug,
        token,
        Boolean(imagemBase64),
        slugsFinais
      );
    }

    const coverRelativo =
      imagemBase64 || capaExistente
        ? `../../../assets/dicas/${slug}.webp`
        : '';

    const hojeIso = new Date().toISOString(); // com hora: ordem na home entre guias do mesmo dia
    const pubDate = modoEdicao ? pubDateOriginal : hojeIso;
    const updatedDate = modoEdicao
      ? updatedDateEnviada || hojeIso
      : null;

    const files = Object.entries(dadosPorIdioma).map(
      ([codigo, dados]) => ({
        path: `src/content/dicas/${codigo}/${slugsFinais[codigo] || slug}.mdx`,

        contentBase64: toBase64Utf8(
          montarMdx(
            dados,
            comum,
            coverRelativo,
            afiliadosPorIdioma[codigo],
            pubDate,
            updatedDate,
            author,
            comum.destaque,
            relacionadas
          )
        ),
      })
    );

    // Mapa de slugs no mesmo commit: hreflang, seletor de idioma,
    // Combine e edição leem daqui.
    if (
      Object.entries(slugsFinais).some(
        ([codigo, slugLang]) => codigo !== 'pt' && slugLang !== slug
      )
    ) {
      mapaSlugs[slug] = { ...slugsFinais };
      files.push({
        path: 'src/data/slugs-por-idioma.json',
        contentBase64: toBase64Utf8(
          JSON.stringify(mapaSlugs, null, 2) + '\n'
        ),
      });
    }

    if (imagemBase64) {
      files.push({
        path: caminhoCapa,
        contentBase64: imagemBase64,
      });
    }

    // Fotos de afiliados enviadas pelo formulário: vão para
    // public/afiliados/ no mesmo commit dos artigos.
    afiliados.forEach((af) => {
      if (af.imagemUploadBase64 && af.imagem.startsWith('/afiliados/')) {
        files.push({
          path: `public${af.imagem}`,
          contentBase64: af.imagemUploadBase64,
        });
      }
    });

    // Combine recíproco: os guias marcados também ganham este guia no
    // Combine deles, no mesmo commit. Alvo cheio/inexistente só gera
    // aviso no retorno, sem bloquear a publicação.
    const reciproco = await prepararCombineReciproco({
      owner,
      repo,
      branch,
      token,
      slugAtual: slug,
      relacionadas,
      mapaSlugs,
    });
    files.push(...reciproco.files);

    await criarCommitAtomico({
      owner,
      repo,
      branch,
      token,
      files,
      message: modoEdicao
        ? `Atualiza dica em 6 idiomas: ${dadosPt.title}`
        : `Publica dica em 6 idiomas: ${dadosPt.title}`,
    });

    return jsonResponse({
      ok: true,
      slug,
      slugsPorIdioma: slugsFinais,
      avisosSlugs,
      cardsPorIdioma: Object.fromEntries(
        Object.entries(afiliadosPorIdioma).map(
          ([codigo, lista]) => [codigo, lista.length]
        )
      ),
      combineReciproco: {
        adicionados: reciproco.adicionados,
        avisos: reciproco.avisos,
      },
      idiomas: [
        'PT',
        'EN',
        'ES',
        'FR',
        'JA',
        'ZH',
      ],
      url: `https://dicasrio.com.br/${slug}`,
    });
  } catch (error) {
    const status =
      error instanceof HttpError
        ? error.status
        : 500;

    return jsonResponse(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Erro interno.',
      },
      status
    );
  }
}