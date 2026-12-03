const IDIOMAS = {
  en: 'Inglês (en-US)',
  es: 'Espanhol (es-ES)',
  fr: 'Francês (fr-FR)',
  ja: 'Japonês (ja-JP)',
  zh: 'Chinês Simplificado / Mandarim (zh-CN)',
};

function gerarSlug(texto) {
  return texto
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[-\s]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function escaparYaml(texto) {
  return String(texto || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').trim();
}

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function githubGetSha(owner, repo, branch, path, token) {
  const url = `https://api.github.com/repos/${owner}/${repo}/contents/${path}?ref=${branch}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'DicasRio-Admin',
    },
  });
  if (res.status === 200) {
    const data = await res.json();
    return data.sha;
  }
  return null;
}

async function githubPutFile({ owner, repo, branch, path, contentBase64, message, token }) {
  const sha = await githubGetSha(owner, repo, branch, path, token);
  const url = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
  const body = {
    message,
    content: contentBase64,
    branch,
    ...(sha ? { sha } : {}),
  };

  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': 'DicasRio-Admin',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Erro GitHub (${path}): ${res.status} - ${errText}`);
  }
}

async function traduzirComGemini(payloadPt, idiomaNome, apiKey) {
  const prompt = `
Traduza e adapte naturalmente para ${idiomaNome} os campos turísticos abaixo do guia Dicas Rio (Rio de Janeiro).
Mantenha nomes próprios de bairros, estações de metrô e atrações reconhecíveis, mantendo a formatação Markdown intacta.
Retorne APENAS um JSON válido com as mesmas chaves do objeto de entrada.

Objeto:
${JSON.stringify(payloadPt)}
`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${apiKey}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json' },
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Erro Gemini (${idiomaNome}): ${err}`);
  }

  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  return JSON.parse(rawText);
}

function montarMdx(dadosIdioma, comum, coverRelativo, afiliadosIdioma, pubDate) {
  const linhas = [
    '---',
    `title: "${escaparYaml(dadosIdioma.title)}"`,
    `description: "${escaparYaml(dadosIdioma.description)}"`,
    `pubDate: ${pubDate}`,
  ];

  if (coverRelativo) {
    linhas.push(`cover: "${coverRelativo}"`);
    if (dadosIdioma.coverAlt) {
      linhas.push(`coverAlt: "${escaparYaml(dadosIdioma.coverAlt)}"`);
    }
    if (comum.coverCredit) {
      linhas.push(`coverCredit: "${escaparYaml(comum.coverCredit)}"`);
    }
  }

  linhas.push(
    `regiao: "${comum.regiao}"`,
    `bairro: "${escaparYaml(dadosIdioma.bairro)}"`,
    `gratuito: ${comum.gratuito ? 'true' : 'false'}`,
    `pertoMetro: ${comum.pertoMetro ? 'true' : 'false'}`,
    `diaDeChuva: ${comum.diaDeChuva ? 'true' : 'false'}`,
    `comCriancas: ${comum.comCriancas ? 'true' : 'false'}`,
    `porDoSol: ${comum.porDoSol ? 'true' : 'false'}`,
    'servico:',
    `  endereco: "${escaparYaml(comum.endereco)}"`,
    `  horario: "${escaparYaml(dadosIdioma.horario)}"`,
    `  ingresso: "${escaparYaml(dadosIdioma.ingresso)}"`,
    `  transporte: "${escaparYaml(dadosIdioma.transporte)}"`,
    `  mapsUrl: "${comum.mapsUrl}"`
  );

  if (comum.reelUrl) {
    linhas.push(`reelUrl: "${comum.reelUrl}"`);
  }

  if (afiliadosIdioma && afiliadosIdioma.length > 0) {
    linhas.push('afiliados:');
    for (const af of afiliadosIdioma) {
      linhas.push(`  - parceiro: "${escaparYaml(af.parceiro || 'outro')}"`);
      linhas.push(`    texto: "${escaparYaml(af.texto)}"`);
      linhas.push(`    url: "${af.url}"`);
    }
  }

  linhas.push('---', '', (dadosIdioma.markdown || '').trim(), '');
  return linhas.join('\n');
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.json();
    const {
      password,
      action,
      slug: rawSlug,
      regiao,
      gratuito,
      pertoMetro,
      diaDeChuva,
      comCriancas,
      porDoSol,
      endereco,
      mapsUrl,
      reelUrl,
      coverCredit,
      coverBase64,
      afiliados = [],
      pt,
      traducoesProntas,
      traduzirAuto,
      roteiroBruto,
      bairroRoteiro,
    } = body;

    if (!env.ADMIN_PASSWORD || password !== env.ADMIN_PASSWORD) {
      return new Response(JSON.stringify({ error: 'Senha de administrador incorreta.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Ação 1: Apenas validar login
    if (action === 'login') {
      return new Response(JSON.stringify({ ok: true }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Ação 2: Gerar rascunho SEO a partir do roteiro
    if (action === 'gerar_ia') {
      if (!env.GEMINI_API_KEY) {
        return new Response(JSON.stringify({ error: 'GEMINI_API_KEY não configurada no Cloudflare.' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const prompt = `
Você é redator editorial do guia turístico Dicas Rio (dicasrio.com.br).
Use sempre a grafia "rolé" (com acento agudo) caso utilize essa gíria.
Com base nas anotações abaixo, retorne APENAS um JSON válido com as chaves:
- title (título SEO até 65 caracteres)
- description (meta-descrição até 155 caracteres)
- coverAlt (descrição acessível da foto de capa)
- bairro (nome do bairro)
- endereco (endereço completo se mencionado)
- horario (horário de funcionamento se mencionado)
- ingresso (valor ou "Entrada gratuita")
- transporte (como chegar de metrô, VLT, barca ou ônibus)
- markdown (artigo prático em Markdown com **Resumo rápido:** no início, subtítulos ## O que esperar, ## O que ver por lá, ## Como chegar e melhor horário, ## Dicas práticas e ## Perguntas frequentes)

Bairro informado: ${bairroRoteiro || 'Rio de Janeiro'}
Anotações:
${roteiroBruto}
`;
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${env.GEMINI_API_KEY}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });
      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      return new Response(rawText, {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Ação 3: Publicar matéria no GitHub
    const owner = env.GITHUB_OWNER;
    const repo = env.GITHUB_REPO || 'rj-dicas-site';
    const branch = env.GITHUB_BRANCH || 'main';
    const token = env.GITHUB_TOKEN;

    if (!owner || !token) {
      return new Response(
        JSON.stringify({ error: 'Variáveis GITHUB_OWNER ou GITHUB_TOKEN não configuradas no Cloudflare.' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const slug = gerarSlug(rawSlug || pt?.title || '');
    if (!slug || !pt?.title || !pt?.markdown) {
      return new Response(JSON.stringify({ error: 'Preencha título, slug e texto do artigo.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const pubDate = new Date().toISOString().slice(0, 10);
    let coverRelativo = '';

    // 1. Se enviou imagem nova em WebP Base64, salva em src/assets/dicas/{slug}.webp
    if (coverBase64) {
      await githubPutFile({
        owner,
        repo,
        branch,
        path: `src/assets/dicas/${slug}.webp`,
        contentBase64: coverBase64,
        message: `Adiciona capa WebP: ${slug}`,
        token,
      });
      coverRelativo = `../../../assets/dicas/${slug}.webp`;
    } else {
      const shaExistente = await githubGetSha(owner, repo, branch, `src/assets/dicas/${slug}.webp`, token);
      if (shaExistente) {
        coverRelativo = `../../../assets/dicas/${slug}.webp`;
      }
    }

    const comum = {
      regiao: regiao || 'zona-sul',
      gratuito: Boolean(gratuito),
      pertoMetro: Boolean(pertoMetro),
      diaDeChuva: Boolean(diaDeChuva),
      comCriancas: Boolean(comCriancas),
      porDoSol: Boolean(porDoSol),
      endereco: endereco || '',
      mapsUrl: mapsUrl || '',
      reelUrl: reelUrl || '',
      coverCredit: coverCredit || '',
    };

    const dadosPt = {
      title: pt.title,
      description: pt.description || '',
      coverAlt: pt.coverAlt || pt.title,
      bairro: pt.bairro || '',
      horario: pt.horario || '',
      ingresso: pt.ingresso || '',
      transporte: pt.transporte || '',
      markdown: pt.markdown,
    };

    // 2. Salva versão PT
    const mdxPt = montarMdx(dadosPt, comum, coverRelativo, afiliados, pubDate);
    await githubPutFile({
      owner,
      repo,
      branch,
      path: `src/content/dicas/pt/${slug}.mdx`,
      contentBase64: toBase64Utf8(mdxPt),
      message: `Publica dica (PT): ${dadosPt.title}`,
      token,
    });

    const idiomasPublicados = ['PT'];

    // 3. Salva versões EN, ES, FR, JA e ZH (usando JSON pronto ou traduzindo via Gemini)
    if (traduzirAuto) {
      for (const [cod, nomeIdioma] of Object.entries(IDIOMAS)) {
        let dadosLang = null;
        let afiliadosLang = afiliados;

        if (traducoesProntas && traducoesProntas[cod]) {
          dadosLang = traducoesProntas[cod];
        } else if (env.GEMINI_API_KEY) {
          const payloadParaTraduzir = {
            ...dadosPt,
            afiliados_textos: afiliados.map((a) => a.texto),
          };
          const respTrad = await traduzirComGemini(payloadParaTraduzir, nomeIdioma, env.GEMINI_API_KEY);
          dadosLang = respTrad;
          const textosTrad = respTrad.afiliados_textos || [];
          afiliadosLang = afiliados.map((af, idx) => ({
            parceiro: af.parceiro,
            texto: textosTrad[idx] || af.texto,
            url: af.url,
          }));
        }

        if (dadosLang) {
          const mdxLang = montarMdx(dadosLang, comum, coverRelativo, afiliadosLang, pubDate);
          await githubPutFile({
            owner,
            repo,
            branch,
            path: `src/content/dicas/${cod}/${slug}.mdx`,
            contentBase64: toBase64Utf8(mdxLang),
            message: `Publica dica (${cod.toUpperCase()}): ${dadosLang.title || dadosPt.title}`,
            token,
          });
          idiomasPublicados.push(cod.toUpperCase());
        }
      }
    }

    return new Response(
      JSON.stringify({
        ok: true,
        slug,
        idiomas: idiomasPublicados,
        url: `https://dicasrio.com.br/${slug}`,
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message || 'Erro interno ao publicar.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}