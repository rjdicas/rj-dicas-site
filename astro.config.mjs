// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { satteri } from '@astrojs/markdown-satteri';

// Sitemap datado: lê a data de cada guia direto dos arquivos .mdx
// (updatedDate, ou pubDate quando nunca foi atualizado) e coloca essa
// data no sitemap como <lastmod>. Assim o Google sabe quais guias
// mudaram sem precisar reler o site inteiro. É automático: publicou
// ou atualizou um guia, a data do sitemap acompanha sozinha.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

function lerDatasDosGuias() {
  const datas = new Map();
  const base = join(process.cwd(), 'src', 'content', 'dicas');

  let idiomas = [];
  try {
    idiomas = readdirSync(base, { withFileTypes: true })
      .filter((item) => item.isDirectory())
      .map((item) => item.name);
  } catch {
    return datas; // Sem a pasta, o sitemap sai sem datas (como antes).
  }

  for (const idioma of idiomas) {
    let arquivos = [];
    try {
      arquivos = readdirSync(join(base, idioma));
    } catch {
      continue;
    }

    for (const arquivo of arquivos) {
      if (!/\.mdx?$/.test(arquivo)) continue;

      const slug = arquivo.replace(/\.mdx?$/, '');
      let texto = '';
      try {
        texto = readFileSync(join(base, idioma, arquivo), 'utf8');
      } catch {
        continue;
      }

      // Só olha o cabeçalho (frontmatter) do guia.
      const cabecalho = texto.split(/^---[ \t]*\r?$/m)[1] || '';
      const lerData = (chave) => {
        const m = cabecalho.match(
          new RegExp('^' + chave + ':\\s*"?([^"\\r\\n]+)"?[ \\t\\r]*$', 'm')
        );
        return m ? m[1].trim() : '';
      };

      const data = lerData('updatedDate') || lerData('pubDate');
      if (!data || Number.isNaN(Date.parse(data))) continue;

      const caminho =
        idioma === 'pt' ? `/${slug}/` : `/${idioma}/${slug}/`;
      datas.set(caminho, new Date(data).toISOString());
    }
  }

  return datas;
}

const datasDosGuias = lerDatasDosGuias();

// Guias com slug próprio por idioma: o sitemap automático só agrupa
// hreflang quando o caminho é igual nos idiomas, então guias com
// slug traduzido ficavam sem alternate completo. Aqui lemos o mapa
// e montamos os links dos 6 idiomas na mão, no serialize.
function lerMapaSlugs() {
  try {
    return JSON.parse(
      readFileSync(join(process.cwd(), 'src', 'data', 'slugs-por-idioma.json'), 'utf8')
    );
  } catch {
    return {};
  }
}
const mapaSlugs = lerMapaSlugs();
const hreflangPorIdioma = { pt: 'pt-BR', en: 'en-US', es: 'es-ES', fr: 'fr-FR', ja: 'ja-JP', zh: 'zh-CN' };
// caminho -> entrada do mapa (todos os idiomas do mesmo guia)
const guiaPorCaminho = new Map();
for (const entrada of Object.values(mapaSlugs)) {
  for (const [idioma, slug] of Object.entries(entrada)) {
    const caminho = idioma === 'pt' ? `/${slug}/` : `/${idioma}/${slug}/`;
    guiaPorCaminho.set(caminho, entrada);
  }
}

// Páginas de listagem (home, hubs, Natal e calendário) mudam quando um
// guia novo entra ou é atualizado, então o lastmod delas é a data do
// guia mais recente. As páginas institucionais (sobre, contato etc.)
// seguem sem lastmod, que é opcional no sitemap.
const dataMaisRecente = [...datasDosGuias.values()].sort().at(-1);
const paginasDeListagem = new Set([
  '/',
  '/calendario-de-eventos/',
  '/natal-no-rio/',
  '/o-que-fazer-no-rio/',
  '/passeios-gratis-no-rio/',
  '/rio-com-criancas/',
  '/rio-acessivel/',
  '/accessible-rio/',
  '/rio-accesible/',
  '/rio-accessible/',
  '/rio-accessible-guide/',
  '/liyue-wuzhangai/',
  '/todos-os-guias/',
  '/roteiros/',
  '/itineraries/',
]);

// Roteiros publicados (PT/EN): lastmod fixo da última revisão do
// conteúdo, atualizado à mão quando o roteiro mudar.
const datasDosRoteiros = new Map([
  ['/roteiros/3-dias-no-rio-primeira-vez/', '2026-12-25T00:00:00.000Z'],
  ['/en/itineraries/3-days-in-rio-first-time/', '2026-12-25T00:00:00.000Z'],
  ['/roteiros/5-dias-no-rio/', '2026-12-27T00:00:00.000Z'],
  ['/en/itineraries/5-days-in-rio/', '2026-12-27T00:00:00.000Z'],
  ['/es/itinerarios/5-dias-en-rio/', '2026-12-27T00:00:00.000Z'],
]);


