const IDIOMAS = {
  en: 'Inglês (en-US)',
  es: 'Espanhol (es-ES)',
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

async function criarSessao(secret) {
  const payload = toBase64Url(
    JSON.stringify({
      exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE,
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

    return (
      Number.isSafeInteger(dados.exp) &&
      dados.exp > Math.floor(Date.now() / 1000)
    );
  } catch {
    return false;
  }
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

  if (url.protocol !== 'https:') {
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

function validarMarkdownSeguro(markdown, idioma) {
  const texto = textoObrigatorio(
    markdown,
    `Artigo (${idioma})`,
    50000
  );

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

    bairro: textoObrigatorio(
      dados.bairro,
      `Bairro (${idioma})`,
      120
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

function validarAfiliados(afiliados) {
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

      imagem: urlSegura(
        afiliado.imagem,
        `Foto do afiliado ${index + 1}`,
        false
      ),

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

function validarImagemBase64(value) {
  if (
    value === undefined ||
    value === null ||
    value === ''
  ) {
    return '';
  }

  if (typeof value !== 'string') {
    throw new HttpError(
      'A capa deve ser uma imagem WebP em Base64.'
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
      'A capa WebP possui codificação Base64 inválida.'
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

  const tamanhoMaximo = 4 * 1024 * 1024;

  if (bytes.length > tamanhoMaximo) {
    throw new HttpError(
      'A capa WebP excede o limite de 4 MB.'
    );
  }

  if (bytes.length < 12) {
    throw new HttpError(
      'O arquivo enviado não é uma imagem WebP válida.'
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

function montarMdx(
  dadosIdioma,
  comum,
  coverRelativo,
  afiliadosIdioma,
  pubDate,
  updatedDate,
  author,
  destaque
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

  linhas.push(
    `regiao: "${comum.regiao}"`,
    `bairro: "${escaparYaml(dadosIdioma.bairro)}"`,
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

  linhas.push(
    '---',
    '',
    dadosIdioma.markdown.trim(),
    ''
  );

  return linhas.join('\n');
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
      502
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
      502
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
  imagemNova
) {
  const codigos = ['pt', ...Object.keys(IDIOMAS)];

  for (const codigo of codigos) {
    const caminho = `src/content/dicas/${codigo}/${slug}.mdx`;

    const existente = await githubGetSha(
      owner,
      repo,
      branch,
      caminho,
      token
    );

    if (existente) {
      throw new HttpError(
        `Já existe uma matéria com o slug "${slug}" no idioma ${codigo.toUpperCase()}. Escolha outro slug.`,
        409
      );
    }
  }

  const caminhoCapa = `src/assets/dicas/${slug}.webp`;

  const capaExistente = await githubGetSha(
    owner,
    repo,
    branch,
    caminhoCapa,
    token
  );

  if (imagemNova && capaExistente) {
    throw new HttpError(
      `Já existe uma imagem com o nome "${slug}.webp". Escolha outro slug para evitar sobrescrever um arquivo existente.`,
      409
    );
  }

  return Boolean(capaExistente);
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

  for (const file of files) {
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

async function traduzirComGemini(
  payloadPt,
  idiomaNome,
  apiKey
) {
  const prompt = `Traduza e adapte naturalmente para ${idiomaNome} os campos turísticos abaixo do guia Dicas Rio (Rio de Janeiro). Mantenha nomes próprios de bairros, estações de metrô e atrações reconhecíveis, mantendo a formatação Markdown intacta. Retorne APENAS um JSON válido com as mesmas chaves do objeto de entrada.

Objeto:
${JSON.stringify(payloadPt)}`;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${apiKey}`,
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
      `Erro Gemini (${idiomaNome}): ${(await response.text()).slice(0, 300)}`,
      502
    );
  }

  const rawText = (
    await response.json()
  )?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!rawText) {
    throw new HttpError(
      `Gemini não retornou conteúdo para ${idiomaNome}.`,
      502
    );
  }

  try {
    return JSON.parse(rawText);
  } catch {
    throw new HttpError(
      `Gemini retornou um JSON inválido para ${idiomaNome}.`,
      502
    );
  }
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
        { ok: true },
        200,
        {
          'Set-Cookie': cookieDeSessao(
            await criarSessao(env.ADMIN_SESSION_SECRET),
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
        ? jsonResponse({ ok: true })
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
          502
        );
      }

      const rawText = (
        await response.json()
      )?.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!rawText) {
        throw new HttpError(
          'Gemini não retornou um rascunho.',
          502
        );
      }

      try {
        return jsonResponse(JSON.parse(rawText));
      } catch {
        throw new HttpError(
          'Gemini retornou um JSON inválido.',
          502
        );
      }
    }

    // Edição: traduz só os campos que mudaram, nos 5 idiomas.
    // O painel compara com o original e manda só o que mudou.
    if (body.action === 'traduzir_campos') {
      if (!env.GEMINI_API_KEY) {
        return jsonResponse(
          {
            error: 'GEMINI_API_KEY não configurada no Cloudflare.',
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

      if (Object.keys(pedido).length === 0) {
        throw new HttpError('Nenhum campo para traduzir.');
      }

      // Traduz os 5 idiomas ao mesmo tempo, em paralelo.
      // Antes era um de cada vez: 5 traduções em fila demoravam tanto
      // que o Cloudflare cortava a resposta com erro 502.
      const traducoes = Object.fromEntries(
        await Promise.all(
          Object.entries(IDIOMAS).map(async ([codigo, idiomaNome]) => [
            codigo,
            await traduzirComGemini(
              pedido,
              idiomaNome,
              env.GEMINI_API_KEY
            ),
          ])
        )
      );

      return jsonResponse({ ok: true, traducoes });
    }

    if (body.action !== 'publish') {
      throw new HttpError('Ação inválida.');
    }

    const owner = textoObrigatorio(
      env.GITHUB_OWNER,
      'GITHUB_OWNER',
      100
    );

    const repo = textoObrigatorio(
      env.GITHUB_REPO || 'rj-dicas-site',
      'GITHUB_REPO',
      100
    );

    const branch = textoObrigatorio(
      env.GITHUB_BRANCH || 'main',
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
      if (!/^\d{4}-\d{2}-\d{2}$/.test(texto) || Number.isNaN(Date.parse(texto))) {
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

    if (!REGIOES.has(body.regiao)) {
      throw new HttpError('Região inválida.');
    }

    const comum = {
      regiao: body.regiao,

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

      reelUrl: urlSegura(
        body.reelUrl,
        'Link do Reel',
        false
      ),

      coverCredit: textoOpcional(
        body.coverCredit,
        'Crédito da capa',
        250
      ),
    };

    const afiliados = validarAfiliados(
      body.afiliados || []
    );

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

        afiliadosLang = aplicarAfiliadosTraduzidos(
          afiliados,
          traducoesProntas[codigo]
        );
      } else {
        if (
          body.traduzirAuto !== true ||
          !env.GEMINI_API_KEY
        ) {
          throw new HttpError(
            `A publicação exige a tradução completa para ${codigo.toUpperCase()}.`
          );
        }

        const resposta = await traduzirComGemini(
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
          env.GEMINI_API_KEY
        );

        dadosLang = validarDadosIdioma(
          resposta,
          codigo
        );

        afiliadosLang = aplicarAfiliadosTraduzidos(
          afiliados,
          resposta
        );
      }

      dadosPorIdioma[codigo] = dadosLang;
      afiliadosPorIdioma[codigo] = afiliadosLang;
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
        Boolean(imagemBase64)
      );
    }

    const coverRelativo =
      imagemBase64 || capaExistente
        ? `../../../assets/dicas/${slug}.webp`
        : '';

    const hojeIso = new Date().toISOString().slice(0, 10);
    const pubDate = modoEdicao ? pubDateOriginal : hojeIso;
    const updatedDate = modoEdicao
      ? updatedDateEnviada || hojeIso
      : null;

    const files = Object.entries(dadosPorIdioma).map(
      ([codigo, dados]) => ({
        path: `src/content/dicas/${codigo}/${slug}.mdx`,

        contentBase64: toBase64Utf8(
          montarMdx(
            dados,
            comum,
            coverRelativo,
            afiliadosPorIdioma[codigo],
            pubDate,
            updatedDate,
            author,
            comum.destaque
          )
        ),
      })
    );

    if (imagemBase64) {
      files.push({
        path: caminhoCapa,
        contentBase64: imagemBase64,
      });
    }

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