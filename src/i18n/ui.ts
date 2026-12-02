export const LANGUAGES = {
  pt: 'PT',
  en: 'EN',
  es: 'ES',
  fr: 'FR',
} as const;

export type Lang = keyof typeof LANGUAGES;

export const DEFAULT_LANG: Lang = 'pt';

export const UI = {
  pt: {
    siteTagline: 'O seu guia do Rio de Janeiro',
    siteDescription: 'Guia prático do que fazer no Rio de Janeiro: roteiros, passeios gratuitos e dicas por bairro.',
    navHome: 'Início',
    navMediaKit: 'Mídia Kit',
    heroBadge: 'Dicas Rio • @rj.dicas',
    heroTitle: 'O que fazer no Rio hoje?',
    heroSubtitle: 'Busque por bairro, passeio ou filtre pelo estilo do seu rolé.',
    searchPlaceholder: 'Ex: Santa Teresa, mirante, museu...',
    noResults: 'Nenhuma dica encontrada com esse filtro.',
    updatedOn: 'Atualizado em',
    filters: {
      todos: 'Todos',
      gratis: 'Gratuitos',
      metro: 'Perto do Metrô',
      chuva: 'Dia de Chuva',
      criancas: 'Com Crianças',
      pordosol: 'Pôr do Sol',
      'zona-sul': 'Zona Sul',
      centro: 'Centro',
      'barra-zona-oeste': 'Barra & Oeste',
      'zona-norte': 'Zona Norte',
      arredores: 'Arredores',
    },
    badges: {
      free: 'Gratuito',
      metro: 'Perto do Metrô',
      sunset: 'Pôr do Sol',
    },
    service: {
      heading: 'Serviço Rápido',
      address: 'Endereço',
      hours: 'Horário',
      ticket: 'Ingresso',
      transport: 'Como chegar',
      mapsButton: 'Abrir rota no Google Maps',
    },
    reel: {
      fallbackTitle: 'Vídeo do passeio no Instagram',
      openApp: 'Abrir vídeo no app do Instagram ↗',
    },
    related: {
      eyebrow: 'Roteiro pela região',
      heading: 'Combine com este passeio',
    },
    footerSubtitle: 'Roteiros, passeios gratuitos e dicas por bairro',
    footerMediaKit: 'Anuncie / Mídia Kit',
  },
  en: {
    siteTagline: 'Your Rio de Janeiro Travel Guide',
    siteDescription: 'Practical guide on what to do in Rio de Janeiro: itineraries, free attractions, and neighborhood tips.',
    navHome: 'Home',
    navMediaKit: 'Media Kit',
    heroBadge: 'Dicas Rio • @rj.dicas',
    heroTitle: 'What to do in Rio today?',
    heroSubtitle: 'Search by neighborhood, attraction, or filter by your travel style.',
    searchPlaceholder: 'E.g., Santa Teresa, viewpoint, museum...',
    noResults: 'No tips found with this filter.',
    updatedOn: 'Updated on',
    filters: {
      todos: 'All',
      gratis: 'Free',
      metro: 'Near Metro',
      chuva: 'Rainy Day',
      criancas: 'With Kids',
      pordosol: 'Sunset',
      'zona-sul': 'South Zone',
      centro: 'Downtown',
      'barra-zona-oeste': 'Barra & West',
      'zona-norte': 'North Zone',
      arredores: 'Day Trips',
    },
    badges: {
      free: 'Free',
      metro: 'Near Metro',
      sunset: 'Sunset',
    },
    service: {
      heading: 'Quick Info',
      address: 'Address',
      hours: 'Opening Hours',
      ticket: 'Admission',
      transport: 'How to get there',
      mapsButton: 'Open route on Google Maps',
    },
    reel: {
      fallbackTitle: 'Instagram Reel video',
      openApp: 'Watch video on Instagram ↗',
    },
    related: {
      eyebrow: 'Nearby itinerary',
      heading: 'Combine with this tour',
    },
    footerSubtitle: 'Itineraries, free tours, and local tips by neighborhood',
    footerMediaKit: 'Advertise / Media Kit',
  },
  es: {
    siteTagline: 'Tu guía de Río de Janeiro',
    siteDescription: 'Guía práctica de qué hacer en Río de Janeiro: itinerarios, paseos gratuitos y consejos por barrio.',
    navHome: 'Inicio',
    navMediaKit: 'Media Kit',
    heroBadge: 'Dicas Rio • @rj.dicas',
    heroTitle: '¿Qué hacer en Río hoy?',
    heroSubtitle: 'Busca por barrio, paseo o filtra según el estilo de tu plan.',
    searchPlaceholder: 'Ej.: Santa Teresa, mirador, museo...',
    noResults: 'No se encontraron consejos con este filtro.',
    updatedOn: 'Actualizado el',
    filters: {
      todos: 'Todos',
      gratis: 'Gratuitos',
      metro: 'Cerca del Metro',
      chuva: 'Día de Lluvia',
      criancas: 'Con Niños',
      pordosol: 'Atardecer',
      'zona-sul': 'Zona Sur',
      centro: 'Centro',
      'barra-zona-oeste': 'Barra y Oeste',
      'zona-norte': 'Zona Norte',
      arredores: 'Alrededores',
    },
    badges: {
      free: 'Gratuito',
      metro: 'Cerca del Metro',
      sunset: 'Atardecer',
    },
    service: {
      heading: 'Información Rápida',
      address: 'Dirección',
      hours: 'Horario',
      ticket: 'Entrada',
      transport: 'Cómo llegar',
      mapsButton: 'Abrir ruta en Google Maps',
    },
    reel: {
      fallbackTitle: 'Video del paseo en Instagram',
      openApp: 'Ver video en Instagram ↗',
    },
    related: {
      eyebrow: 'Ruta por la zona',
      heading: 'Combina con este paseo',
    },
    footerSubtitle: 'Itinerarios, paseos gratuitos y consejos por barrio',
    footerMediaKit: 'Anúnciate / Media Kit',
  },
  fr: {
    siteTagline: 'Votre guide de Rio de Janeiro',
    siteDescription: 'Guide pratique des activités à Rio de Janeiro : itinéraires, visites gratuites et conseils par quartier.',
    navHome: 'Accueil',
    navMediaKit: 'Kit Média',
    heroBadge: 'Dicas Rio • @rj.dicas',
    heroTitle: 'Que faire à Rio aujourd’hui ?',
    heroSubtitle: 'Recherchez par quartier, visite ou filtrez selon vos envies.',
    searchPlaceholder: 'Ex : Santa Teresa, belvédère, musée...',
    noResults: 'Aucun conseil trouvé avec ce filtre.',
    updatedOn: 'Mis à jour le',
    filters: {
      todos: 'Tous',
      gratis: 'Gratuit',
      metro: 'Près du Métro',
      chuva: 'Jour de Pluie',
      criancas: 'En Famille',
      pordosol: 'Coucher de Soleil',
      'zona-sul': 'Zone Sud',
      centro: 'Centre',
      'barra-zona-oeste': 'Barra & Ouest',
      'zona-norte': 'Zone Nord',
      arredores: 'Alentours',
    },
    badges: {
      free: 'Gratuit',
      metro: 'Près du Métro',
      sunset: 'Coucher de Soleil',
    },
    service: {
      heading: 'Infos Pratiques',
      address: 'Adresse',
      hours: 'Horaires',
      ticket: 'Tarif',
      transport: 'Accès',
      mapsButton: 'Voir l’itinéraire sur Google Maps',
    },
    reel: {
      fallbackTitle: 'Vidéo de la visite sur Instagram',
      openApp: 'Voir la vidéo sur Instagram ↗',
    },
    related: {
      eyebrow: 'Idées à proximité',
      heading: 'À combiner avec cette visite',
    },
    footerSubtitle: 'Itinéraires, visites gratuites et bons plans par quartier',
    footerMediaKit: 'Annonceurs / Kit Média',
  },
} as const;

export function getLangFromUrl(url: URL): Lang {
  const [, firstSegment] = url.pathname.split('/');
  if (firstSegment in LANGUAGES) {
    return firstSegment as Lang;
  }
  return DEFAULT_LANG;
}

export function getLocalizedPath(path: string, targetLang: Lang): string {
  const cleanPath = path.replace(/^\/(pt|en|es|fr)(\/|$)/, '/');
  const normalized = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;
  if (targetLang === DEFAULT_LANG) {
    return normalized;
  }
  return normalized === '/' ? `/${targetLang}` : `/${targetLang}${normalized}`;
}