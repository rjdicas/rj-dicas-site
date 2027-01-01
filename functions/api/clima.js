// Card de clima dos guias — Google Weather + Air Quality.
//
// A chave fica só no servidor (variável GOOGLE_WEATHER_API_KEY,
// Preview e Production na Cloudflare) e nunca vai para o navegador.
// Cache de 1 hora por coordenada arredondada (2 casas, ~1 km):
// guias vizinhos compartilham a mesma resposta e o uso fica muito
// abaixo da faixa gratuita das duas APIs. Se o Google falhar ou a
// variável não existir, devolve 503 e o card some da página sem
// deixar erro visível.

const CACHE_SEGUNDOS = 3600;

// Idiomas do site -> BCP-47 que o Google entende. Sem languageCode
// o Google responde a condição em inglês (Mostly cloudy etc.).
const IDIOMAS_GOOGLE = { pt: 'pt-BR', en: 'en', es: 'es', fr: 'fr', ja: 'ja', zh: 'zh-CN' };

function json(dados, status = 200) {
  return new Response(JSON.stringify(dados), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control':
        status === 200
          ? `public, max-age=${CACHE_SEGUNDOS}, s-maxage=${CACHE_SEGUNDOS}`
          : 'no-store',
    },
  });
}

function numero(valor) {
  const n = typeof valor === 'object' && valor !== null ? valor.degrees ?? valor.value : valor;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
}

function texto(valor) {
  if (typeof valor === 'string' && valor.trim()) return valor.trim();
  if (valor && typeof valor === 'object') {
    return texto(valor.text) || texto(valor.description) || texto(valor.displayName) || null;
  }
  return null;
}

async function buscarJson(url, opcoes) {
  const resposta = await fetch(url, opcoes);
  if (!resposta.ok) throw new Error(`google ${resposta.status}`);
  return resposta.json();
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const chave = env.GOOGLE_WEATHER_API_KEY;
  if (!chave) return json({ erro: 'clima indisponível' }, 503);

  const url = new URL(request.url);
  const latBruta = Number(url.searchParams.get('lat'));
  const lngBruta = Number(url.searchParams.get('lng'));
  if (!Number.isFinite(latBruta) || !Number.isFinite(lngBruta) || Math.abs(latBruta) > 90 || Math.abs(lngBruta) > 180) {
    return json({ erro: 'coordenadas inválidas' }, 400);
  }
  // Arredonda para o cache ser compartilhado entre guias próximos.
  const lang = IDIOMAS_GOOGLE[url.searchParams.get('lang')] ? url.searchParams.get('lang') : 'pt';
  const idiomaGoogle = IDIOMAS_GOOGLE[lang];
  const lat = Math.round(latBruta * 100) / 100;
  const lng = Math.round(lngBruta * 100) / 100;
  // Calendário pede 7 dias; home/guias seguem com 2 (hoje + amanhã).
  const diasPedidos = Math.min(7, Math.max(2, Number(url.searchParams.get('dias')) || 2));

  const cache = caches.default;
  const chaveCache = new Request(`${url.origin}/api/clima?lat=${lat}&lng=${lng}&lang=${lang}&dias=${diasPedidos}`);
  const emCache = await cache.match(chaveCache);
  if (emCache) return emCache;

  const base = `key=${encodeURIComponent(chave)}&location.latitude=${lat}&location.longitude=${lng}&unitsSystem=METRIC&languageCode=${idiomaGoogle}`;
  try {
    const [atual, dias, alertas, ar] = await Promise.all([
      buscarJson(`https://weather.googleapis.com/v1/currentConditions:lookup?${base}`),
      buscarJson(`https://weather.googleapis.com/v1/forecast/days:lookup?${base}&days=${diasPedidos}&pageSize=${diasPedidos}`),
      buscarJson(`https://weather.googleapis.com/v1/publicAlerts:lookup?${base}`).catch(() => null),
      buscarJson(`https://airquality.googleapis.com/v1/currentConditions:lookup?key=${encodeURIComponent(chave)}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          location: { latitude: lat, longitude: lng },
          extraComputations: ['LOCAL_AQI'],
          languageCode: idiomaGoogle,
        }),
      }).catch(() => null),
    ]);

    const hoje = dias.forecastDays?.[0] ?? {};
    const amanha = dias.forecastDays?.[1] ?? {};
    const indiceAr = ar?.indexes?.find((i) => i.code === 'uaqi') ?? ar?.indexes?.[0] ?? null;
    const alertaPublico = alertas?.weatherAlerts?.[0] ?? alertas?.publicAlerts?.[0] ?? null;

    const dados = {
      temperatura: numero(atual.temperature),
      sensacao: numero(atual.feelsLikeTemperature),
      indiceCalor: numero(atual.heatIndex),
      condicao: texto(atual.weatherCondition?.description) || texto(atual.weatherCondition?.type),
      tipoCondicao: texto(atual.weatherCondition?.type),
      chuvaProbabilidade:
        numero(atual.precipitation?.probability?.percent) ??
        numero(hoje.daytimeForecast?.precipitation?.probability?.percent),
      uv: numero(atual.uvIndex),
      minima: numero(hoje.minTemperature),
      maxima: numero(hoje.maxTemperature),
      porDoSol: hoje.sunEvents?.sunsetTime ?? atual.sunEvents?.sunsetTime ?? null,
      alerta:
        texto(alertaPublico?.alertTitle) ||
        texto(alertaPublico?.title) ||
        texto(alertaPublico?.event) ||
        null,
      qualidadeAr: indiceAr
        ? { aqi: numero(indiceAr.aqi), categoria: texto(indiceAr.category) }
        : null,
      amanha: {
        minima: numero(amanha.minTemperature),
        maxima: numero(amanha.maxTemperature),
        chuvaProbabilidade: numero(amanha.daytimeForecast?.precipitation?.probability?.percent),
        condicao:
          texto(amanha.daytimeForecast?.weatherCondition?.description) ||
          texto(amanha.daytimeForecast?.weatherCondition?.type),
        tipoCondicao: texto(amanha.daytimeForecast?.weatherCondition?.type),
      },
      dias: (dias.forecastDays ?? []).map((dia) => {
        const dt = dia.displayDate ?? {};
        const previsao = dia.daytimeForecast ?? {};
        return {
          data: dt.year ? `${dt.year}-${String(dt.month).padStart(2, '0')}-${String(dt.day).padStart(2, '0')}` : null,
          minima: numero(dia.minTemperature),
          maxima: numero(dia.maxTemperature),
          condicao: texto(previsao.weatherCondition?.description) || texto(previsao.weatherCondition?.type),
          tipoCondicao: texto(previsao.weatherCondition?.type),
          chuvaProbabilidade: numero(previsao.precipitation?.probability?.percent),
          chuvaMm: numero(previsao.precipitation?.qpf?.quantity),
          ventoKmh: numero(previsao.wind?.speed),
          uv: numero(previsao.uvIndex) ?? numero(previsao.maxUvIndex) ?? numero(dia.maxUvIndex),
          nascerDoSol: dia.sunEvents?.sunriseTime ?? null,
          porDoSol: dia.sunEvents?.sunsetTime ?? null,
        };
      }),
      atualizadoEm: atual.currentTime ?? new Date().toISOString(),
    };

    if (dados.temperatura === null) return json({ erro: 'clima indisponível' }, 503);
    const resposta = json(dados);
    context.waitUntil(cache.put(chaveCache, resposta.clone()));
    return resposta;
  } catch {
    return json({ erro: 'clima indisponível' }, 503);
  }
}
