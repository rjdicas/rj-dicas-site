// Coordenadas do lugar de cada guia, para o card de clima mostrar a
// temperatura do próprio lugar — nunca uma média genérica da cidade
// apresentada como se fosse do local. Guia temático ou de vários
// lugares usa um ponto central honesto, nomeado como a cidade.
// Chave: slug em português (canônico). Guia novo sem entrada aqui
// usa o centro do Rio, e pode declarar `clima:` no frontmatter.
export interface LocalClima {
  lat: number;
  lng: number;
  nome: string;
}

const RIO: LocalClima = { lat: -22.9068, lng: -43.1729, nome: 'Rio de Janeiro' };

export const LOCAIS_CLIMA: Record<string, LocalClima> = {
  'aquario-rio': { lat: -22.893, lng: -43.192, nome: 'AquaRio' },
  'arpoador-rio-por-do-sol': { lat: -22.988, lng: -43.191, nome: 'Arpoador' },
  'arraial-do-cabo': { lat: -22.966, lng: -42.027, nome: 'Arraial do Cabo' },
  'arvore-de-natal-enseada-de-botafogo-2026': { lat: -22.945, lng: -43.176, nome: 'Enseada de Botafogo' },
  'arvore-de-natal-lagoa-rodrigo-de-freitas-2026': { lat: -22.968, lng: -43.21, nome: 'Lagoa Rodrigo de Freitas' },
  'barra-da-tijuca-em-1-dia': { lat: -23.0, lng: -43.365, nome: 'Barra da Tijuca' },
  'biblioteca-nacional-rio-visita-orientada': { lat: -22.91, lng: -43.175, nome: 'Cinelândia' },
  'buzios-2-ou-3-dias': { lat: -22.747, lng: -41.882, nome: 'Búzios' },
  'carnaval-2027-rio-de-janeiro': { lat: -22.911, lng: -43.197, nome: 'Sapucaí' },
  'ccbb-rio': { lat: -22.901, lng: -43.176, nome: 'Centro' },
  'confeitaria-colombo-rio': { lat: -22.904, lng: -43.178, nome: 'Centro' },
  copacabana: { lat: -22.971, lng: -43.182, nome: 'Copacabana' },
  'cristo-redentor': { lat: -22.952, lng: -43.211, nome: 'Corcovado' },
  'escadaria-selaron': { lat: -22.915, lng: -43.179, nome: 'Lapa' },
  'floresta-da-tijuca': { lat: -22.958, lng: -43.277, nome: 'Floresta da Tijuca' },
  'forte-de-copacabana': { lat: -22.987, lng: -43.189, nome: 'Forte de Copacabana' },
  'guapimirim-paraiso-escondido-75km-rio': { lat: -22.536, lng: -42.985, nome: 'Guapimirim' },
  'ilha-da-gigoia': { lat: -23.003, lng: -43.315, nome: 'Ilha da Gigóia' },
  'ilha-de-paqueta': { lat: -22.758, lng: -43.11, nome: 'Paquetá' },
  'ilha-grande': { lat: -23.15, lng: -44.17, nome: 'Ilha Grande' },
  ipanema: { lat: -22.984, lng: -43.204, nome: 'Ipanema' },
  'jardim-botanico-rio-de-janeiro': { lat: -22.968, lng: -43.223, nome: 'Jardim Botânico' },
  'lagoa-rodrigo-de-freitas': { lat: -22.968, lng: -43.21, nome: 'Lagoa Rodrigo de Freitas' },
  'lapa-rio': { lat: -22.913, lng: -43.18, nome: 'Lapa' },
  'mac-niteroi': { lat: -22.907, lng: -43.126, nome: 'MAC Niterói' },
  maracana: { lat: -22.912, lng: -43.23, nome: 'Maracanã' },
  'miguel-pereira-fim-de-semana': { lat: -22.455, lng: -43.468, nome: 'Miguel Pereira' },
  'mureta-da-urca': { lat: -22.947, lng: -43.169, nome: 'Urca' },
  'museu-do-amanha': { lat: -22.894, lng: -43.18, nome: 'Praça Mauá' },
  'museu-do-pontal-barra-tesouro-escondido': { lat: -22.998, lng: -43.37, nome: 'Barra da Tijuca' },
  'museu-nacional-belas-artes-rio': { lat: -22.909, lng: -43.175, nome: 'Cinelândia' },
  'pao-de-acucar': { lat: -22.949, lng: -43.154, nome: 'Pão de Açúcar' },
  paraty: { lat: -23.217, lng: -44.713, nome: 'Paraty' },
  'parque-das-ruinas': { lat: -22.921, lng: -43.187, nome: 'Santa Teresa' },
  'parque-lage': { lat: -22.96, lng: -43.212, nome: 'Parque Lage' },
  'parque-natural-nova-iguacu': { lat: -22.768, lng: -43.46, nome: 'Nova Iguaçu' },
  petropolis: { lat: -22.51, lng: -43.178, nome: 'Petrópolis' },
  'pista-claudio-coutinho-urca': { lat: -22.945, lng: -43.165, nome: 'Urca' },
  'praia-vermelha-rio-urca': { lat: -22.955, lng: -43.165, nome: 'Praia Vermelha' },
  'primeira-vez-no-rio-aeroporto-chegada': { lat: -22.81, lng: -43.25, nome: 'Galeão' },
  'quebra-mar-barra-da-tijuca': { lat: -23.011, lng: -43.307, nome: 'Quebra-Mar' },
  'quinta-da-boa-vista': { lat: -22.905, lng: -43.224, nome: 'Quinta da Boa Vista' },
  'real-gabinete-portugues-de-leitura': { lat: -22.906, lng: -43.181, nome: 'Centro' },
  'reveillon-alem-de-copacabana': { lat: -22.971, lng: -43.182, nome: 'Copacabana' },
  'reveillon-de-copacabana': { lat: -22.971, lng: -43.182, nome: 'Copacabana' },
  'santa-teresa': { lat: -22.921, lng: -43.187, nome: 'Santa Teresa' },
  'theatro-municipal-rio-visita-guiada': { lat: -22.909, lng: -43.176, nome: 'Cinelândia' },
  'xerem-cachoeira-zeca-pagodinho': { lat: -22.588, lng: -43.308, nome: 'Xerém' },
};

export function localClimaDe(slugCanonico: string): LocalClima {
  return LOCAIS_CLIMA[slugCanonico] ?? RIO;
}
