// Cards dos roteiros publicados (6 idiomas), ordenados por duração
// (do mais curto ao mais longo). Fonte única usada pelo hub de
// roteiros e pelo bloco de roteiros da home: para adicionar um
// roteiro novo, basta incluir um item nas seis listas, na posição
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

export function cardsRoteiros(lang: 'pt' | 'en' | 'es' | 'fr' | 'ja' | 'zh'): CardRoteiro[] {
  return lang === 'es' ? [
  {
    duracao: 1,
    title: 'Los lugares turísticos más famosos de Río en 1 día',
    desc: '¿Solo un día en Río? La ruta clásica de las postales en un orden que fluye, con mapa, horarios, desplazamientos y noche para cerrar.',
    days: ['Día 1 — Cristo > Ipanema > Copacabana > Pan de Azúcar > noche'],
    pills: ['1 día', 'Postales clásicas', 'Ritmo moderado', 'Con mapa'],
    cta: 'Abrir el itinerario de 1 día',
    href: '/es/itinerarios/1-dia-en-rio/',
    img: '/roteiros/capa-roteiro-1-dia-es.jpg?v=placa1',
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
    img: '/roteiros/capa-roteiro-100-reais-es.jpg?v=placa1',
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
    img: '/roteiros/capa-roteiro-fim-de-semana-es.jpg?v=placa1',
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
    img: '/roteiros/capa-roteiro-3-dias-es.jpg?v=placa1',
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
    img: '/roteiros/capa-roteiro-5-dias-es.jpg?v=placa1',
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
    img: '/roteiros/capa-roteiro-1-dia-en.jpg?v=placa1',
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
    img: '/roteiros/capa-roteiro-100-reais-en.jpg?v=placa1',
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
    img: '/roteiros/capa-roteiro-fim-de-semana-en.jpg?v=placa1',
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
    img: '/roteiros/capa-roteiro-3-dias-en.jpg?v=placa1',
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
    img: '/roteiros/capa-roteiro-5-dias-en.jpg?v=placa1',
    alt: 'Mosaic with Christ the Redeemer, Sugarloaf, the Botanical Garden and Maracanã',
  },

] : lang === 'fr' ? [
  { duracao: 1, title: 'Les lieux les plus célèbres de Rio en 1 jour', desc: 'Un seul jour à Rio ? Le parcours classique des cartes postales, dans un ordre fluide, avec carte, horaires, trajets et soirée pour terminer.', days: ['Jour 1 — Christ > Ipanema > Copacabana > Pain de Sucre > soirée'], pills: ['1 jour', 'Classiques', 'Rythme modéré', 'Avec carte'], cta: "Ouvrir l'itinéraire d'1 jour", href: '/fr/itineraires/1-jour-a-rio/', img: '/roteiros/capa-roteiro-1-dia-fr.jpg?v=placa1', alt: 'Mosaïque avec le Christ Rédempteur, Ipanema, Copacabana et le Pain de Sucre' },
  { duracao: 1, title: '1 jour à Rio avec 100 R$ pour 2 personnes', desc: 'Un vendredi entier à pied dans le Centro, la Lapa et Santa Teresa, uniquement des lieux gratuits : métro, déjeuner simple et belvédères sans billet.', days: ['Bibliothèque nationale > MNBA > Arches de la Lapa > Selarón > Chácara do Céu > Parque Glória Maria'], pills: ['1 jour', '100 R$ pour 2', 'Vendredi', 'Avec carte'], cta: "Ouvrir l'itinéraire 100 R$", href: '/fr/itineraires/1-jour-a-rio-100-reais-pour-2/', img: '/roteiros/capa-roteiro-100-reais-fr.jpg?v=placa1', alt: 'Mosaïque avec le Parque Glória Maria, la Bibliothèque nationale, les escaliers Selarón et le MNBA' },
  { duracao: 2, title: 'Week-end à Rio de Janeiro : itinéraire de 2 jours', desc: 'Les lieux les plus célèbres en un week-end, sans traverser la ville : Christ, Lagoa, Ipanema et Arpoador le samedi ; Urca, Praia Vermelha, Pain de Sucre et Mureta le dimanche.', days: ['Jour 1 — Christ > Lagoa > Ipanema > Arpoador > soirée à Copacabana', 'Jour 2 — Sentier de l’Urca > Praia Vermelha > Pain de Sucre > Mureta > soirée'], pills: ['2 jours', 'Week-end', 'Rythme modéré', 'Avec carte'], cta: "Ouvrir l'itinéraire week-end", href: '/fr/itineraires/week-end-a-rio/', img: '/roteiros/capa-roteiro-fim-de-semana-fr.jpg?v=placa1', alt: 'Mosaïque avec le Christ Rédempteur, Arpoador, le Pain de Sucre et la Mureta da Urca' },
  { duracao: 3, title: 'Itinéraire de 3 jours à Rio de Janeiro (première fois)', desc: 'Les classiques sans se presser, un quartier à la fois, avec carte, trajets entre les étapes, plan B en cas de pluie et liste de contrôle sur votre appareil.', days: ['Jour 1 — Christ, Ipanema, Lagoa et Arpoador au coucher du soleil', 'Jour 2 — Sentier Cláudio Coutinho, Praia Vermelha, Pain de Sucre et Mureta da Urca', 'Jour 3 — Real Gabinete, Colombo, Cinelândia, Selarón et Santa Teresa'], pills: ['3 jours', 'Première fois', 'Rythme tranquille', 'Avec carte'], cta: "Ouvrir l'itinéraire de 3 jours", href: '/fr/itineraires/3-jours-a-rio-premiere-fois/', img: '/roteiros/capa-roteiro-3-dias-fr.jpg?v=placa1', alt: 'Mosaïque avec le Christ Rédempteur, le Pain de Sucre, les escaliers Selarón et la Confeitaria Colombo' },
  { duracao: 5, title: 'Itinéraire de 5 jours à Rio de Janeiro (première fois)', desc: 'Les classiques sans courir : plages et belvédères, centre historique, Jardin botanique et Leblon, Maracanã et foire de São Cristóvão — un quartier par jour.', days: ['Jour 1 — Christ > Lagoa > Ipanema > Arpoador > soirée à Copacabana', 'Jour 2 — Sentier de l’Urca > Praia Vermelha > Pain de Sucre > Mureta > soirée', 'Jour 3 — Real Gabinete > Colombo > Cinelândia > Selarón > Santa Teresa > soirée', 'Jour 4 — Jardin botanique > Parque Lage > Leblon > Mirante do Leblon > soirée', 'Jour 5 — Maracanã > Quinta da Boa Vista > BioParque > Foire de São Cristóvão > soirée'], pills: ['5 jours', 'Première fois', 'Rythme tranquille', 'Avec carte'], cta: "Ouvrir l'itinéraire de 5 jours", href: '/fr/itineraires/5-jours-a-rio/', img: '/roteiros/capa-roteiro-5-dias-fr.jpg?v=placa1', alt: 'Mosaïque avec le Christ Rédempteur, le Pain de Sucre, le Jardin botanique et le Maracanã' },
] : lang === 'ja' ? [
  { duracao: 1, title: 'リオの有名スポットを1日で巡るモデルコース', desc: 'リオは1日だけ？定番スポットを無理のない順番で巡るコース。地図、時間、移動、夜の締めまで。', days: ['1日目 — キリスト像 > イパネマ > コパカバーナ > シュガーローフ > 夜'], pills: ['1日', '定番スポット', 'ほどよいペース', '地図付き'], cta: '1日コースを開く', href: '/ja/itineraries/1-day-in-rio/', img: '/roteiros/capa-roteiro-1-dia-ja.jpg?v=placa1', alt: 'キリスト像、イパネマ、コパカバーナ、シュガーローフのモザイク' },
  { duracao: 1, title: '2人で100レアル、リオ1日モデルコース', desc: '金曜日にセントロ、ラパ、サンタテレーザを徒歩で巡る無料スポットだけのコース。地下鉄、気軽なランチ、入場料なしの展望台。', days: ['国立図書館 > MNBA > ラパのアーチ > セラロン階段 > シャカラ・ド・セウ > グロリア・マリア公園'], pills: ['1日', '2人で100レアル', '金曜日', '地図付き'], cta: '100レアルコースを開く', href: '/ja/itineraries/1-day-in-rio-on-100-reais-for-2/', img: '/roteiros/capa-roteiro-100-reais-ja.jpg?v=placa1', alt: 'グロリア・マリア公園、国立図書館、セラロン階段、MNBAのモザイク' },
  { duracao: 2, title: 'リオ週末2日モデルコース', desc: '有名スポットを週末で、市内を横断せずに。土曜はキリスト像、ラゴア、イパネマ、アルポアドル。日曜はウルカ、プライア・ヴェルメーリャ、シュガーローフ、ムレッタ。', days: ['1日目 — キリスト像 > ラゴア > イパネマ > アルポアドル > コパカバーナの夜', '2日目 — ウルカの遊歩道 > プライア・ヴェルメーリャ > シュガーローフ > ムレッタ > 夜'], pills: ['2日', '週末', 'ほどよいペース', '地図付き'], cta: '週末コースを開く', href: '/ja/itineraries/weekend-in-rio/', img: '/roteiros/capa-roteiro-fim-de-semana-ja.jpg?v=placa1', alt: 'キリスト像、アルポアドル、シュガーローフ、ムレッタ・ダ・ウルカのモザイク' },
  { duracao: 3, title: 'リオ3日モデルコース（初めてのリオ）', desc: '定番を急がず、エリアごとに。地図、スポット間の移動、雨の日プラン、端末に保存できるチェックリスト付き。', days: ['1日目 — キリスト像、イパネマ、ラゴア、夕日のアルポアドル', '2日目 — クラウジオ・コウチーニョ遊歩道、プライア・ヴェルメーリャ、シュガーローフ、ムレッタ', '3日目 — レアル・ガビネッチ、コロンボ、シネランジア、セラロン階段、サンタテレーザ'], pills: ['3日', '初めて', 'ゆったり', '地図付き'], cta: '3日コースを開く', href: '/ja/itineraries/3-days-in-rio-first-time/', img: '/roteiros/capa-roteiro-3-dias-ja.jpg?v=placa1', alt: 'キリスト像、シュガーローフ、セラロン階段、コロンボのモザイク' },
  { duracao: 5, title: 'リオ5日モデルコース（初めてのリオ）', desc: '定番を急がずに。ビーチと展望台、旧市街、植物園とレブロン、マラカナンとサン・クリストヴァン市場。1日1エリア。', days: ['1日目 — キリスト像 > ラゴア > イパネマ > アルポアドル > コパカバーナの夜', '2日目 — ウルカの遊歩道 > プライア・ヴェルメーリャ > シュガーローフ > ムレッタ > 夜', '3日目 — レアル・ガビネッチ > コロンボ > シネランジア > セラロン階段 > サンタテレーザ > 夜', '4日目 — 植物園 > パルケ・ラージェ > レブロン > ミランテ・ド・レブロン > 夜', '5日目 — マラカナン > キンタ・ダ・ボア・ヴィスタ > ビオパルケ > サン・クリストヴァン市場 > 夜'], pills: ['5日', '初めて', 'ゆったり', '地図付き'], cta: '5日コースを開く', href: '/ja/itineraries/5-days-in-rio/', img: '/roteiros/capa-roteiro-5-dias-ja.jpg?v=placa1', alt: 'キリスト像、シュガーローフ、植物園、マラカナンのモザイク' },
] : lang === 'zh' ? [
  { duracao: 1, title: '1天打卡里约最有名的景点', desc: '在里约只有1天？经典明信片路线，顺序顺畅，含地图、时间、交通和夜晚收尾。', days: ['第1天 — 耶稣像 > 伊帕内玛 > 科帕卡巴纳 > 糖面包山 > 夜晚'], pills: ['1天', '经典景点', '节奏适中', '含地图'], cta: '打开1天行程', href: '/zh/itineraries/1-day-in-rio/', img: '/roteiros/capa-roteiro-1-dia-zh.jpg?v=placa1', alt: '耶稣像、伊帕内玛、科帕卡巴纳和糖面包山拼图' },
  { duracao: 1, title: '2人100雷亚尔玩里约1天', desc: '周五步行走遍市中心、拉帕和圣特雷莎，只去免费景点：地铁、简单午餐、免票观景台。', days: ['国家图书馆 > MNBA > 拉帕拱门 > 塞拉龙阶梯 > Chácara do Céu > 格洛丽亚玛丽亚公园'], pills: ['1天', '2人100雷亚尔', '周五', '含地图'], cta: '打开100雷亚尔行程', href: '/zh/itineraries/1-day-in-rio-on-100-reais-for-2/', img: '/roteiros/capa-roteiro-100-reais-zh.jpg?v=placa1', alt: '格洛丽亚玛丽亚公园、国家图书馆、塞拉龙阶梯和MNBA拼图' },
  { duracao: 2, title: '里约周末2天行程', desc: '一个周末看完最有名的景点，不用横穿城市：周六耶稣像、湖区、伊帕内玛和阿尔波阿多尔；周日乌尔卡、红海滩、糖面包山和穆雷塔。', days: ['第1天 — 耶稣像 > 湖区 > 伊帕内玛 > 阿尔波阿多尔 > 科帕卡巴纳夜晚', '第2天 — 乌尔卡步道 > 红海滩 > 糖面包山 > 穆雷塔 > 夜晚'], pills: ['2天', '周末', '节奏适中', '含地图'], cta: '打开周末行程', href: '/zh/itineraries/weekend-in-rio/', img: '/roteiros/capa-roteiro-fim-de-semana-zh.jpg?v=placa1', alt: '耶稣像、阿尔波阿多尔、糖面包山和穆雷塔拼图' },
  { duracao: 3, title: '里约3天行程（第一次来）', desc: '经典景点慢慢玩，一次一个区域，含地图、景点间交通、雨天备选和保存在设备上的清单。', days: ['第1天 — 耶稣像、伊帕内玛、湖区和阿尔波阿多尔日落', '第2天 — 克劳迪奥库蒂尼奥步道、红海滩、糖面包山和穆雷塔', '第3天 — 皇家葡萄牙图书馆、哥伦布咖啡馆、电影宫广场、塞拉龙阶梯和圣特雷莎'], pills: ['3天', '第一次来', '节奏轻松', '含地图'], cta: '打开3天行程', href: '/zh/itineraries/3-days-in-rio-first-time/', img: '/roteiros/capa-roteiro-3-dias-zh.jpg?v=placa1', alt: '耶稣像、糖面包山、塞拉龙阶梯和哥伦布咖啡馆拼图' },
  { duracao: 5, title: '里约5天行程（第一次来）', desc: '经典景点不赶路：海滩和观景台、历史中心、植物园和莱布隆、马拉卡纳和圣克里斯托旺集市，每天一个区域。', days: ['第1天 — 耶稣像 > 湖区 > 伊帕内玛 > 阿尔波阿多尔 > 科帕卡巴纳夜晚', '第2天 — 乌尔卡步道 > 红海滩 > 糖面包山 > 穆雷塔 > 夜晚', '第3天 — 皇家葡萄牙图书馆 > 哥伦布咖啡馆 > 电影宫广场 > 塞拉龙阶梯 > 圣特雷莎 > 夜晚', '第4天 — 植物园 > 拉热公园 > 莱布隆 > 莱布隆观景台 > 夜晚', '第5天 — 马拉卡纳 > 博阿维斯塔庄园 > BioParque > 圣克里斯托旺集市 > 夜晚'], pills: ['5天', '第一次来', '节奏轻松', '含地图'], cta: '打开5天行程', href: '/zh/itineraries/5-days-in-rio/', img: '/roteiros/capa-roteiro-5-dias-zh.jpg?v=placa1', alt: '耶稣像、糖面包山、植物园和马拉卡纳拼图' },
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
    img: '/roteiros/capa-roteiro-1-dia.jpg?v=placa1',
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
    img: '/roteiros/capa-roteiro-100-reais.jpg?v=placa1',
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
    img: '/roteiros/capa-roteiro-fim-de-semana.jpg?v=placa1',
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
    img: '/roteiros/capa-roteiro-3-dias.jpg?v=placa1',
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
    img: '/roteiros/capa-roteiro-5-dias.jpg?v=placa1',
    alt: 'Mosaico com Cristo Redentor, Pão de Açúcar, Jardim Botânico e Maracanã',
  },
];
}
