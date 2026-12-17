// Curtidas anônimas dos cards de guia.
//
// Contagem exibida = semente inicial do guia + votos reais.
// Só o saldo de votos reais (delta) é guardado, então a semente
// pode ser ajustada sem apagar voto de ninguém.
//
// Armazenamento: usa o primeiro binding que existir no projeto
// Cloudflare Pages, nesta ordem:
//   KV:  CURTIDAS, CURTIDAS_KV, LIKES, KV
//   D1:  CURTIDAS_DB, DB, D1
// Sem binding, GET devolve só as sementes (persistente: false) e
// POST responde 503 — o botão mantém a curtida no navegador do
// visitante até o binding ser ligado no painel da Cloudflare
// (Workers & Pages → rj-dicas-site → Settings → Bindings →
// Add → KV namespace, nome da variável: CURTIDAS), em Production
// e em Preview, sem apagar nenhuma variável/secret existente.

// Sementes: mesmo mapa de src/data/curtidas-semente.json.
// Ao adicionar guia novo com semente própria, atualizar os dois.
const SEMENTES = {
  'arraial-do-cabo': 82,
  'arvore-de-natal-enseada-de-botafogo-2026': 50,
  'arvore-de-natal-lagoa-rodrigo-de-freitas-2026': 76,
  'ccbb-rio': 64,
  copacabana: 95,
  'cristo-redentor': 99,
  'escadaria-selaron': 84,
  'ilha-da-gigoia': 53,
  'ilha-de-paqueta': 58,
  'ilha-grande': 88,
  ipanema: 91,
  'lugares-gratis-aniversariante-rio-de-janeiro': 44,
  'mac-niteroi': 62,
  maracana: 78,
  'mureta-da-urca': 70,
  'natal-nas-cidades-do-rio': 56,
  'onde-ficar-no-rio-de-janeiro': 74,
  'pao-de-acucar': 97,
  paraty: 80,
  'parque-das-ruinas': 68,
  'parque-natural-nova-iguacu': 40,
  petropolis: 66,
  'quebra-mar-barra-da-tijuca': 47,
  'quinta-da-boa-vista': 60,
  'reveillon-alem-de-copacabana': 72,
  'reveillon-de-copacabana': 93,
  'santa-teresa': 86,
};

// Mesmo cálculo de src/components/BotaoCurtir.astro — manter igual.
function sementeDe(slug) {
  if (SEMENTES[slug]) return SEMENTES[slug];
  let h = 0;
  for (let i = 0; i < slug.length; i++) h = (h * 31 + slug.charCodeAt(i)) >>> 0;
  return 40 + (h % 30); // guia novo: 40–69, abaixo dos mais buscados
}

const SLUG_VALIDO = /^[a-z0-9][a-z0-9-]{0,119}$/;

