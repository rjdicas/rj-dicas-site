import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const dicas = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/dicas' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    regiao: z.enum([
      'zona-sul',
      'centro',
      'barra-zona-oeste',
      'zona-norte',
      'arredores',
    ]),
    bairro: z.string(),
    gratuito: z.boolean().default(false),
    servico: z.object({
      endereco: z.string(),
      horario: z.string(),
      ingresso: z.string(),
      transporte: z.string(),
      mapsUrl: z.string().url(),
    }),
    reelUrl: z.string().url().optional(),
  }),
});

export const collections = { dicas };