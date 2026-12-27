// Cards dos roteiros publicados (PT/EN/ES), ordenados por duração
// (do mais curto ao mais longo). Fonte única usada pelo hub de
// roteiros e pelo bloco de roteiros da home: para adicionar um
// roteiro novo, basta incluir um item nas três listas, na posição
// da duração.
export interface CardRoteiro {
  duracao: number;
  title: string;
  desc: string;
  days: string[];
  pills: string[];
  cta: string;
  href: string;
  img: string;
  alt: string;
}

export function cardsRoteiros(lang: 'pt' | 'en' | 'es'): CardRoteiro[] {
  return lang === 'es' ? [
  {
    duracao: 1,
    title: 'Los lugares turísticos más famosos de Río en 1 día',
    desc: '¿Solo un día en Río? La ruta clásica de las postales en un orden que fluye, con mapa, horarios, desplazamientos y noche para cerrar.',
    days: ['Día 1 — Cristo > Ipanema > Copacabana > Pan de Azúcar > noche'],
    pills: ['1 día', 'Postales clásicas', 'Ritmo moderado', 'Con mapa'],
    cta: 'Abrir el itinerario de 1 día',
    href: '/es/itinerarios/1-dia-en-rio/',
    img: '/roteiros/capa-roteiro-1-dia.jpg?v=pao1',
    alt: 'Mosaico con el Cristo Redentor, Ipanema, Copacabana y el Pan de Azúcar',
  },
  {
    duracao: 1,
    title: '1 día en Río con R$ 100 para 2 personas',
    desc: 'Un viernes entero a pie por el Centro, la Lapa y Santa Teresa, solo con atracciones gratuitas: metro, almuerzo sencillo y miradores sin pagar entrada.',
    days: ['Biblioteca Nacional > MNBA > Arcos de Lapa > Selarón > Chácara do Céu > Parque Glória Maria'],
    pills: ['1 día', 'R$ 100 para 2', 'Viernes', 'Con mapa'],
    cta: 'Abrir el itinerario de R$ 100',
    href: '/es/itinerarios/1-dia-en-rio-con-100-reales-para-2/',
    img: '/roteiros/capa-roteiro-100-reais.jpg',
    alt: 'Mosaico con el Parque Glória Maria, la Biblioteca Nacional, la Escalera Selarón y el MNBA',
  },
  {
    duracao: 2,
    title: 'Fin de semana en Río de Janeiro: itinerario de 2 días',
    desc: 'Los lugares más famosos en un solo fin de semana, sin cruzar la ciudad: Cristo, Lagoa, Ipanema y Arpoador el sábado; Urca, Praia Vermelha, Pan de Azúcar y Mureta el domingo.',
    days: [
      'Día 1 — Cristo > Lagoa > Ipanema > Arpoador > noche en Copacabana',
      'Día 2 — Pista de la Urca > Praia Vermelha > Pan de Azúcar > Mureta > noche',
    ],
    pills: ['2 días', 'Fin de semana', 'Ritmo moderado', 'Con mapa'],
    cta: 'Abrir el itinerario de fin de semana',
    href: '/es/itinerarios/fin-de-semana-en-rio/',
    img: '/roteiros/capa-roteiro-fim-de-semana.jpg?v=texto-meio1',
    alt: 'Mosaico con el Cristo Redentor, Arpoador, el Pan de Azúcar y la Mureta da Urca',
  },
  {
    duracao: 3,
    title: 'Itinerario de 3 días en Río de Janeiro (primera vez)',
    desc: 'Los clásicos sin prisa, una zona por vez, con mapa, desplazamientos entre paradas, plan B de lluvia y lista de control guardada en tu dispositivo.',
    days: [
      'Día 1 — Cristo, Lagoa, Ipanema y Arpoador al atardecer',
      'Día 2 — Pista Cláudio Coutinho, Praia Vermelha, Pan de Azúcar y Mureta da Urca',
      'Día 3 — Real Gabinete, Colombo, Cinelândia, Escalera Selarón y Santa Teresa',
    ],
    pills: ['3 días', 'Primera vez', 'Ritmo tranquilo', 'Con mapa'],
    cta: 'Abrir el itinerario de 3 días',
    href: '/es/itinerarios/3-dias-en-rio-primera-vez/',
    img: '/roteiros/capa-roteiro-3-dias.jpg?v=texto-meio1',
    alt: 'Mosaico con el Cristo Redentor, el Pan de Azúcar, la Escalera Selarón y la Confeitaria Colombo',
  },
  {
    duracao: 5,
    title: 'Itinerario de 5 días en Río de Janeiro (primera vez)',
    desc: 'Los clásicos sin correr: playas y miradores, Centro histórico, Jardín Botánico y Leblon, Maracaná y Feira de São Cristóvão, un día por zona.',
    days: [
      'Día 1 — Cristo > Lagoa > Ipanema > Arpoador > noche en Copacabana',
      'Día 2 — Sendero de Urca > Praia Vermelha > Pan de Azúcar > Mureta > noche',
      'Día 3 — Real Gabinete > Colombo > Cinelândia > Selarón > Santa Teresa > noche',
      'Día 4 — Jardín Botánico > Parque Lage > Leblon > Mirante do Leblon > noche',
      'Día 5 — Maracaná > Quinta da Boa Vista > BioParque > Feira de São Cristóvão > noche',
    ],
    pills: ['5 días', 'Primera vez', 'Ritmo tranquilo', 'Con mapa'],
    cta: 'Abrir el itinerario de 5 días',
    href: '/es/itinerarios/5-dias-en-rio/',
    img: '/roteiros/capa-roteiro-5-dias.jpg',
    alt: 'Mosaico con el Cristo Redentor, el Pan de Azúcar, el Jardín Botánico y el Maracaná',
  },
] : lang === 'en' ? [
  {
    duracao: 1,
    title: "Rio's most famous sights in 1 day",
    desc: 'Only one day in Rio? The classic postcard route in an order that flows, with map, times, transport and a night out to finish.',
    days: [
      'Day 1 — Christ > Ipanema > Copacabana > Sugarloaf > night out',
    ],
    pills: ['1 day', 'Classic sights', 'Moderate pace', 'Map included'],
    cta: 'Open the 1-day itinerary',
    href: '/en/itineraries/1-day-in-rio/',
    img: '/roteiros/capa-roteiro-1-dia.jpg?v=pao1',
    alt: 'Mosaic with Christ the Redeemer, Ipanema, Copacabana and Sugarloaf',
  },
  {
    duracao: 1,
    title: '1 day in Rio on R$ 100 for 2 people',
    desc: 'A whole Friday on foot through Centro, Lapa and Santa Teresa, free sights only: metro, a simple lunch and viewpoints with no entry fee.',
    days: ['National Library > MNBA > Lapa Arches > Selarón > Chácara do Céu > Parque Glória Maria'],
    pills: ['1 day', 'R$ 100 for 2', 'Friday', 'Map included'],
    cta: 'Open the R$ 100 itinerary',
    href: '/en/itineraries/1-day-in-rio-on-100-reais-for-2/',
    img: '/roteiros/capa-roteiro-100-reais.jpg',
    alt: 'Mosaic with Parque Glória Maria, the National Library, the Selarón Steps and the MNBA',
  },
  {
    duracao: 2,
    title: 'Weekend in Rio de Janeiro: 2-day itinerary',
    desc: 'The most famous sights in one weekend, without crossing the city: Christ, Lagoon, Ipanema and Arpoador on Saturday; Urca, Praia Vermelha, Sugarloaf and Mureta on Sunday.',
    days: [
      'Day 1 — Christ > Lagoon > Ipanema > Arpoador > night in Copacabana',
      'Day 2 — Urca trail > Praia Vermelha > Sugarloaf > Mureta > night out',
    ],
    pills: ['2 days', 'Weekend', 'Moderate pace', 'Map included'],
    cta: 'Open the weekend itinerary',
    href: '/en/itineraries/weekend-in-rio/',
    img: '/roteiros/capa-roteiro-fim-de-semana.jpg?v=texto-meio1',
    alt: 'Mosaic with Christ the Redeemer, Arpoador, Sugarloaf and Mureta da Urca',
  },
  {
    duracao: 3,
    title: '3 days in Rio de Janeiro for first-time visitors',
    desc: 'The classics without rushing, one area at a time, with map, transport between stops, rain plan B and a checklist saved on your device.',
    days: [
      'Day 1 — Christ, Ipanema, the Lagoon and Arpoador at sunset',
      'Day 2 — Cláudio Coutinho Trail, Praia Vermelha, Sugarloaf and Mureta da Urca',
      'Day 3 — Real Gabinete, Colombo, Cinelândia, Selarón and Santa Teresa',
    ],
    pills: ['3 days', 'First time', 'Moderate pace', 'Map included'],
    cta: 'Open the 3-day itinerary',
    href: '/en/itineraries/3-days-in-rio-first-time/',
    img: '/roteiros/capa-roteiro-3-dias.jpg?v=texto-meio1',
    alt: 'Mosaic with Christ the Redeemer, Sugarloaf, Selarón Steps and Confeitaria Colombo',
  },
  {
    duracao: 5,
    title: '5 days in Rio de Janeiro for first-time visitors',
    desc: 'The classics without rushing: beaches and viewpoints, the historic centre, Botanical Garden and Leblon, Maracanã and the São Cristóvão Fair — one area per day.',
    days: [
      'Day 1 — Christ > Lagoon > Ipanema > Arpoador > night in Copacabana',
      'Day 2 — Urca trail > Praia Vermelha > Sugarloaf > Mureta > night out',
      'Day 3 — Real Gabinete > Colombo > Cinelândia > Selarón > Santa Teresa > night out',
      'Day 4 — Botanical Garden > Parque Lage > Leblon > Mirante do Leblon > night out',
      'Day 5 — Maracanã > Quinta da Boa Vista > BioParque > São Cristóvão Fair > night out',
    ],
    pills: ['5 days', 'First time', 'Easy pace', 'Map included'],
    cta: 'Open the 5-day itinerary',
    href: '/en/itineraries/5-days-in-rio/',
    img: '/roteiros/capa-roteiro-5-dias.jpg',
    alt: 'Mosaic with Christ the Redeemer, Sugarloaf, the Botanical Garden and Maracanã',
  },
] : [
  {
    duracao: 1,
    title: 'Pontos turísticos mais famosos do Rio em 1 dia',
    desc: 'Só um dia no Rio? O roteiro clássico dos cartões-postais numa ordem que flui, com mapa, horários, deslocamentos e noite para fechar.',
    days: [
      'Dia 1 — Cristo > Ipanema > Copacabana > Pão de Açúcar > noite',
    ],
    pills: ['1 dia', 'Cartões-postais', 'Ritmo moderado', 'Com mapa'],
    cta: 'Abrir o roteiro de 1 dia',
    href: '/roteiros/1-dia-no-rio/',
    img: '/roteiros/capa-roteiro-1-dia.jpg?v=pao1',
    alt: 'Mosaico com Cristo Redentor, Ipanema, Copacabana e Pão de Açúcar',
  },
  {
    duracao: 1,
    title: '1 dia no Rio com R$ 100 para 2 pessoas',
    desc: 'Uma sexta-feira inteira a pé pelo Centro, Lapa e Santa Teresa, só com atrações gratuitas: metrô, almoço simples e mirantes sem pagar ingresso.',
    days: ['Biblioteca Nacional > MNBA > Arcos da Lapa > Selarón > Chácara do Céu > Parque Glória Maria'],
    pills: ['1 dia', 'R$ 100 para 2', 'Sexta-feira', 'Com mapa'],
    cta: 'Abrir o roteiro de R$ 100',
    href: '/roteiros/1-dia-no-rio-com-100-reais-para-2/',
    img: '/roteiros/capa-roteiro-100-reais.jpg',
    alt: 'Mosaico com Parque Glória Maria, Biblioteca Nacional, Escadaria Selarón e MNBA',
  },
  {
    duracao: 2,
    title: 'Fim de semana no Rio de Janeiro: roteiro de 2 dias',
    desc: 'Os pontos turísticos mais bombados num fim de semana só, sem atravessar a cidade: Cristo, Lagoa, Ipanema e Arpoador no sábado; Urca, Praia Vermelha, Pão de Açúcar e Mureta no domingo.',
    days: [
      'Dia 1 — Cristo > Lagoa > Ipanema > Arpoador > noite em Copacabana',
      'Dia 2 — Pista da Urca > Praia Vermelha > Pão de Açúcar > Mureta > noite',
    ],
    pills: ['2 dias', 'Fim de semana', 'Ritmo moderado', 'Com mapa'],
    cta: 'Abrir o roteiro de fim de semana',
    href: '/roteiros/fim-de-semana-no-rio/',
    img: '/roteiros/capa-roteiro-fim-de-semana.jpg?v=texto-meio1',
    alt: 'Mosaico com Cristo Redentor, Arpoador, Pão de Açúcar e Mureta da Urca',
  },
  {
    duracao: 3,
    title: 'Roteiro de 3 dias no Rio de Janeiro (primeira vez)',
    desc: 'Os clássicos sem pressa, uma região por vez, com mapa, deslocamento entre as paradas, plano B de chuva e checklist salva no seu aparelho.',
    days: [
      'Dia 1 — Cristo, Ipanema, Lagoa e Arpoador no pôr do sol',
      'Dia 2 — Pista Cláudio Coutinho, Praia Vermelha, Pão de Açúcar e Mureta da Urca',
      'Dia 3 — Real Gabinete, Colombo, Cinelândia, Escadaria Selarón e Santa Teresa',
    ],
    pills: ['3 dias', 'Primeira vez', 'Ritmo tranquilo', 'Com mapa'],
    cta: 'Abrir o roteiro de 3 dias',
    href: '/roteiros/3-dias-no-rio-primeira-vez/',
    img: '/roteiros/capa-roteiro-3-dias.jpg?v=texto-meio1',
    alt: 'Mosaico com Cristo Redentor, Pão de Açúcar, Escadaria Selarón e Confeitaria Colombo',
  },
  {
    duracao: 5,
    title: 'Roteiro de 5 dias no Rio de Janeiro (primeira vez)',
    desc: 'Os clássicos sem correria: praias e mirantes, Centro histórico, Jardim Botânico e Leblon, Maracanã e Feira de São Cristóvão — um dia por região.',
    days: [
      'Dia 1 — Cristo > Lagoa > Ipanema > Arpoador > noite em Copacabana',
      'Dia 2 — Pista da Urca > Praia Vermelha > Pão de Açúcar > Mureta > noite',
      'Dia 3 — Real Gabinete > Colombo > Cinelândia > Selarón > Santa Teresa > noite',
      'Dia 4 — Jardim Botânico > Parque Lage > Leblon > Mirante do Leblon > noite',
      'Dia 5 — Maracanã > Quinta da Boa Vista > BioParque > Feira de São Cristóvão > noite',
    ],
    pills: ['5 dias', 'Primeira vez', 'Ritmo tranquilo', 'Com mapa'],
    cta: 'Abrir o roteiro de 5 dias',
    href: '/roteiros/5-dias-no-rio/',
    img: '/roteiros/capa-roteiro-5-dias.jpg',
    alt: 'Mosaico com Cristo Redentor, Pão de Açúcar, Jardim Botânico e Maracanã',
  },
];
}