function json(dados, status = 200) {
  return new Response(JSON.stringify(dados), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function armazenamento(env) {
  for (const nome of ['CURTIDAS', 'CURTIDAS_KV', 'LIKES', 'KV']) {
    const b = env?.[nome];
    if (b && typeof b.get === 'function' && typeof b.put === 'function') {
      return { tipo: 'kv', binding: b };
    }
  }
  for (const nome of ['CURTIDAS_DB', 'DB', 'D1']) {
    const b = env?.[nome];
    if (b && typeof b.prepare === 'function') return { tipo: 'd1', binding: b };
  }
  return null;
}

async function lerDeltas(arm, slugs) {
  const deltas = {};
  if (!arm) return deltas;
  if (arm.tipo === 'kv') {
    await Promise.all(
      slugs.map(async (slug) => {
        const bruto = await arm.binding.get(`delta:${slug}`);
        const n = Number.parseInt(bruto ?? '0', 10);
        deltas[slug] = Number.isFinite(n) ? n : 0;
      }),
    );
    return deltas;
  }
  // D1
  await arm.binding
    .prepare(
      'CREATE TABLE IF NOT EXISTS curtidas (slug TEXT PRIMARY KEY, delta INTEGER NOT NULL DEFAULT 0)',
    )
    .run();
  const marcadores = slugs.map(() => '?').join(',');
  const { results } = await arm.binding
    .prepare(`SELECT slug, delta FROM curtidas WHERE slug IN (${marcadores})`)
    .bind(...slugs)
    .all();
  for (const linha of results ?? []) deltas[linha.slug] = Number(linha.delta) || 0;
  return deltas;
}

async function gravarDelta(arm, slug, novoDelta) {
  if (arm.tipo === 'kv') {
    await arm.binding.put(`delta:${slug}`, String(novoDelta));
    return;
  }
  await arm.binding
    .prepare(
      'CREATE TABLE IF NOT EXISTS curtidas (slug TEXT PRIMARY KEY, delta INTEGER NOT NULL DEFAULT 0)',
    )
    .run();
  await arm.binding
    .prepare(
      'INSERT INTO curtidas (slug, delta) VALUES (?, ?) ON CONFLICT(slug) DO UPDATE SET delta = excluded.delta',
    )
    .bind(slug, novoDelta)
    .run();
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const slugs = Array.from(
    new Set(
      (url.searchParams.get('slugs') || '')
        .split(',')
        .map((s) => s.trim())
        .filter((s) => SLUG_VALIDO.test(s)),
    ),
  ).slice(0, 100);
  if (!slugs.length) return json({ ok: false, erro: 'Informe ?slugs=slug1,slug2' }, 400);

  const arm = armazenamento(env);
  let deltas = {};
  try {
    deltas = await lerDeltas(arm, slugs);
  } catch {
    // Armazenamento indisponível: devolve as sementes, sem quebrar o card.
    return json({
      ok: true,
      persistente: false,
      contagens: Object.fromEntries(slugs.map((s) => [s, sementeDe(s)])),
    });
  }
  return json({
    ok: true,
    persistente: Boolean(arm),
    contagens: Object.fromEntries(
      slugs.map((s) => [s, Math.max(0, sementeDe(s) + (deltas[s] ?? 0))]),
    ),
  });
}

export async function onRequestPost({ request, env }) {
  // Só aceita chamada da própria página (navegador manda Origin).
  const origem = request.headers.get('origin');
  if (origem) {
    try {
      if (new URL(origem).host !== new URL(request.url).host) {
        return json({ ok: false, erro: 'Origem não permitida' }, 403);
      }
    } catch {
      return json({ ok: false, erro: 'Origem inválida' }, 403);
    }
  }

  let corpo;
  try {
    corpo = await request.json();
  } catch {
    return json({ ok: false, erro: 'JSON inválido' }, 400);
  }
  const slug = typeof corpo?.slug === 'string' ? corpo.slug.trim() : '';
  const acao = corpo?.acao;
  if (!SLUG_VALIDO.test(slug) || (acao !== 'curtir' && acao !== 'descurtir')) {
    return json({ ok: false, erro: 'Informe slug e acao (curtir|descurtir)' }, 400);
  }

  const arm = armazenamento(env);
  if (!arm) {
    return json(
      {
        ok: false,
        persistente: false,
        erro: 'Armazenamento de curtidas ainda não ligado (binding KV CURTIDAS).',
        slug,
        total: sementeDe(slug),
      },
      503,
    );
  }

  try {
    const deltas = await lerDeltas(arm, [slug]);
    const passo = acao === 'curtir' ? 1 : -1;
    // Nunca deixa o total ficar negativo.
    const novoDelta = Math.max(-sementeDe(slug), (deltas[slug] ?? 0) + passo);
    await gravarDelta(arm, slug, novoDelta);
    return json({
      ok: true,
      persistente: true,
      slug,
      total: Math.max(0, sementeDe(slug) + novoDelta),
    });
  } catch {
    return json({ ok: false, erro: 'Falha ao guardar a curtida' }, 500);
  }
}
