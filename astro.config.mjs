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
      const cabecalho = texto.split(/^---[ \t]*$/m)[1] || '';
      const lerData = (chave) => {
        const m = cabecalho.match(
          new RegExp('^' + chave + ':\\s*"?([^"\\n]+)"?\\s*$', 'm')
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


export default defineConfig({
  site: 'https://dicasrio.com.br',
  i18n: {
    defaultLocale: 'pt',
    locales: ['pt', 'en', 'es', 'fr', 'ja', 'zh'],
    routing: {
      prefixDefaultLocale: false,
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
  integrations: [
    mdx(),
    sitemap({
      filter: (page) => !page.includes('/admin') && !page.includes('/publicar'),
      // Data de atualização de cada guia no sitemap (lastmod).
      serialize(item) {
        const caminho = new URL(item.url).pathname;
        const data = datasDosGuias.get(caminho);
        if (data) {
          item.lastmod = data;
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