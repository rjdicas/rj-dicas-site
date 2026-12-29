// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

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