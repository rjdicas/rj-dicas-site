export const LANGUAGES = {
  pt: 'PT',
  en: 'EN',
  es: 'ES',
  fr: 'FR',
  ja: 'JA',
  zh: 'ZH',
} as const;

export type Lang = keyof typeof LANGUAGES;
export const DEFAULT_LANG: Lang = 'pt';

export function getLangFromUrl(url: URL): Lang {
  const [, firstSegment] = url.pathname.split('/');
  if (firstSegment && firstSegment in LANGUAGES) {
    return firstSegment as Lang;
  }
  return DEFAULT_LANG;
}

export function getLocalizedPath(pathname: string, targetLang: Lang): string {
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length > 0 && segments[0] in LANGUAGES) {
    segments.shift();
  }
  const cleanPath = '/' + segments.join('/');
  if (targetLang === DEFAULT_LANG) {
    return cleanPath === '/' ? '/' : cleanPath;
  }
  return cleanPath === '/' ? `/${targetLang}` : `/${targetLang}${cleanPath}`;
}

export const UI: Record<Lang, any> = {
  pt: {
    siteDescription: 'Guia prático do que fazer no Rio de Janeiro: roteiros, passeios gratuitos e dicas por bairro.',
    siteTagline: 'O seu guia prático do Rio de Janeiro',
    navHome: 'Início',
    navMediaKit: 'Mídia Kit',
    footerSubtitle: 'Roteiros, passeios gratuitos e dicas por bairro',
    footerMediaKit: 'Anuncie / Mídia Kit',
    heroEyebrow: 'Guia Prático do Rio',
    heroHeading: 'O que fazer no Rio de Janeiro hoje?',
    heroSubheading: 'Roteiros diretos ao ponto com endereço, horário, preço e como chegar de metrô ou VLT.',
    searchPlaceholder: 'Buscar por bairro, museu, praia, mirante...',
    filters: {
      all: 'Todos',
      free: 'Gratuito',
      metro: 'Perto do Metrô',
      rain: 'Dia de Chuva',
      kids: 'Com Crianças',
      sunset: 'Pôr do Sol',
      clear: 'Limpar filtros',
      empty: 'Nenhum passeio encontrado com esses filtros.',
    },
    regions: {
      all: 'Todas as regiões',
      'zona-sul': 'Zona Sul',
      centro: 'Centro',
      'barra-zona-oeste': 'Barra & Zona Oeste',
      'zona-norte': 'Zona Norte',
      arredores: 'Arredores (Niterói / Serra)',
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
      openApp: 'Ver vídeo completo no Instagram ↗',
    },
    related: {
      eyebrow: 'Aproveite a região',
      heading: 'Combine com este passeio',
    },
  },
  en: {
    siteDescription: 'Practical travel guide to Rio de Janeiro: itineraries, free attractions, and neighborhood tips.',
    siteTagline: 'Your practical guide to Rio de Janeiro',
    navHome: 'Home',
    navMediaKit: 'Media Kit',
    footerSubtitle: 'Itineraries, free tours, and neighborhood tips',
    footerMediaKit: 'Advertise / Media Kit',
    heroEyebrow: 'Rio Travel Guide',
    heroHeading: 'What to do in Rio de Janeiro today?',
    heroSubheading: 'Straight-to-the-point guides with address, opening hours, ticket prices, and subway/tram directions.',
    searchPlaceholder: 'Search by neighborhood, museum, beach, viewpoint...',
    filters: {
      all: 'All',
      free: 'Free',
      metro: 'Near Subway',
      rain: 'Rainy Day',
      kids: 'With Kids',
      sunset: 'Sunset',
      clear: 'Clear filters',
      empty: 'No attractions found with these filters.',
    },
    regions: {
      all: 'All regions',
      'zona-sul': 'South Zone (Zona Sul)',
      centro: 'Downtown (Centro)',
      'barra-zona-oeste': 'Barra & West Zone',
      'zona-norte': 'North Zone',
      arredores: 'Surroundings (Niterói / Mountains)',
    },
    badges: {
      free: 'Free',
      metro: 'Near Subway',
      sunset: 'Sunset',
    },
    service: {
      heading: 'Quick Info',
      address: 'Address',
      hours: 'Hours',
      ticket: 'Admission',
      transport: 'How to get there',
      mapsButton: 'Open route in Google Maps',
    },
    reel: {
      fallbackTitle: 'Tour video on Instagram',
      openApp: 'Watch full video on Instagram ↗',
    },
    related: {
      eyebrow: 'Explore nearby',
      heading: 'Combine with this visit',
    },
  },
  es: {
    siteDescription: 'Guía práctica de qué hacer en Río de Janeiro: itinerarios, paseos gratuitos y consejos por barrio.',
    siteTagline: 'Tu guía práctica de Río de Janeiro',
    navHome: 'Inicio',
    navMediaKit: 'Media Kit',
    footerSubtitle: 'Itinerarios, paseos gratuitos y consejos por barrio',
    footerMediaKit: 'Anuncia / Media Kit',
    heroEyebrow: 'Guía Práctica de Río',
    heroHeading: '¿Qué hacer en Río de Janeiro hoy?',
    heroSubheading: 'Guías directas con dirección, horarios, precios y cómo llegar en metro o tranvía.',
    searchPlaceholder: 'Buscar por barrio, museo, playa, mirador...',
    filters: {
      all: 'Todos',
      free: 'Gratis',
      metro: 'Cerca del Metro',
      rain: 'Día de Lluvia',
      kids: 'Con Niños',
      sunset: 'Atardecer',
      clear: 'Limpiar filtros',
      empty: 'No se encontraron paseos con estos filtros.',
    },
    regions: {
      all: 'Todas las regiones',
      'zona-sul': 'Zona Sur',
      centro: 'Centro',
      'barra-zona-oeste': 'Barra y Zona Oeste',
      'zona-norte': 'Zona Norte',
      arredores: 'Alrededores (Niterói / Sierra)',
    },
    badges: {
      free: 'Gratis',
      metro: 'Cerca del Metro',
      sunset: 'Atardecer',
    },
    service: {
      heading: 'Datos Rápidos',
      address: 'Dirección',
      hours: 'Horario',
      ticket: 'Entrada',
      transport: 'Cómo llegar',
      mapsButton: 'Abrir ruta en Google Maps',
    },
    reel: {
      fallbackTitle: 'Video del paseo en Instagram',
      openApp: 'Ver video completo en Instagram ↗',
    },
    related: {
      eyebrow: 'Aprovecha la zona',
      heading: 'Combina con este paseo',
    },
  },
  fr: {
    siteDescription: 'Guide pratique de Rio de Janeiro : itinéraires, visites gratuites et conseils par quartier.',
    siteTagline: 'Votre guide pratique de Rio de Janeiro',
    navHome: 'Accueil',
    navMediaKit: 'Kit Média',
    footerSubtitle: 'Itinéraires, visites gratuites et conseils par quartier',
    footerMediaKit: 'Publicité / Kit Média',
    heroEyebrow: 'Guide Pratique de Rio',
    heroHeading: 'Que faire à Rio de Janeiro aujourd’hui ?',
    heroSubheading: 'Guides essentiels avec adresse, horaires, tarifs et accès en métro ou tramway.',
    searchPlaceholder: 'Rechercher un quartier, musée, plage, belvédère...',
    filters: {
      all: 'Tous',
      free: 'Gratuit',
      metro: 'Proche Métro',
      rain: 'Jour de Pluie',
      kids: 'En Famille',
      sunset: 'Coucher de Soleil',
      clear: 'Effacer les filtres',
      empty: 'Aucune visite trouvée avec ces filtres.',
    },
    regions: {
      all: 'Toutes les régions',
      'zona-sul': 'Zone Sud',
      centro: 'Centre-Ville',
      'barra-zona-oeste': 'Barra & Zone Ouest',
      'zona-norte': 'Zone Nord',
      arredores: 'Environs (Niterói / Montagnes)',
    },
    badges: {
      free: 'Gratuit',
      metro: 'Proche Métro',
      sunset: 'Coucher de Soleil',
    },
    service: {
      heading: 'Infos Pratiques',
      address: 'Adresse',
      hours: 'Horaires',
      ticket: 'Billet',
      transport: 'Accès',
      mapsButton: 'Ouvrir l’itinéraire sur Google Maps',
    },
    reel: {
      fallbackTitle: 'Vidéo de la visite sur Instagram',
      openApp: 'Voir la vidéo complète sur Instagram ↗',
    },
    related: {
      eyebrow: 'À proximité',
      heading: 'À combiner avec cette visite',
    },
  },
  ja: {
    siteDescription: 'リオデジャネイロ観光の実用ガイド：おすすめルート、無料スポット、エリア別の役立つ情報。',
    siteTagline: 'リオデジャネイロ実用観光ガイド',
    navHome: 'ホーム',
    navMediaKit: 'メディアキット',
    footerSubtitle: 'おすすめルート、無料スポット、エリア別ガイド',
    footerMediaKit: '広告掲載・メディアキット',
    heroEyebrow: 'リオ観光ガイド',
    heroHeading: '今日のリオデジャネイロで何をする？',
    heroSubheading: '住所、営業時間、料金、地下鉄やVLTでのアクセス方法を分かりやすく紹介。',
    searchPlaceholder: 'エリア、美術館、ビーチ、展望台を検索...',
    filters: {
      all: 'すべて',
      free: '無料',
      metro: '駅近',
      rain: '雨の日OK',
      kids: '子連れ向け',
      sunset: '夕日スポット',
      clear: 'フィルターを解除',
      empty: '条件に一致するスポットが見つかりませんでした。',
    },
    regions: {
      all: 'すべてのエリア',
      'zona-sul': 'ゾーナ・スール（南部）',
      centro: 'セントロ（中心部）',
      'barra-zona-oeste': 'バーハ＆西部エリア',
      'zona-norte': 'ゾーナ・ノルチ（北部）',
      arredores: '周辺エリア（ニテロイ・山岳部）',
    },
    badges: {
      free: '無料',
      metro: '駅近',
      sunset: '夕日',
    },
    service: {
      heading: '基本情報',
      address: '住所',
      hours: '営業時間',
      ticket: '入場料',
      transport: 'アクセス',
      mapsButton: 'Googleマップでルートを開く',
    },
    reel: {
      fallbackTitle: 'Instagramでスポット動画を見る',
      openApp: 'Instagramで全編を見る ↗',
    },
    related: {
      eyebrow: '周辺スポット',
      heading: 'あわせて行きたいおすすめスポット',
    },
  },
  zh: {
    siteDescription: '里约热内卢实用旅游指南：精选路线、免费景点及各街区游玩攻略。',
    siteTagline: '您的里约热内卢实用旅游指南',
    navHome: '首页',
    navMediaKit: '媒体资料',
    footerSubtitle: '精选路线、免费景点与街区攻略',
    footerMediaKit: '商务合作 / 媒体资料',
    heroEyebrow: '里约实用指南',
    heroHeading: '今天在里约热内卢玩什么？',
    heroSubheading: '提供地址、开放时间、门票价格及地铁/轻轨交通直达攻略。',
    searchPlaceholder: '搜索街区、博物馆、海滩、观景台...',
    filters: {
      all: '全部',
      free: '免费',
      metro: '近地铁',
      rain: '雨天推荐',
      kids: '亲子游',
      sunset: '日落美景',
      clear: '清除筛选',
      empty: '未找到符合条件的景点。',
    },
    regions: {
      all: '所有区域',
      'zona-sul': '南区 (Zona Sul)',
      centro: '市中心 (Centro)',
      'barra-zona-oeste': '巴拉与西区',
      'zona-norte': '北区 (Zona Norte)',
      arredores: '周边地区（尼泰罗伊/山区）',
    },
    badges: {
      free: '免费',
      metro: '近地铁',
      sunset: '日落',
    },
    service: {
      heading: '实用信息',
      address: '地址',
      hours: '开放时间',
      ticket: '门票',
      transport: '交通方式',
      mapsButton: '在 Google 地图中打开路线',
    },
    reel: {
      fallbackTitle: '在 Instagram 上观看视频',
      openApp: '在 Instagram 查看完整视频 ↗',
    },
    related: {
      eyebrow: '顺路游玩',
      heading: '附近推荐景点',
    },
  },
};