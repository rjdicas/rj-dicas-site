import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const dicas = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/dicas' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(),
      pubDate: z.coerce.date(),
      cover: image().optional(),
      coverAlt: z.string().optional(),
      coverCredit: z.string().optional(),
      regiao: z.enum([
        'zona-sul',
        'centro',
        'barra-zona-oeste',
        'zona-norte',
        'arredores',
      ]),
      bairro: z.string(),
      gratuito: z.boolean().default(false),
      pertoMetro: z.boolean().default(false),
      diaDeChuva: z.boolean().default(false),
      comCriancas: z.boolean().default(false),
      porDoSol: z.boolean().default(false),
      servico: z.object({
        endereco: z.string(),
        horario: z.string(),
        ingresso: z.string(),
        transporte: z.string(),
        mapsUrl: z.string().url(),
      }),
      reelUrl: z.string().url().optional(),
      afiliados: z
        .array(
          z.object({
            texto: z.string(),
            url: z.string().url(),
            parceiro: z
              .enum(['getyourguide', 'awin', 'mercadolivre', 'amazon', 'outro'])
              .optional(),
          })
        )
        .optional(),
    }),
});

export const collections = { dicas };