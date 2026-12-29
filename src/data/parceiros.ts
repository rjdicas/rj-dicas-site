// Catálogo de cards de parceiros (afiliados) dos roteiros e da home.
// TODOS os links, títulos e descrições foram reaproveitados de cards
// já existentes nos guias (src/content/dicas/**, frontmatter
// "afiliados") — nenhum link novo foi inventado neste lote.
// GetYourGuide: partner_id GNC9WBP. Trivago: via Awin (awin/tidd.ly
// já usados no site). Mercado Livre: somente em português, como no
// resto do site (nunca renderizar card mercadolivre fora do PT).
// Imagem: sempre foto do lugar/produto (regra do Leko, 29/12/2026):
// foto local /afiliados/*.webp ou capa do guia correspondente em
// src/assets/dicas, creditada no guia de origem. Nunca logo do parceiro.
import fotoLagoa from '../assets/dicas/lagoa-rodrigo-de-freitas.webp';
import fotoCopacabana from '../assets/dicas/copacabana.webp';
import fotoMureta from '../assets/dicas/mureta-da-urca.webp';
import fotoSantaTeresa from '../assets/dicas/santa-teresa.webp';
import fotoAquaRio from '../assets/dicas/aquario-rio.webp';
import fotoMaracana from '../assets/dicas/maracana.webp';
import fotoJardimBotanico from '../assets/dicas/jardim-botanico-rio-de-janeiro.webp';
import fotoIpanema from '../assets/dicas/ipanema.webp';
export type LangParceiro = 'pt' | 'en' | 'es' | 'fr' | 'ja' | 'zh';
export interface CardParceiro {
  parceiro: string;
  selo: string;
  url: string;
  imagem: string;
  imagemContida: boolean;
  titulo: Record<LangParceiro, string>;
  descricao: Record<LangParceiro, string>;
}
export const CATALOGO: Record<string, CardParceiro> = {
  "cristo": {
    "parceiro": "getyourguide",
    "selo": "GetYourGuide",
    "url": "https://www.getyourguide.com/rio-de-janeiro-l9/christ-the-redeemer-cog-train-ticket-t161850/?partner_id=GNC9WBP&utm_medium=online_publisher",
    "imagem": "/afiliados/cristo-redentor-1.webp",
    "imagemContida": false,
    "titulo": {
      "pt": "Ingresso do Cristo Redentor com Trem do Corcovado",
      "en": "Christ the Redeemer ticket with Corcovado Train",
      "es": "Entrada al Cristo Redentor con el Tren del Corcovado",
      "fr": "Billet du Christ Rédempteur avec le train du Corcovado",
      "ja": "コルコバード登山電車付きキリスト像チケット",
      "zh": "基督像门票（含科尔科瓦多登山火车）"
    },
    "descricao": {
      "pt": "Garanta o ingresso com o trem incluído e suba pelo meio da Mata Atlântica, sem enfrentar a fila da bilheteria. Foto: ArlindoPereira, CC BY-SA 4.0, via Wikimedia Commons",
      "en": "Book your ticket with the train included and ride up through the Atlantic Forest, skipping the ticket office line. Photo: ArlindoPereira, CC BY-SA 4.0, via Wikimedia Commons",
      "es": "Reserva tu entrada con el tren incluido y sube por la Mata Atlántica, sin hacer fila en la taquilla. Foto: ArlindoPereira, CC BY-SA 4.0, via Wikimedia Commons",
      "fr": "Réservez votre billet avec le train inclus et montez à travers la forêt atlantique, sans faire la queue au guichet. Photo : ArlindoPereira, CC BY-SA 4.0, via Wikimedia Commons",
      "ja": "登山電車込みのチケットを予約して、大西洋の森を抜けて登りましょう。チケット売り場の行列は不要です。 写真：ArlindoPereira, CC BY-SA 4.0, via Wikimedia Commons",
      "zh": "预订含登山火车的门票，穿越大西洋森林登顶，无需在售票处排队。 照片：ArlindoPereira, CC BY-SA 4.0, via Wikimedia Commons"
    }
  },
  "pao": {
    "parceiro": "getyourguide",
    "selo": "GetYourGuide",
    "url": "https://www.getyourguide.com/rio-de-janeiro-l9/rio-de-janeiro-teleferico-do-pao-de-acucar-t289500/?partner_id=GNC9WBP&utm_medium=online_publisher",
    "imagem": "/afiliados/pao-de-acucar-1.webp",
    "imagemContida": false,
    "titulo": {
      "pt": "Ingresso do Bondinho do Pão de Açúcar",
      "en": "Sugarloaf Mountain Cable Car Ticket",
      "es": "Entrada del Teleférico del Pan de Azúcar",
      "fr": "Billet du téléphérique du Pain de Sucre",
      "ja": "シュガーローフのロープウェイチケット",
      "zh": "糖面包山 缆车门票"
    },
    "descricao": {
      "pt": "Garanta o ingresso do bondinho com antecedência e suba direto, sem pegar a fila da bilheteria. Foto: Wilfredo Rodríguez (Wilfredor), CC0, via Wikimedia Commons",
      "en": "Book your cable car ticket in advance and go straight up, without queuing at the ticket office. Photo: Wilfredo Rodríguez (Wilfredor), CC0, via Wikimedia Commons",
      "es": "Asegura tu entrada del teleférico con antelación y sube directo, sin hacer la cola de la taquilla. Foto: Wilfredo Rodríguez (Wilfredor), CC0, via Wikimedia Commons",
      "fr": "Réservez votre billet de téléphérique à l'avance et montez directement, sans faire la queue au guichet. Photo : Wilfredo Rodríguez (Wilfredor), CC0, via Wikimedia Commons",
      "ja": "ロープウェイのチケットを事前に確保して、チケット売り場の行列に並ばずにそのまま乗りましょう。 写真：Wilfredo Rodríguez (Wilfredor), CC0, via Wikimedia Commons",
      "zh": "提前订好缆车门票，直接上山，不用在售票处排队。 照片：Wilfredo Rodríguez (Wilfredor), CC0, via Wikimedia Commons"
    }
  },
  "bike": {
    "parceiro": "getyourguide",
    "selo": "GetYourGuide",
    "url": "https://www.getyourguide.com/rio-de-janeiro-l9/rio-de-janeiro-passeio-de-bicicleta-por-copacabana-ipanema-e-lagoa-t1402502/?partner_id=GNC9WBP&utm_medium=online_publisher",
    "imagem": fotoLagoa.src,
    "imagemContida": false,
    "titulo": {
      "pt": "Passeio de bicicleta por Copacabana, Ipanema e Lagoa (3h)",
      "en": "Bike tour through Copacabana, Ipanema and Lagoa (3h)",
      "es": "Paseo en bicicleta por Copacabana, Ipanema y Lagoa (3 h)",
      "fr": "Sortie à vélo par Copacabana, Ipanema et Lagoa (3 h)",
      "ja": "コパカバーナ、イパネマ、ラゴアを巡る自転車ツアー（3時間）",
      "zh": "骑行科帕卡巴纳、伊帕内马和Lagoa（3小时）"
    },
    "descricao": {
      "pt": "Pedal guiado saindo de Copacabana, passando pelo Forte, Arpoador, Ipanema e Lagoa, com bicicleta e capacete incluídos.",
      "en": "Guided ride departing from Copacabana, passing the Fort, Arpoador, Ipanema and Lagoa, with bike and helmet included.",
      "es": "Pedaleo guiado saliendo de Copacabana, pasando por el Fuerte, Arpoador, Ipanema y Lagoa, con bicicleta y casco incluidos.",
      "fr": "Balade guidée au départ de Copacabana, par le Fort, Arpoador, Ipanema et Lagoa, vélo et casque inclus.",
      "ja": "コパカバーナ発ガイド付きライド。砦、アルポアドール、イパネマ、ラゴアを経由。自転車とヘルメット込み。",
      "zh": "从科帕卡巴纳出发的导游骑行，经堡垒、Arpoador、伊帕内马和Lagoa，含自行车和头盔。"
    }
  },
  "roxy": {
    "parceiro": "getyourguide",
    "selo": "GetYourGuide",
    "url": "https://www.getyourguide.com/rio-de-janeiro-l9/rio-de-janeiro-roxy-dinner-show-dinner-show-t865772/?partner_id=GNC9WBP&utm_medium=online_publisher",
    "imagem": fotoCopacabana.src,
    "imagemContida": false,
    "titulo": {
      "pt": "Roxy Dinner Show em Copacabana: jantar e show brasileiro",
      "en": "Roxy Dinner Show in Copacabana: dinner and Brazilian show",
      "es": "Roxy Dinner Show en Copacabana: cena y show brasileño",
      "fr": "Roxy Dinner Show à Copacabana : dîner et spectacle brésilien",
      "ja": "コパカバーナのRoxy Dinner Show：夕食とブラジルショー",
      "zh": "科帕卡巴纳 Roxy Dinner Show：晚餐与巴西表演"
    },
    "descricao": {
      "pt": "Programa coberto para a noite de chuva: jantar de 3 pratos e show de música e dança brasileira em Copacabana. Confira dias e horários na reserva.",
      "en": "A covered plan for a rainy night: 3-course dinner and a Brazilian music and dance show in Copacabana. Check days and times when booking.",
      "es": "Plan cubierto para la noche de lluvia: cena de 3 platos y show de música y danza brasileña en Copacabana. Revisa días y horarios al reservar.",
      "fr": "Programme couvert pour une soirée de pluie : dîner en 3 plats et spectacle de musique et danse brésilienne à Copacabana. Vérifiez jours et horaires à la réservation.",
      "ja": "雨の夜にぴったりの屋内プラン。コパカバーナで3品の夕食とブラジル音楽・ダンスショー。曜日と時間は予約時に確認を。",
      "zh": "雨夜的室内好去处：在科帕卡巴纳享用三道菜晚餐并观看巴西音乐舞蹈表演。预订时请确认日期和时间。"
    }
  },
  "catamara": {
    "parceiro": "getyourguide",
    "selo": "GetYourGuide",
    "url": "https://www.getyourguide.com/rio-de-janeiro-l9/rio-de-janeiro-passeio-de-catamara-pela-baia-de-guanabara-t1143436/?partner_id=GNC9WBP&utm_medium=online_publisher",
    "imagem": fotoMureta.src,
    "imagemContida": false,
    "titulo": {
      "pt": "Passeio de catamarã pela Baía de Guanabara",
      "en": "Catamaran cruise on Guanabara Bay",
      "es": "Crucero en catamarán por la bahía de Guanabara",
      "fr": "Croisière en catamaran dans la baie de Guanabara",
      "ja": "グアナバラ湾カタマラン・クルーズ",
      "zh": "瓜纳巴拉湾双体船巡游"
    },
    "descricao": {
      "pt": "Veja a Mureta da Urca e a baía do mar",
      "en": "See Rio from the water on a catamaran cruise across Guanabara Bay.",
      "es": "Mira Río desde el agua en un crucero en catamarán por la bahía de Guanabara.",
      "fr": "Découvrez Rio depuis l'eau lors d'une croisière en catamaran dans la baie de Guanabara.",
      "ja": "カタマランでグアナバラ湾を巡り、水上からリオを眺めましょう。",
      "zh": "乘双体船巡游瓜纳巴拉湾，从水上欣赏里约。"
    }
  },
  "santa-bonde": {
    "parceiro": "getyourguide",
    "selo": "GetYourGuide",
    "url": "https://www.getyourguide.com/rio-de-janeiro-l9/santa-teresa-lapa-with-tram-ride-and-selaron-steps-t180335/?partner_id=GNC9WBP&utm_medium=online_publisher",
    "imagem": fotoSantaTeresa.src,
    "imagemContida": false,
    "titulo": {
      "pt": "Bonde de Santa Teresa, Selarón e Lapa",
      "en": "Santa Teresa tram, Selarón Steps and Lapa",
      "es": "Tranvía de Santa Teresa, Selarón y Lapa",
      "fr": "Tramway de Santa Teresa, Selarón et Lapa",
      "ja": "サンタテレサ路面電車、セラロン、ラパ",
      "zh": "圣特雷莎电车、塞拉隆阶梯与拉帕"
    },
    "descricao": {
      "pt": "O clássico bonde + escadaria + Lapa com guia",
      "en": "The classic tram + steps + Lapa with a guide",
      "es": "El clásico tranvía + escalera + Lapa con guía",
      "fr": "Le classique tramway + escalier + Lapa avec guide",
      "ja": "定番の路面電車＋階段＋ラパをガイドと",
      "zh": "经典电车+阶梯+拉帕向导游"
    }
  },
  "aquario": {
    "parceiro": "getyourguide",
    "selo": "GetYourGuide",
    "url": "https://www.getyourguide.com/rio-de-janeiro-l9/rio-de-janeiro-aquarium-aquario-entrance-ticket-t169837/?partner_id=GNC9WBP&utm_medium=online_publisher",
    "imagem": fotoAquaRio.src,
    "imagemContida": false,
    "titulo": {
      "pt": "Ingresso para o AquaRio (entrada oficial)",
      "en": "AquaRio ticket (official entry)",
      "es": "Entrada para el AquaRio (entrada oficial)",
      "fr": "Billet pour l'AquaRio (entrée officielle)",
      "ja": "アクアリオ入場券（公式入場）",
      "zh": "AquaRio门票（官方入场）"
    },
    "descricao": {
      "pt": "Entrada para o maior aquário marinho da América do Sul, com o túnel sob o tanque dos tubarões. Confira data, horário e condições na reserva.",
      "en": "Entry to South America's largest marine aquarium, with the tunnel under the shark tank. Check date, time and conditions when booking.",
      "es": "Entrada al mayor acuario marino de América del Sur, con el túnel bajo el tanque de los tiburones. Revisa fecha, horario y condiciones en la reserva.",
      "fr": "Entrée du plus grand aquarium marin d'Amérique du Sud, avec le tunnel sous le bassin des requins. Vérifiez la date, l'horaire et les conditions lors de la réservation.",
      "ja": "南米最大の海洋水族館への入場。サメ水槽の下のトンネル付き。予約時に日付、時間、条件を確認してください。",
      "zh": "进入南美洲最大的海洋水族馆，含鲨鱼池下隧道。预订时请确认日期、时间和条件。"
    }
  },
  "maracana": {
    "parceiro": "getyourguide",
    "selo": "GetYourGuide",
    "url": "https://www.getyourguide.com/estadio-do-maracana-l3786/rio-tour-oficial-pelo-estadio-do-maracana-t318718/?partner_id=GNC9WBP&utm_medium=online_publisher",
    "imagem": fotoMaracana.src,
    "imagemContida": false,
    "titulo": {
      "pt": "Ingresso para o tour do Maracanã (visita no seu ritmo)",
      "en": "Maracanã tour ticket (visit at your own pace)",
      "es": "Entrada para el tour del Maracanã (visita a tu ritmo)",
      "fr": "Billet pour la visite du Maracanã (à votre rythme)",
      "ja": "マラカナンツアー入場券（自分のペースで見学）",
      "zh": "马拉卡纳之旅门票（按自己的节奏参观）"
    },
    "descricao": {
      "pt": "Cerca de 1h pelos vestiários, sala de imprensa, gramado e acervo histórico, com cancelamento gratuito até 24h antes.",
      "en": "About 1h through the changing rooms, press room, pitch and historic collection, with free cancellation up to 24h before.",
      "es": "Cerca de 1 h por los vestuarios, sala de prensa, campo y acervo histórico, con cancelación gratuita hasta 24 h antes.",
      "fr": "Environ 1 h dans les vestiaires, la salle de presse, la pelouse et la collection historique, avec annulation gratuite jusqu'à 24 h avant.",
      "ja": "更衣室、記者室、ピッチ、歴史資料を約1時間。24時間前まで無料キャンセル可能。",
      "zh": "约1小时参观更衣室、新闻发布室、球场和历史藏品，提前24小时可免费取消。"
    }
  },
  "jardim-parque": {
    "parceiro": "getyourguide",
    "selo": "GetYourGuide",
    "url": "https://www.getyourguide.com/rio-de-janeiro-l9/nature-and-culture-botanical-garden-and-lage-park-in-rio-t847459/?partner_id=GNC9WBP&utm_medium=online_publisher",
    "imagem": fotoJardimBotanico.src,
    "imagemContida": false,
    "titulo": {
      "pt": "Jardim Botânico e Parque Lage com guia (meio dia)",
      "en": "Botanical Garden and Parque Lage with a guide (half day)",
      "es": "Jardín Botánico y Parque Lage con guía (medio día)",
      "fr": "Jardin botanique et Parque Lage avec guide (demi-journée)",
      "ja": "ガイド付き植物園とラージ公園（半日）",
      "zh": "植物园与拉热公园导览游（半日）"
    },
    "descricao": {
      "pt": "Os dois jardins vizinhos da Rua Jardim Botânico num passeio só, com guia. Confira idiomas, o que está incluído e como fica a parada no Parque Lage durante a obra.",
      "en": "Rio's two neighboring gardens on Rua Jardim Botânico in one guided outing. Check languages, what's included and how the Parque Lage stop works during the works.",
      "es": "Los dos jardines vecinos de Rua Jardim Botânico en una salida con guía. Confirma idiomas, qué incluye y cómo queda la parada en el Parque Lage durante la obra.",
      "fr": "Les deux jardins voisins de la Rua Jardim Botânico en une sortie guidée. Vérifiez les langues, ce qui est inclus et comment se passe l'arrêt au Parque Lage pendant les travaux.",
      "ja": "Rua Jardim Botânicoに並ぶ2つの庭園をガイド付きで巡るツアー。言語、含まれるもの、工事中のラージ公園の立ち寄り方を確認してください。",
      "zh": "Rua Jardim Botânico 上相邻的两个花园，一次导览游览。请确认语言、包含内容，以及施工期间拉热公园的停留安排。"
    }
  },
  "santa-arte": {
    "parceiro": "getyourguide",
    "selo": "GetYourGuide",
    "url": "https://www.getyourguide.com/rio-de-janeiro-l9/arte-no-rio-excursao-a-pe-em-santa-teresa-e-oficina-de-arte-gratuita-t1142238/?ranking_uuid=67bc84fd-f430-4d54-acf0-c214bd520f57&q=Santa+Teresa%2C+Rio+de+Janeiro&adults=1&partner_id=GNC9WBP&utm_medium=online_publisher",
    "imagem": fotoSantaTeresa.src,
    "imagemContida": false,
    "titulo": {
      "pt": "Arte no Rio: Excursão a Pé em Santa Teresa e Oficina de Arte Gratuita",
      "en": "Art in Rio: Santa Teresa Walking Tour and Free Art Workshop",
      "es": "Arte en Río: Excursión a pie por Santa Teresa y taller de arte gratuito",
      "fr": "L'art à Rio : Visite à pied de Santa Teresa et atelier artistique gratuit",
      "ja": "リオのアート体験：サンタ・テレザ徒歩ツアー＆無料アートワークショップ",
      "zh": "里约艺术：圣特蕾莎徒步游与免费艺术工作坊"
    },
    "descricao": {
      "pt": "Descubra a alma artística do Rio de Janeiro em uma excursão guiada a pé por Santa Teresa.",
      "en": "Discover the artistic soul of Rio de Janeiro on a guided walking tour through Santa Teresa.",
      "es": "Descubre el alma artística de Río de Janeiro en una excursión guiada a pie por Santa Teresa.",
      "fr": "Découvrez l'âme artistique de Rio de Janeiro lors d'une visite guidée à pied à travers Santa Teresa.",
      "ja": "サンタ・テレザ地区のガイド付きウォーキングツアーで、リオデジャネイロの芸術的な魂と創造性に触れてみましょう。",
      "zh": "在圣特蕾莎（Santa Teresa）的徒步导览中，探索里约热内卢的艺术灵魂。"
    }
  },
  "trivago-copa": {
    "parceiro": "awin",
    "selo": "Trivago",
    "url": "https://tidd.ly/4tSRTrI",
    "imagem": "/afiliados/onde-ficar-no-rio-de-janeiro-1.webp",
    "imagemContida": false,
    "titulo": {
      "pt": "Hotéis em Copacabana",
      "en": "Hotels in Copacabana",
      "es": "Hoteles en Copacabana",
      "fr": "Hôtels à Copacabana",
      "ja": "コパカバーナのホテル",
      "zh": "科帕卡巴纳酒店"
    },
    "descricao": {
      "pt": "Praia famosa, metrô e comércio a pé: a base mais prática para a primeira viagem.",
      "en": "Famous beach, metro and shops within walking distance: the most practical base for a first trip.",
      "es": "Playa famosa, metro y comercio a pie: la base más práctica para el primer viaje.",
      "fr": "Plage célèbre, métro et commerces à pied : la base la plus pratique pour un premier voyage.",
      "ja": "有名なビーチ、地下鉄、徒歩圏の商業施設。初めての旅行に最も便利な拠点。",
      "zh": "著名海滩、地铁和步行可达的商店：首次旅行最方便的落脚点。"
    }
  },
  "trivago-lapa": {
    "parceiro": "awin",
    "selo": "Trivago",
    "url": "https://tidd.ly/3XzH15Z",
    "imagem": "/afiliados/onde-ficar-no-rio-de-janeiro-3.webp",
    "imagemContida": false,
    "titulo": {
      "pt": "Hotéis na Lapa",
      "en": "Hotels in Lapa",
      "es": "Hoteles en Lapa",
      "fr": "Hôtels à Lapa",
      "ja": "ラパのホテル",
      "zh": "拉帕酒店"
    },
    "descricao": {
      "pt": "Noite, samba e Arcos da Lapa a poucos minutos; confira o barulho da rua.",
      "en": "Nightlife, samba and the Lapa Arches minutes away; check street noise.",
      "es": "Noche, samba y Arcos de Lapa a pocos minutos; revisa el ruido de la calle.",
      "fr": "Nuit, samba et arches de Lapa à quelques minutes ; vérifiez le bruit de la rue.",
      "ja": "夜遊び、サンバ、ラパのアーチがすぐ近く。通りの騒音は確認を。",
      "zh": "夜生活、桑巴和拉帕拱门近在咫尺，请留意街道噪音。"
    }
  },
  "trivago-ipanema": {
    "parceiro": "awin",
    "selo": "Trivago",
    "url": "https://www.awin1.com/cread.php?awinmid=105937&awinaffid=1949675&ued=https%3A%2F%2Fwww.trivago.com.br%2Fpt-BR%2Flm%2Fhot%C3%A9is-perto-de-praia-de-ipanema%3Fsearch%3D500-86623%3Bdrs-3%3Bso-5",
    "imagem": fotoIpanema.src,
    "imagemContida": false,
    "titulo": {
      "pt": "Onde se hospedar em Ipanema",
      "en": "Where to stay in Ipanema",
      "es": "Dónde hospedarse en Ipanema",
      "fr": "Où séjourner à Ipanema",
      "ja": "イパネマでどこに泊まるか",
      "zh": "在伊帕内马住哪里"
    },
    "descricao": {
      "pt": "Hotéis perto da Praia de Ipanema comparando preços de vários sites, sem data fixa: você escolhe os dias da viagem.",
      "en": "Hotels near Ipanema Beach comparing prices from several sites, with no fixed dates: you choose your travel days.",
      "es": "Hoteles cerca de la Praia de Ipanema comparando precios de varios sitios, sin fecha fija: tú eliges los días del viaje.",
      "fr": "Hôtels près de la plage d'Ipanema en comparant les prix de plusieurs sites, sans dates fixes : vous choisissez vos jours de voyage.",
      "ja": "複数サイトの価格を比較できるイパネマ海岸近くのホテル。日程固定なし：旅行日を選んでください。",
      "zh": "伊帕内马海滩附近的酒店，比较多个网站价格，无固定日期：您选择旅行日期。"
    }
  },
  "trivago-centro": {
    "parceiro": "awin",
    "selo": "Trivago",
    "url": "https://www.awin1.com/cread.php?awinmid=105937&awinaffid=1949675&ued=https%3A%2F%2Fwww.trivago.com.br%2Fpt-BR%2Flm%2Fhot%C3%A9is-centro-rio-de-janeiro%3Fsearch%3D500-759531%3Bdrs-3%3Bso-5",
    "imagem": "/afiliados/onde-ficar-no-rio-de-janeiro-2.webp",
    "imagemContida": false,
    "titulo": {
      "pt": "Onde se hospedar em Centro",
      "en": "Where to stay in Centro",
      "es": "Dónde hospedarse en Centro",
      "fr": "Où séjourner à Centro",
      "ja": "Centroで泊まるなら",
      "zh": "在Centro住哪里"
    },
    "descricao": {
      "pt": "Hotéis em Centro comparando preços de vários sites, sem data fixa.",
      "en": "Hotels in Centro comparing prices across sites, with no fixed dates.",
      "es": "Hoteles en Centro comparando precios de varios sitios, sin fecha fija.",
      "fr": "Hôtels à Centro en comparant les prix de plusieurs sites, sans date fixe.",
      "ja": "Centroのホテルを複数サイトで価格比較。日付固定なし。",
      "zh": "Centro酒店多站比价，不固定日期。"
    }
  },
  "power": {
    "parceiro": "mercadolivre",
    "selo": "Mercado Livre",
    "url": "https://meli.la/31H24iD",
    "imagem": "/afiliados/power-bank-20000mah.webp",
    "imagemContida": true,
    "titulo": {
      "pt": "Power Bank 20000mAh carga rápida 22.5W",
      "en": "Power Bank 20000mAh carga rápida 22.5W",
      "es": "Power Bank 20000mAh carga rápida 22.5W",
      "fr": "Power Bank 20000mAh carga rápida 22.5W",
      "ja": "Power Bank 20000mAh carga rápida 22.5W",
      "zh": "Power Bank 20000mAh carga rápida 22.5W"
    },
    "descricao": {
      "pt": "20000mAh, carga rápida 22.5W, display de bateria e cabos USB-C/iPhone embutidos. Não fique sem bateria no meio do passeio",
      "en": "20000mAh, carga rápida 22.5W, display de bateria e cabos USB-C/iPhone embutidos. Não fique sem bateria no meio do passeio",
      "es": "20000mAh, carga rápida 22.5W, display de bateria e cabos USB-C/iPhone embutidos. Não fique sem bateria no meio do passeio",
      "fr": "20000mAh, carga rápida 22.5W, display de bateria e cabos USB-C/iPhone embutidos. Não fique sem bateria no meio do passeio",
      "ja": "20000mAh, carga rápida 22.5W, display de bateria e cabos USB-C/iPhone embutidos. Não fique sem bateria no meio do passeio",
      "zh": "20000mAh, carga rápida 22.5W, display de bateria e cabos USB-C/iPhone embutidos. Não fique sem bateria no meio do passeio"
    }
  },
  "bolsa": {
    "parceiro": "mercadolivre",
    "selo": "Mercado Livre",
    "url": "https://meli.la/1pp34YL",
    "imagem": "/afiliados/bolsa-tiracolo-masculina.webp",
    "imagemContida": true,
    "titulo": {
      "pt": "Bolsa Tiracolo Pochete Masculina Transversal Ombro Preto",
      "en": "Bolsa Tiracolo Pochete Masculina Transversal Ombro Preto",
      "es": "Bolsa Tiracolo Pochete Masculina Transversal Ombro Preto",
      "fr": "Bolsa Tiracolo Pochete Masculina Transversal Ombro Preto",
      "ja": "Bolsa Tiracolo Pochete Masculina Transversal Ombro Preto",
      "zh": "Bolsa Tiracolo Pochete Masculina Transversal Ombro Preto"
    },
    "descricao": {
      "pt": "No Centro, leve só o essencial colado no corpo. Na Biblioteca, bolsas ficam no escaninho — leve a moeda de R$ 1.",
      "en": "No Centro, leve só o essencial colado no corpo. Na Biblioteca, bolsas ficam no escaninho — leve a moeda de R$ 1.",
      "es": "No Centro, leve só o essencial colado no corpo. Na Biblioteca, bolsas ficam no escaninho — leve a moeda de R$ 1.",
      "fr": "No Centro, leve só o essencial colado no corpo. Na Biblioteca, bolsas ficam no escaninho — leve a moeda de R$ 1.",
      "ja": "No Centro, leve só o essencial colado no corpo. Na Biblioteca, bolsas ficam no escaninho — leve a moeda de R$ 1.",
      "zh": "No Centro, leve só o essencial colado no corpo. Na Biblioteca, bolsas ficam no escaninho — leve a moeda de R$ 1."
    }
  },
  "guarda-chuva": {
    "parceiro": "mercadolivre",
    "selo": "Mercado Livre",
    "url": "https://meli.la/2tWnFxi",
    "imagem": "/afiliados/guarda-chuva-automatico.webp",
    "imagemContida": true,
    "titulo": {
      "pt": "Guarda Chuva Automático Reforçado Proteção Solar Sombrinha",
      "en": "Guarda Chuva Automático Reforçado Proteção Solar Sombrinha",
      "es": "Guarda Chuva Automático Reforçado Proteção Solar Sombrinha",
      "fr": "Guarda Chuva Automático Reforçado Proteção Solar Sombrinha",
      "ja": "Guarda Chuva Automático Reforçado Proteção Solar Sombrinha",
      "zh": "Guarda Chuva Automático Reforçado Proteção Solar Sombrinha"
    },
    "descricao": {
      "pt": "A Biblioteca é plano de chuva perfeito; o guarda-chuva compacto resolve o caminho da estação até a porta.",
      "en": "A Biblioteca é plano de chuva perfeito; o guarda-chuva compacto resolve o caminho da estação até a porta.",
      "es": "A Biblioteca é plano de chuva perfeito; o guarda-chuva compacto resolve o caminho da estação até a porta.",
      "fr": "A Biblioteca é plano de chuva perfeito; o guarda-chuva compacto resolve o caminho da estação até a porta.",
      "ja": "A Biblioteca é plano de chuva perfeito; o guarda-chuva compacto resolve o caminho da estação até a porta.",
      "zh": "A Biblioteca é plano de chuva perfeito; o guarda-chuva compacto resolve o caminho da estação até a porta."
    }
  }
};
