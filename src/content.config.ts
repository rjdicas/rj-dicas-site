import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// Aceita string vazia como "sem valor" para URLs opcionais.
// Definido como um schema pronto, não como função,
// para evitar o `() =>` que estava travando o build.
const optionalUrl = z.preprocess((val) => {
  if (typeof val === 'string' && val.trim() === '') return undefined;
  return val;
}, z.string().url().optional());

// Região: aceita o formato antigo (uma região em texto, ex.: "zona-sul")
// e o novo (lista, ex.: ["zona-sul", "centro"]). Sem região vira lista
// vazia. Assim os guias já publicados continuam válidos sem reeditar.
const regiaoSchema = z.preprocess((val) => {
  if (val === undefined || val === null || val === '') return [];
  if (typeof val === 'string') return [val];
  return val;
}, z.array(z.enum([
  'zona-sul',
  'centro',
  'barra-zona-oeste',
  'zona-norte',
  'arredores',
  'regiao-serrana',
  'regiao-dos-lagos',
  'baixada-fluminense',
  'costa-verde',
])).default([]));

const dicas = defineCollection({
  loader: glob({
    pattern: '**/*.{md,mdx}',
    base: './src/content/dicas',
  }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(),
      pubDate: z.coerce.date(),
      updatedDate: z.coerce.date().optional(),
      author: z.string().optional(),
      destaque: z.boolean().default(false),
      // Guias do "Combine com esse passeio", escolhidos no /publicar.
      // Sem nada aqui, a seção não aparece.
      relacionadas: z.array(z.string()).optional(),
      cover: image().optional(),
      coverAlt: z.string().optional(),
      coverCredit: z.string().optional(),
      // Opcional e múltipla: pode marcar nenhuma, uma ou várias regiões.
      regiao: regiaoSchema,
      // Opcional: um bairro, vários separados por vírgula, ou nenhum.
      bairro: z.string().optional(),
      gratuito: z.boolean().default(false),
      pertoMetro: z.boolean().default(false),
      diaDeChuva: z.boolean().default(false),
      comCriancas: z.boolean().default(false),
      porDoSol: z.boolean().default(false),
      // Categorias de estilo do filtro (opcional, múltipla):
      // marcadas no /publicar e iguais nos 6 idiomas.
      estilos: z
        .array(z.enum(['praia', 'noite', 'cultura', 'natureza']))
        .default([]),
      // Acessibilidade do lugar (opcional, múltipla): marcada no
      // /publicar só com informação confirmada na fonte oficial.
      acessibilidade: z
        .array(
          z.enum(['cadeirantes', 'banheiro', 'piso-tatil', 'libras', 'meia-pcd'])
        )
        .optional(),
      servico: z.object({
        endereco: z.string(),
        horario: z.string(),
        ingresso: z.string(),
        transporte: z.string(),
        mapsUrl: optionalUrl,
      }),
      reelUrl: optionalUrl,
      // Guia sem bloco de Instagram: no computador, os cards de
      // afiliados compactos ocupam esse espaço na lateral.
      semInstagram: z.boolean().optional(),
      // Local do card de clima (opcional): sem isto, vale o mapa
      // de coordenadas por slug em src/data/clima-locais.ts.
      clima: z
        .object({ lat: z.number(), lng: z.number(), nome: z.string() })
        .optional(),
      // Evento com data marcada (opcional): preenchidos no /publicar,
      // fazem o guia ganhar o selo de evento do Google (schema Event).
      // Sem os dois campos, o guia é um lugar comum, como sempre foi.
      eventoInicio: z.preprocess((val) => {
        if (typeof val === 'string' && val.trim() === '') return undefined;
        return val;
      }, z.coerce.date().optional()),
      eventoFim: z.preprocess((val) => {
        if (typeof val === 'string' && val.trim() === '') return undefined;
        return val;
      }, z.coerce.date().optional()),
      afiliados: z
        .array(
          z.object({
            texto: z.string(),
            url: z.string().url(),
            parceiro: z
              .enum(['getyourguide', 'awin', 'mercadolivre', 'amazon', 'outro'])
              .optional(),
            // Foto e descrição do cartão de afiliado (preenchidas no /publicar).
            // Sem estas linhas o Astro descarta os campos e o cartão
            // aparece só com nome e botão.
            imagem: z.string().optional(),
            descricao: z.string().optional(),
          })
        )
        .optional(),
    }),
});

export const collections = { dicas };
