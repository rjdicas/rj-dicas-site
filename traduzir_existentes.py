import os
import re
import json
import time
from concurrent.futures import ThreadPoolExecutor, TimeoutError
from pathlib import Path
from google import genai

BASE_DIR = Path(__file__).resolve().parent
DICAS_DIR = BASE_DIR / "src" / "content" / "dicas"
CONFIG_FILE = BASE_DIR / ".publicador_config.json"

IDIOMAS = {
    "en": "Inglês (en-US)",
    "es": "Espanhol (es-ES)",
    "fr": "Francês (fr-FR)",
}


def carregar_api_key() -> str:
    if os.environ.get("GEMINI_API_KEY"):
        return os.environ["GEMINI_API_KEY"]
    if CONFIG_FILE.exists():
        dados = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
        return dados.get("gemini_api_key", "")
    return ""


def gerar_sem_travar(client, prompt: str, timeout_seg: int = 25) -> str:
    def _chamar():
        resp = client.models.generate_content(
            model="gemini-3.8-flash",
            contents=prompt,
        )
        return resp.text.strip()

    for tentativa in range(1, 6):
        print(f"    Tentativa {tentativa}/5 (limite {timeout_seg}s)...", flush=True)
        executor = ThreadPoolExecutor(max_workers=1)
        futuro = executor.submit(_chamar)
        try:
            resultado = futuro.result(timeout=timeout_seg)
            executor.shutdown(wait=False)
            return resultado
        except TimeoutError:
            executor.shutdown(wait=False, cancel_futures=True)
            print("    Tempo esgotado no servidor. Tentando nova conexão...", flush=True)
        except Exception as e:
            executor.shutdown(wait=False, cancel_futures=True)
            print(f"    Servidor ocupado ({e.__class__.__name__}). Aguardando 4s...", flush=True)
            time.sleep(4)
    raise RuntimeError("Servidor do Gemini indisponível no momento.")


def main():
    api_key = carregar_api_key()
    if not api_key:
        print("ERRO: Chave API não encontrada em .publicador_config.json.")
        return

    pasta_pt = DICAS_DIR / "pt"
    arquivos_pt = list(pasta_pt.glob("*.mdx")) + list(pasta_pt.glob("*.md"))
    client = genai.Client(api_key=api_key)

    for arquivo in arquivos_pt:
        conteudo_pt = arquivo.read_text(encoding="utf-8")
        print(f"\nVerificando: {arquivo.name}", flush=True)

        for sigla, nome_idioma in IDIOMAS.items():
            pasta_destino = DICAS_DIR / sigla
            pasta_destino.mkdir(parents=True, exist_ok=True)
            arquivo_destino = pasta_destino / arquivo.name

            if arquivo_destino.exists():
                print(f"  - [{sigla.upper()}] Já existe, pulando...", flush=True)
                continue

            print(f"  - [{sigla.upper()}] Traduzindo para {nome_idioma}...", flush=True)
            prompt = f"""
Traduza o arquivo MDX abaixo do Português para {nome_idioma} para o guia turístico Dicas Rio.

REGRAS OBRIGATÓRIAS:
1. Mantenha EXATAMENTE iguais os nomes das chaves YAML e os valores técnicos: pubDate, cover, regiao, gratuito, pertoMetro, diaDeChuva, comCriancas, porDoSol, reelUrl, mapsUrl e endereco.
2. Traduza apenas os textos visíveis ao leitor: title, description, coverAlt, bairro, horario, ingresso, transporte e todo o corpo do artigo em Markdown abaixo do segundo '---'.
3. Mantenha a formatação Markdown (## subtítulos, * listas, **negrito**) e as aspas duplas no YAML bem formatadas.
4. Retorne APENAS o conteúdo final do arquivo MDX, sem blocos de código ``` volta.

Arquivo original:
{conteudo_pt}
"""
            texto_traduzido = gerar_sem_travar(client, prompt, timeout_seg=25)
            texto_traduzido = re.sub(r"^```[a-zA-Z]*\s*|\s*```$", "", texto_traduzido).strip()

            arquivo_destino.write_text(texto_traduzido + "\n", encoding="utf-8")
            print(f"  - [{sigla.upper()}] Salvo com sucesso!", flush=True)

    print("\nConcluído! Todos os 6 arquivos traduzidos estão prontos.", flush=True)


if __name__ == "__main__":
    main()