// Links de afiliado no corpo do guia são gravados em Markdown puro,
// porque o /publicar bloqueia HTML/JSX no artigo. O metadado viaja no
// título do link Markdown:
// [texto](url "dicasrio-afiliado|parceiro|inline|item")
// Aqui ele volta a ser atributo HTML de verdade: rel sponsored,
// nova guia e data-* para o GA4 medir affiliate_click com placement.
// Como rede de segurança, URL conhecida de afiliado sem título também
// recebe sponsored/data-*, para uma edição/retradução não apagar a marca.
//
// Astro 7 renderiza Markdown/MDX com o processador Sätteri, não com
// remark/rehype: `markdown.rehypePlugins` exige o pacote
// @astrojs/markdown-remark (não instalado) e derruba o build na
// validação da config. Por isso o plugin é um hastPlugin do Sätteri:
// objeto com visitor filtrado em <a>, mutação só via ctx.setProperty
// (o node é somente leitura; atribuir direto é descartado).
function pluginLinksAfiliados() {
  const parceiros = new Set(['getyourguide', 'awin', 'mercadolivre', 'amazon', 'outro']);
  const inferirParceiro = (href) => {
    try {
      const url = new URL(href);
      const host = url.hostname.toLowerCase();
      if (host.endsWith('getyourguide.com') && url.searchParams.has('partner_id')) return 'getyourguide';
      if (host === 'awin1.com' && url.searchParams.has('awinaffid')) return 'awin';
      if (host === 'meli.la' || host.endsWith('mercadolivre.com.br')) return 'mercadolivre';
      if ((host === 'amazon.com.br' || host === 'amazon.com') && url.searchParams.has('tag')) return 'amazon';
    } catch {}
    return '';
  };
  return {
    name: 'dicasrio-links-afiliados',
    element: {
      filter: ['a'],
      visit(node, ctx) {
        const propriedades = node.properties || {};
        const titulo = String(propriedades.title || '');
        let parceiro = '';
        let posicao = 'inline';
        let item = '';
        if (titulo.startsWith('dicasrio-afiliado|')) {
          const partes = titulo.split('|');
          parceiro = parceiros.has(partes[1]) ? partes[1] : 'outro';
          posicao = /^[a-z-]+$/.test(partes[2] || '') ? partes[2] : 'inline';
          item = partes.slice(3).join(' ').slice(0, 100);
        } else {
          parceiro = inferirParceiro(String(propriedades.href || ''));
        }
        if (!parceiro) return;
        if (titulo.startsWith('dicasrio-afiliado|')) {
          ctx.setProperty(node, 'title', null);
        }
        ctx.setProperty(node, 'target', '_blank');
        ctx.setProperty(node, 'rel', 'noopener noreferrer sponsored');
        ctx.setProperty(node, 'dataAfiliado', 'true');
        ctx.setProperty(node, 'dataParceiro', parceiro);
        ctx.setProperty(node, 'dataPosicao', posicao);
        if (item) ctx.setProperty(node, 'dataItem', item);
      },
    },
  };
}

export default defineConfig({
  site: 'https://dicasrio.com.br',
  i18n: {
    defaultLocale: 'pt',
    locales: ['pt', 'en', 'es', 'fr', 'ja', 'zh'],
    routing: {
      prefixDefaultLocale: false,
    },
  },
  // Slugs por idioma: endereços estrangeiros antigos do Jardim
  // Botânico, do Parque Lage e do Arpoador redirecionam para o
  // slug de cada idioma.
  redirects: {
    '/en/jardim-botanico-rio-de-janeiro': '/en/rio-botanical-garden-tickets-hours/',
    '/es/jardim-botanico-rio-de-janeiro': '/es/jardin-botanico-rio-de-janeiro-entrada-horario/',
    '/fr/jardim-botanico-rio-de-janeiro': '/fr/jardin-botanique-rio-billet-horaires/',
    '/ja/jardim-botanico-rio-de-janeiro': '/ja/rio-shokubutsuen-nyuenryo-jikan/',
    '/zh/jardim-botanico-rio-de-janeiro': '/zh/liyue-zhiwuyuan-menpiao/',
    '/en/parque-lage': '/en/parque-lage-rio-free-entry-opening-hours/',
    '/es/parque-lage': '/es/parque-lage-rio-entrada-gratis-horario/',
    '/fr/parque-lage': '/fr/parque-lage-rio-entree-gratuite-horaires/',
    '/ja/parque-lage': '/ja/parque-lage-rio-free-entry-hours/',
    '/zh/parque-lage': '/zh/parque-lage-rio-free-entry-hours/',
    '/en/arpoador-rio-por-do-sol': '/en/arpoador-rio-sunset/',
    '/es/arpoador-rio-por-do-sol': '/es/arpoador-rio-atardecer/',
    '/fr/arpoador-rio-por-do-sol': '/fr/arpoador-rio-coucher-soleil/',
    '/ja/arpoador-rio-por-do-sol': '/ja/arpoador-rio-sunset/',
    '/zh/arpoador-rio-por-do-sol': '/zh/arpoador-rio-sunset/',
  },
  markdown: {
    processor: satteri({ hastPlugins: [pluginLinksAfiliados()] }),
  },
  vite: {
    plugins: [tailwindcss()],
  },
  integrations: [
    mdx(),
    sitemap({
      filter: (page) =>
        !page.includes('/admin') &&
        !page.includes('/publicar'),
      // Data de atualização de cada guia no sitemap (lastmod).
      serialize(item) {
        const caminho = new URL(item.url).pathname;
        const semIdioma = caminho.replace(/^\/(en|es|fr|ja|zh)(?=\/|$)/, '') || '/';
        const data =
          datasDosRoteiros.get(caminho) ||
          datasDosGuias.get(caminho) ||
          (paginasDeListagem.has(semIdioma) ? dataMaisRecente : undefined);
        if (data) {
          item.lastmod = data;
        }
        const entrada = guiaPorCaminho.get(caminho);
        if (entrada) {
          item.links = Object.entries(entrada).map(([idioma, slug]) => ({
            lang: hreflangPorIdioma[idioma],
            url:
              'https://dicasrio.com.br' +
              (idioma === 'pt' ? `/${slug}/` : `/${idioma}/${slug}/`),
          }));
        }
        return item;
      },
      i18n: {
        defaultLocale: 'pt',
        locales: {
          pt: 'pt-BR',
          en: 'en-US',
          es: 'es-ES',
          fr: 'fr-FR',
          ja: 'ja-JP',
          zh: 'zh-CN',
        },
      },
    }),
  ],
});