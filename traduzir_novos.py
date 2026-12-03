import os
import subprocess
import sys
from pathlib import Path
from google import genai
from google.genai import types

PASTA_PROJETO = Path(__file__).resolve().parent
PASTA_DICAS = PASTA_PROJETO / "src" / "content" / "dicas"
PASTA_PT = PASTA_DICAS / "pt"

IDIOMAS_DESTINO = {
    "en": "Inglês (en-US)",
    "es": "Espanhol (es-ES)",
    "fr": "Francês (fr-FR)",
    "ja": "Japonês (ja-JP)",
    "zh": "Chinês Simplificado (zh-CN)",
}

PROMPT_SISTEMA = """Você é um tradutor editorial especializado em turismo no Rio de Janeiro para o portal bilíngue/multilíngue Dicas Rio.
Traduza o arquivo MDX fornecido em português para o idioma solicitado seguindo rigorosamente estas regras:

1. PRESERVE EXATAMENTE A ESTRUTURA YAML DO FRONTMATTER (entre os delimitadores ---):
   - TRADUZA apenas os valores textuais: `title`, `description`, `coverAlt`, `bairro`, `servico.horario`, `servico.ingresso`, `servico.transporte`.
   - NÃO ALTERE AS CHAVES YAML (`title`, `description`, `pubDate`, `updatedDate`, `cover`, `coverAlt`, `coverCredit`, `regiao`, `bairro`, `gratuito`, `pertoMetro`, `diaDeChuva`, `comCriancas`, `porDoSol`, `reelUrl`, `afiliados`, `servico`, `endereco`, `horario`, `ingresso`, `transporte`, `mapsUrl`).
   - NÃO ALTERE OS VALORES DE: `pubDate`, `updatedDate`, `cover`, `coverCredit`, `regiao`, booleanos (`true`/`false`), `reelUrl`, `servico.endereco`, `servico.mapsUrl` nem URLs/e-mails.
   - Mantenha todas as strings traduzidas do frontmatter entre aspas duplas `"..."` válidas em YAML (escape aspas internas com `\"` se houver).

2. CORPO DO ARTIGO EM MARKDOWN:
   - Traduza de forma natural, clara, objetiva e útil para viajantes internacionais.
   - Mantenha toda a formatação Markdown (`##`, `**negrito**`, listas `-`, links e ordem das seções).
   - Mantenha nomes próprios de ruas e endereços oficiais reconhecíveis no Google Maps (ex.: `Rua Primeiro de Março`, `Av. Atlântica`, `Metrô Uruguaiana`), adaptando explicações ao idioma de destino.

3. SAÍDA:
   - Retorne APENAS o conteúdo bruto do arquivo `.mdx` traduzido, começando exatamente com `---`. Não envolva em blocos ```mdx ou ```.
"""


def rodar_comando(cmd: list[str], ignorar_erro: bool = False) -> bool:
    print(f"\n> {' '.join(cmd)}")
    resultado = subprocess.run(cmd, cwd=PASTA_PROJETO)
    if resultado.returncode != 0 and not ignorar_erro:
        print(f"Erro ao executar: {' '.join(cmd)}")
        return False
    return True


def limpar_resposta_mdx(texto: str) -> str:
    texto = texto.strip()
    if texto.startswith("```"):
        linhas = texto.splitlines()
        if linhas[0].startswith("```"):
            linhas = linhas[1:]
        if linhas and linhas[-1].strip() == "```":
            linhas = linhas[:-1]
        texto = "\n".join(linhas).strip()
    return texto + "\n"


def traduzir_arquivo(client: genai.Client, conteudo_pt: str, codigo_lang: str, nome_lang: str) -> str:
    resposta = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=(
            f"Idioma de destino: {nome_lang} (código: {codigo_lang}).\n\n"
            f"Arquivo MDX original em Português:\n\n{conteudo_pt}"
        ),
        config=types.GenerateContentConfig(
            system_instruction=PROMPT_SISTEMA,
            temperature=0.2,
        ),
    )
    return limpar_resposta_mdx(resposta.text or "")


def main():
    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        print("ERRO: A variável de ambiente GEMINI_API_KEY não está definida.")
        print('Defina no Windows com: setx GEMINI_API_KEY "SUA_CHAVE_AQUI" (e reabra o terminal).')
        sys.exit(1)

    print("1. Sincronizando artigos publicados pelo /admin com o GitHub...")
    if not rodar_comando(["git", "pull", "--rebase"]):
        sys.exit(1)

    arquivos_pt = sorted(PASTA_PT.glob("*.mdx"))
    pendentes: list[tuple[Path, str, str, Path]] = []

    for arq_pt in arquivos_pt:
        for codigo_lang, nome_lang in IDIOMAS_DESTINO.items():
            destino = PASTA_DICAS / codigo_lang / arq_pt.name
            if not destino.exists():
                pendentes.append((arq_pt, codigo_lang, nome_lang, destino))

    if not pendentes:
        print("\nTudo atualizado! Todos os artigos em PT já possuem tradução nos 5 idiomas.")
        return

    print(f"\n2. Encontradas {len(pendentes)} traduções pendentes. Iniciando...")
    client = genai.Client(api_key=api_key)

    for arq_pt, codigo_lang, nome_lang, destino in pendentes:
        print(f"   - Traduzindo {arq_pt.name} -> {codigo_lang} ({nome_lang})...")
        conteudo_pt = arq_pt.read_text(encoding="utf-8")
        traduzido = traduzir_arquivo(client, conteudo_pt, codigo_lang, nome_lang)
        destino.parent.mkdir(parents=True, exist_ok=True)
        destino.write_text(traduzido, encoding="utf-8")

    print("\n3. Validando build do Astro (npm run build)...")
    if not rodar_comando(["npm.cmd" if os.name == "nt" else "npm", "run", "build"]):
        print("Build falhou. Verifique os arquivos gerados antes de enviar ao GitHub.")
        sys.exit(1)

    print("\n4. Publicando traduções no GitHub...")
    rodar_comando(["git", "add", "src/content/dicas"])
    rodar_comando(["git", "commit", "-m", "Traduz automaticamente novos artigos para EN, ES, FR, JA e ZH"])
    rodar_comando(["git", "push"])

    print("\nConcluído! Todas as novas traduções já foram enviadas para o ar.")


if __name__ == "__main__":
    main()