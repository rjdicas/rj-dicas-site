import os
import re
import json
import time
import subprocess
import unicodedata
from concurrent.futures import ThreadPoolExecutor, TimeoutError
from datetime import date
from pathlib import Path
from tkinter import filedialog, messagebox
import customtkinter as ctk
from PIL import Image

try:
    from google import genai
    from google.genai import types
    TEM_GEMINI = True
except ImportError:
    TEM_GEMINI = False

# Caminhos do projeto Astro
BASE_DIR = Path(__file__).resolve().parent
DICAS_BASE_DIR = BASE_DIR / "src" / "content" / "dicas"
ASSETS_DIR = BASE_DIR / "src" / "assets" / "dicas"
CONFIG_FILE = BASE_DIR / ".publicador_config.json"

GEMINI_MODELS = [
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-3.8-flash",
]

REGIOES = [
    ("Zona Sul", "zona-sul"),
    ("Centro & Santa Teresa", "centro"),
    ("Barra & Zona Oeste", "barra-zona-oeste"),
    ("Zona Norte", "zona-norte"),
    ("Arredores (Niterói / Serra / Lagos)", "arredores"),
]

TEMPLATE_MARKDOWN = (
    "**Resposta rápida:** resumo direto em 2 linhas respondendo se vale a pena, tempo médio de visita e com o que combina.\n\n"
    "## Vale a pena?\n\n"
    "**Vale se você:**\n"
    "* \n"
    "* \n\n"
    "**Pode pular se você:**\n"
    "* \n"
    "* \n\n"
    "## O que esperar da visita\n\n"
    "Contexto histórico e o que ver por lá.\n\n"
    "## Melhor horário e dicas práticas\n\n"
    "* **Melhor horário:** \n"
    "* **Segurança e estrutura:** \n"
    "* **O que fazer por perto:** \n\n"
    "## Perguntas frequentes\n\n"
    "**Precisa pagar para entrar?**\n"
    "Resposta objetiva.\n\n"
    "**Quanto tempo dura a visita?**\n"
    "Resposta objetiva.\n"
)


def gerar_slug(texto: str) -> str:
    texto_norm = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode("ascii")
    texto_limpo = re.sub(r"[^a-zA-Z0-9\s-]", "", texto_norm).strip().lower()
    return re.sub(r"[\s_-]+", "-", texto_limpo)


def escapar_yaml(texto: str) -> str:
    return texto.replace("\\", "\\\\").replace('"', '\\"').strip()


def extrair_valor_yaml(bloco: str, chave: str) -> str:
    m = re.search(rf'^\s*{re.escape(chave)}:\s*"?(.*?)"?\s*$', bloco, re.MULTILINE)
    if not m:
        return ""
    return m.group(1).replace('\\"', '"').replace("\\\\", "\\").strip()


class PublicadorDicasApp(ctk.CTk):
    def __init__(self):
        super().__init__()
        ctk.set_appearance_mode("light")
        ctk.set_default_color_theme("blue")

        self.title("Publicador Dicas Rio — @rj.dicas (PT / EN / ES / FR)")
        self.geometry("1140x840")
        self.minsize(960, 720)

        self.caminho_imagem: Path | None = None
        self.pub_date_original: str | None = None
        self.traducoes_importadas: dict | None = None
        self.api_key = self._carregar_api_key()

        self._construir_interface()
        self._atualizar_lista_dicas_existentes()

    def _carregar_api_key(self) -> str:
        if os.environ.get("GEMINI_API_KEY"):
            return os.environ["GEMINI_API_KEY"]
        if CONFIG_FILE.exists():
            try:
                dados = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
                return dados.get("gemini_api_key", "")
            except Exception:
                return ""
        return ""

    def _salvar_api_key(self, chave: str):
        self.api_key = chave.strip()
        CONFIG_FILE.write_text(
            json.dumps({"gemini_api_key": self.api_key}, indent=2),
            encoding="utf-8",
        )

    def _chamar_gemini_seguro(self, prompt: str, timeout_seg: int = 45, tentativas: int = 6) -> str:
        client = genai.Client(
            api_key=self.api_key,
            http_options=types.HttpOptions(
                retry_options=types.HttpRetryOptions(attempts=1)
            ),
        )

        ultimo_erro = None
        for tentativa in range(1, tentativas + 1):
            modelo_atual = GEMINI_MODELS[(tentativa - 1) % len(GEMINI_MODELS)]
            self.lbl_status.configure(
                text=f"Consultando Gemini ({modelo_atual} — tentativa {tentativa}/{tentativas})..."
            )
            self.update()

            def _executar(modelo=modelo_atual):
                resp = client.models.generate_content(
                    model=modelo,
                    contents=prompt,
                )
                return resp.text.strip()

            executor = ThreadPoolExecutor(max_workers=1)
            futuro = executor.submit(_executar)
            try:
                resultado = futuro.result(timeout=timeout_seg)
                executor.shutdown(wait=False)
                return resultado
            except TimeoutError as e:
                ultimo_erro = e
                executor.shutdown(wait=False, cancel_futures=True)
            except Exception as e:
                ultimo_erro = e
                executor.shutdown(wait=False, cancel_futures=True)
                time.sleep(1)

        raise RuntimeError(f"Não foi possível obter resposta após {tentativas} tentativas: {ultimo_erro}")

    def _construir_interface(self):
        # Barra superior com identidade Dicas Rio
        header = ctk.CTkFrame(self, fg_color="#172554", corner_radius=0, height=58)
        header.pack(fill="x")
        header.pack_propagate(False)

        ctk.CTkLabel(
            header,
            text="Dicas Rio",
            font=ctk.CTkFont(size=20, weight="bold"),
            text_color="#FACC15",
        ).pack(side="left", padx=(20, 6))

        ctk.CTkLabel(
            header,
            text="• Publicador SEO Multilíngue (PT • EN • ES • FR)",
            font=ctk.CTkFont(size=14),
            text_color="#E2E8F0",
        ).pack(side="left")

        ctk.CTkButton(
            header,
            text="Chave API Gemini",
            width=140,
            height=32,
            fg_color="#1E3A8A",
            hover_color="#1D4ED8",
            command=self._configurar_chave_ia,
        ).pack(side="right", padx=(6, 20))

        ctk.CTkButton(
            header,
            text="Nova Dica (Limpar)",
            width=140,
            height=32,
            fg_color="#334155",
            hover_color="#475569",
            command=self._limpar_formulario,
        ).pack(side="right", padx=4)

        ctk.CTkButton(
            header,
            text="Colar Pacote JSON (1 Clique)",
            width=210,
            height=32,
            fg_color="#FACC15",
            hover_color="#EAB308",
            text_color="#172554",
            font=ctk.CTkFont(size=12, weight="bold"),
            command=self._importar_pacote_json,
        ).pack(side="right", padx=6)

        # Barra de carregamento de dicas existentes para edição/expansão
        barra_edit = ctk.CTkFrame(self, fg_color="#E2E8F0", corner_radius=0, height=44)
        barra_edit.pack(fill="x")
        barra_edit.pack_propagate(False)

        ctk.CTkLabel(
            barra_edit,
            text="Editar / Expandir dica existente:",
            font=ctk.CTkFont(size=12, weight="bold"),
            text_color="#1E293B",
        ).pack(side="left", padx=(20, 8))

        self.combo_existentes = ctk.CTkComboBox(
            barra_edit,
            width=280,
            height=28,
            values=["(Nenhuma dica encontrada)"],
            state="readonly",
        )
        self.combo_existentes.pack(side="left", padx=4)

        ctk.CTkButton(
            barra_edit,
            text="Carregar no Formulário",
            width=165,
            height=28,
            fg_color="#0F172A",
            hover_color="#334155",
            command=self._carregar_dica_existente,
        ).pack(side="left", padx=6)

        # Área principal com rolagem
        scroll = ctk.CTkScrollableFrame(self, fg_color="transparent")
        scroll.pack(fill="both", expand=True, padx=18, pady=12)
        scroll.grid_columnconfigure(0, weight=1)
        scroll.grid_columnconfigure(1, weight=1)

        # ================= COLUNA ESQUERDA: DADOS DO PASSEIO =================
        col_esq = ctk.CTkFrame(scroll, fg_color="white", corner_radius=14)
        col_esq.grid(row=0, column=0, sticky="nsew", padx=(0, 8), pady=4)

        ctk.CTkLabel(
            col_esq,
            text="1. Informações do Passeio & Serviço Rápido",
            font=ctk.CTkFont(size=16, weight="bold"),
            text_color="#172554",
        ).pack(anchor="w", padx=16, pady=(14, 10))

        self.ent_titulo = self._criar_campo(col_esq, "Título SEO em Português (ex: Cristo Redentor: vale a pena? Guia completo)*")
        self.ent_titulo.bind("<KeyRelease>", self._atualizar_slug_auto)

        # Linha Slug + Data
        row_slug = ctk.CTkFrame(col_esq, fg_color="transparent")
        row_slug.pack(fill="x", padx=16, pady=4)
        row_slug.grid_columnconfigure(0, weight=2)
        row_slug.grid_columnconfigure(1, weight=1)

        f_slug = ctk.CTkFrame(row_slug, fg_color="transparent")
        f_slug.grid(row=0, column=0, sticky="ew", padx=(0, 6))
        ctk.CTkLabel(f_slug, text="URL / Slug (sem acentos)*", font=ctk.CTkFont(size=12, weight="bold")).pack(anchor="w")
        self.ent_slug = ctk.CTkEntry(f_slug, height=34)
        self.ent_slug.pack(fill="x")

        f_data = ctk.CTkFrame(row_slug, fg_color="transparent")
        f_data.grid(row=0, column=1, sticky="ew", padx=(6, 0))
        ctk.CTkLabel(f_data, text="Data Atualização (AAAA-MM-DD)*", font=ctk.CTkFont(size=12, weight="bold")).pack(anchor="w")
        self.ent_data = ctk.CTkEntry(f_data, height=34)
        self.ent_data.insert(0, date.today().isoformat())
        self.ent_data.pack(fill="x")

        # Linha Região + Bairro
        row_loc = ctk.CTkFrame(col_esq, fg_color="transparent")
        row_loc.pack(fill="x", padx=16, pady=4)
        row_loc.grid_columnconfigure(0, weight=1)
        row_loc.grid_columnconfigure(1, weight=1)

        f_reg = ctk.CTkFrame(row_loc, fg_color="transparent")
        f_reg.grid(row=0, column=0, sticky="ew", padx=(0, 6))
        ctk.CTkLabel(f_reg, text="Região*", font=ctk.CTkFont(size=12, weight="bold")).pack(anchor="w")
        self.combo_regiao = ctk.CTkComboBox(
            f_reg,
            height=34,
            values=[r[0] for r in REGIOES],
            state="readonly",
        )
        self.combo_regiao.set(REGIOES[0][0])
        self.combo_regiao.pack(fill="x")

        f_bairro = ctk.CTkFrame(row_loc, fg_color="transparent")
        f_bairro.grid(row=0, column=1, sticky="ew", padx=(6, 0))
        ctk.CTkLabel(f_bairro, text="Bairro* (ex: Cosme Velho)", font=ctk.CTkFont(size=12, weight="bold")).pack(anchor="w")
        self.ent_bairro = ctk.CTkEntry(f_bairro, height=34)
        self.ent_bairro.pack(fill="x")

        # Selos de Situação (Checkboxes)
        ctk.CTkLabel(
            col_esq,
            text="Filtros & Selos Rápidos",
            font=ctk.CTkFont(size=12, weight="bold"),
        ).pack(anchor="w", padx=16, pady=(8, 4))

        frame_checks = ctk.CTkFrame(col_esq, fg_color="#F8FAFC", corner_radius=10)
        frame_checks.pack(fill="x", padx=16, pady=(0, 8))

        self.var_gratuito = ctk.BooleanVar(value=False)
        self.var_metro = ctk.BooleanVar(value=False)
        self.var_chuva = ctk.BooleanVar(value=False)
        self.var_criancas = ctk.BooleanVar(value=False)
        self.var_pordosol = ctk.BooleanVar(value=False)

        checks = [
            ("Gratuito", self.var_gratuito),
            ("Perto do Metrô", self.var_metro),
            ("Dia de Chuva", self.var_chuva),
            ("Com Crianças", self.var_criancas),
            ("Pôr do Sol", self.var_pordosol),
        ]
        for i, (texto, var) in enumerate(checks):
            ctk.CTkCheckBox(
                frame_checks,
                text=texto,
                variable=var,
                font=ctk.CTkFont(size=12),
                checkbox_width=18,
                checkbox_height=18,
            ).grid(row=i // 3, column=i % 3, sticky="w", padx=10, pady=6)

        self.ent_endereco = self._criar_campo(col_esq, "Endereço completo*")
        self.ent_horario = self._criar_campo(col_esq, "Horário de funcionamento*")
        self.ent_ingresso = self._criar_campo(col_esq, "Ingresso / Faixa de preço*")
        self.ent_transporte = self._criar_campo(col_esq, "Como chegar (Metrô / VLT / Ônibus)*")
        self.ent_maps = self._criar_campo(col_esq, "Link do Google Maps*")
        self.ent_reel = self._criar_campo(col_esq, "Link do Reel no Instagram ou YouTube Short (opcional)")

        # ================= COLUNA DIREITA: IMAGEM, IA E TEXTO =================
        col_dir = ctk.CTkFrame(scroll, fg_color="white", corner_radius=14)
        col_dir.grid(row=0, column=1, sticky="nsew", padx=(8, 0), pady=4)

        ctk.CTkLabel(
            col_dir,
            text="2. Foto de Capa, IA e Guia Completo",
            font=ctk.CTkFont(size=16, weight="bold"),
            text_color="#172554",
        ).pack(anchor="w", padx=16, pady=(14, 10))

        # Seleção de Foto de Capa
        frame_img = ctk.CTkFrame(col_dir, fg_color="#F8FAFC", corner_radius=10)
        frame_img.pack(fill="x", padx=16, pady=(0, 8))

        ctk.CTkButton(
            frame_img,
            text="Selecionar Foto de Capa (JPG/PNG/WebP)",
            fg_color="#1E3A8A",
            hover_color="#1D4ED8",
            command=self._selecionar_imagem,
        ).pack(side="left", padx=10, pady=10)

        self.lbl_imagem = ctk.CTkLabel(
            frame_img,
            text="Nenhuma foto selecionada (opcional)",
            font=ctk.CTkFont(size=12),
            text_color="#475569",
        )
        self.lbl_imagem.pack(side="left", padx=6)

        self.ent_cover_alt = self._criar_campo(col_dir, "Descrição da foto para acessibilidade/Google (Alt)")

        # Assistente IA a partir do roteiro do Reel
        frame_ia = ctk.CTkFrame(col_dir, fg_color="#FEFCE8", border_width=1, border_color="#FACC15", corner_radius=10)
        frame_ia.pack(fill="x", padx=16, pady=8)

        top_ia = ctk.CTkFrame(frame_ia, fg_color="transparent")
        top_ia.pack(fill="x", padx=10, pady=(8, 4))

        ctk.CTkLabel(
            top_ia,
            text="Roteiro / Pontos-chave (gera guia completo de 600–900 palavras)",
            font=ctk.CTkFont(size=12, weight="bold"),
            text_color="#854D0E",
        ).pack(side="left")

        self.btn_gerar_ia = ctk.CTkButton(
            top_ia,
            text="Gerar Guia Completo com IA",
            height=28,
            fg_color="#CA8A04",
            hover_color="#A16207",
            text_color="white",
            font=ctk.CTkFont(size=12, weight="bold"),
            command=self._gerar_com_ia,
        )
        self.btn_gerar_ia.pack(side="right")

        self.txt_roteiro = ctk.CTkTextbox(frame_ia, height=70, font=ctk.CTkFont(size=12))
        self.txt_roteiro.pack(fill="x", padx=10, pady=(0, 10))

        # Meta Description
        self.ent_desc = self._criar_campo(col_dir, "Meta-descrição SEO (até 160 caracteres — aparece no Google/WhatsApp)*")

        # Corpo do Artigo Markdown
        ctk.CTkLabel(
            col_dir,
            text="Corpo do Guia em Português (Markdown — Veredito, Dicas e FAQ)*",
            font=ctk.CTkFont(size=12, weight="bold"),
        ).pack(anchor="w", padx=16, pady=(6, 2))

        self.txt_conteudo = ctk.CTkTextbox(col_dir, height=205, font=ctk.CTkFont(size=13))
        self.txt_conteudo.insert("1.0", TEMPLATE_MARKDOWN)
        self.txt_conteudo.pack(fill="both", expand=True, padx=16, pady=(0, 10))

        # Opção de Tradução Automática Multilíngue
        frame_trad = ctk.CTkFrame(col_dir, fg_color="#EFF6FF", border_width=1, border_color="#93C5FD", corner_radius=10)
        frame_trad.pack(fill="x", padx=16, pady=(0, 14))

        self.var_traduzir = ctk.BooleanVar(value=True)
        self.chk_traduzir = ctk.CTkCheckBox(
            frame_trad,
            text="Publicar também versões em Inglês (EN), Espanhol (ES) e Francês (FR)",
            variable=self.var_traduzir,
            font=ctk.CTkFont(size=12, weight="bold"),
            text_color="#1E3A8A",
            checkbox_width=18,
            checkbox_height=18,
        )
        self.chk_traduzir.pack(anchor="w", padx=12, pady=10)

        # ================= BARRA INFERIOR DE AÇÕES =================
        footer = ctk.CTkFrame(self, fg_color="white", corner_radius=0, height=64)
        footer.pack(fill="x", side="bottom")
        footer.pack_propagate(False)

        self.lbl_status = ctk.CTkLabel(
            footer,
            text="Pronto! Copie um pacote JSON do chat e clique em 'Colar Pacote JSON (1 Clique)'.",
            font=ctk.CTkFont(size=13),
            text_color="#334155",
        )
        self.lbl_status.pack(side="left", padx=20)

        ctk.CTkButton(
            footer,
            text="Publicar no Site (Salvar + Git Push)",
            height=42,
            fg_color="#172554",
            hover_color="#1E3A8A",
            text_color="#FACC15",
            font=ctk.CTkFont(size=14, weight="bold"),
            command=lambda: self._salvar_e_publicar(fazer_push=True),
        ).pack(side="right", padx=(8, 20), pady=11)

        ctk.CTkButton(
            footer,
            text="Apenas Salvar Localmente",
            height=42,
            fg_color="#E2E8F0",
            hover_color="#CBD5E1",
            text_color="#0F172A",
            font=ctk.CTkFont(size=13, weight="bold"),
            command=lambda: self._salvar_e_publicar(fazer_push=False),
        ).pack(side="right", padx=4, pady=11)

    def _criar_campo(self, parent, label: str) -> ctk.CTkEntry:
        ctk.CTkLabel(parent, text=label, font=ctk.CTkFont(size=12, weight="bold")).pack(
            anchor="w", padx=16, pady=(6, 2)
        )
        entry = ctk.CTkEntry(parent, height=34)
        entry.pack(fill="x", padx=16, pady=(0, 4))
        return entry

    def _importar_pacote_json(self):
        try:
            bruto = self.clipboard_get().strip()
        except Exception:
            messagebox.showwarning("Área de transferência vazia", "Copie o bloco JSON gerado no chat antes de clicar aqui.")
            return

        bruto = re.sub(r"^```json\s*|\s*```$", "", bruto).strip()
        try:
            pacote = json.loads(bruto)
        except Exception as e:
            messagebox.showerror(
                "JSON inválido",
                f"O texto copiado não é um pacote JSON válido.\nCopie o bloco inteiro e tente novamente.\n\nDetalhe: {e}",
            )
            return

        pt = pacote.get("pt", pacote)
        slug = gerar_slug(pacote.get("slug") or pt.get("slug") or pt.get("title", ""))
        arquivo_existente = DICAS_BASE_DIR / "pt" / f"{slug}.mdx"

        pub_orig = None
        if arquivo_existente.exists():
            yaml_antigo = arquivo_existente.read_text(encoding="utf-8").split("---", 2)[1]
            pub_orig = extrair_valor_yaml(yaml_antigo, "pubDate") or None

        self._limpar_formulario()
        self.pub_date_original = pub_orig

        self.ent_slug.insert(0, slug)
        self.ent_titulo.insert(0, pt.get("title", ""))
        self.ent_desc.insert(0, pt.get("description", "")[:160])
        self.ent_bairro.insert(0, pt.get("bairro", ""))
        self.ent_cover_alt.insert(0, pt.get("coverAlt", ""))
        self.ent_endereco.insert(0, pt.get("endereco") or pacote.get("endereco", ""))
        self.ent_horario.insert(0, pt.get("horario", ""))
        self.ent_ingresso.insert(0, pt.get("ingresso", ""))
        self.ent_transporte.insert(0, pt.get("transporte", ""))
        self.ent_maps.insert(0, pt.get("mapsUrl") or pacote.get("mapsUrl", ""))
        self.ent_reel.insert(0, pt.get("reelUrl") or pacote.get("reelUrl", ""))

        regiao_id = pacote.get("regiao") or pt.get("regiao", "zona-sul")
        mapa_inverso = {r[1]: r[0] for r in REGIOES}
        if regiao_id in mapa_inverso:
            self.combo_regiao.set(mapa_inverso[regiao_id])

        self.var_gratuito.set(bool(pacote.get("gratuito", pt.get("gratuito", False))))
        self.var_metro.set(bool(pacote.get("pertoMetro", pt.get("pertoMetro", False))))
        self.var_chuva.set(bool(pacote.get("diaDeChuva", pt.get("diaDeChuva", False))))
        self.var_criancas.set(bool(pacote.get("comCriancas", pt.get("comCriancas", False))))
        self.var_pordosol.set(bool(pacote.get("porDoSol", pt.get("porDoSol", False))))

        if pt.get("markdown"):
            self.txt_conteudo.delete("1.0", "end")
            self.txt_conteudo.insert("1.0", pt["markdown"])

        if (ASSETS_DIR / f"{slug}.webp").exists():
            self.lbl_imagem.configure(text=f"Capa atual mantida ({slug}.webp)", text_color="#15803D")

        if any(k in pacote for k in ("en", "es", "fr")):
            self.traducoes_importadas = {
                k: pacote[k] for k in ("en", "es", "fr") if k in pacote
            }
            self.var_traduzir.set(True)
            self.chk_traduzir.configure(
                text="Publicar também versões em Inglês (EN), Espanhol (ES) e Francês (FR) [Prontas do pacote!]"
            )
            self.lbl_status.configure(
                text=f"Pacote '{slug}' preenchido com PT + EN + ES + FR prontos! Revise e publique."
            )
        else:
            self.traducoes_importadas = None
            self.lbl_status.configure(text=f"Pacote '{slug}' preenchido! Revise e publique.")

    def _atualizar_lista_dicas_existentes(self):
        pasta_pt = DICAS_BASE_DIR / "pt"
        if not pasta_pt.exists():
            return
        arquivos = sorted(p.name for p in pasta_pt.glob("*.mdx"))
        if arquivos:
            self.combo_existentes.configure(values=arquivos)
            self.combo_existentes.set(arquivos[0])

    def _carregar_dica_existente(self):
        nome_arquivo = self.combo_existentes.get()
        caminho = DICAS_BASE_DIR / "pt" / nome_arquivo
        if not caminho.exists():
            messagebox.showwarning("Arquivo não encontrado", "Selecione uma dica válida na lista.")
            return

        texto = caminho.read_text(encoding="utf-8")
        partes = texto.split("---", 2)
        if len(partes) < 3:
            messagebox.showerror("Formato inválido", "O arquivo selecionado não possui cabeçalho YAML válido.")
            return

        yaml_str = partes[1]
        corpo_md = partes[2].strip()

        self._limpar_formulario()

        slug = caminho.stem
        self.ent_slug.insert(0, slug)
        self.ent_titulo.insert(0, extrair_valor_yaml(yaml_str, "title"))
        self.ent_desc.insert(0, extrair_valor_yaml(yaml_str, "description"))
        self.ent_bairro.insert(0, extrair_valor_yaml(yaml_str, "bairro"))
        self.ent_cover_alt.insert(0, extrair_valor_yaml(yaml_str, "coverAlt"))
        self.ent_reel.insert(0, extrair_valor_yaml(yaml_str, "reelUrl"))
        self.ent_endereco.insert(0, extrair_valor_yaml(yaml_str, "endereco"))
        self.ent_horario.insert(0, extrair_valor_yaml(yaml_str, "horario"))
        self.ent_ingresso.insert(0, extrair_valor_yaml(yaml_str, "ingresso"))
        self.ent_transporte.insert(0, extrair_valor_yaml(yaml_str, "transporte"))
        self.ent_maps.insert(0, extrair_valor_yaml(yaml_str, "mapsUrl"))

        pub_orig = extrair_valor_yaml(yaml_str, "pubDate")
        if pub_orig:
            self.pub_date_original = pub_orig

        regiao_id = extrair_valor_yaml(yaml_str, "regiao")
        mapa_inverso = {r[1]: r[0] for r in REGIOES}
        if regiao_id in mapa_inverso:
            self.combo_regiao.set(mapa_inverso[regiao_id])

        self.var_gratuito.set("gratuito: true" in yaml_str)
        self.var_metro.set("pertoMetro: true" in yaml_str)
        self.var_chuva.set("diaDeChuva: true" in yaml_str)
        self.var_criancas.set("comCriancas: true" in yaml_str)
        self.var_pordosol.set("porDoSol: true" in yaml_str)

        if (ASSETS_DIR / f"{slug}.webp").exists():
            self.lbl_imagem.configure(text=f"Capa atual mantida ({slug}.webp)", text_color="#15803D")

        self.txt_conteudo.delete("1.0", "end")
        self.txt_conteudo.insert("1.0", corpo_md)
        self.lbl_status.configure(text=f"Editando '{nome_arquivo}'.")

    def _limpar_formulario(self):
        self.pub_date_original = None
        self.traducoes_importadas = None
        self.chk_traduzir.configure(
            text="Publicar também versões em Inglês (EN), Espanhol (ES) e Francês (FR)"
        )
        for campo in (
            self.ent_titulo,
            self.ent_slug,
            self.ent_bairro,
            self.ent_endereco,
            self.ent_horario,
            self.ent_ingresso,
            self.ent_transporte,
            self.ent_maps,
            self.ent_reel,
            self.ent_cover_alt,
            self.ent_desc,
        ):
            campo.delete(0, "end")

        self.ent_data.delete(0, "end")
        self.ent_data.insert(0, date.today().isoformat())
        self.combo_regiao.set(REGIOES[0][0])

        for var in (self.var_gratuito, self.var_metro, self.var_chuva, self.var_criancas, self.var_pordosol):
            var.set(False)

        self.caminho_imagem = None
        self.lbl_imagem.configure(text="Nenhuma foto selecionada (opcional)", text_color="#475569")

        self.txt_roteiro.delete("1.0", "end")
        self.txt_conteudo.delete("1.0", "end")
        self.txt_conteudo.insert("1.0", TEMPLATE_MARKDOWN)
        self.lbl_status.configure(text="Formulário limpo. Pronto para nova dica.")

    def _atualizar_slug_auto(self, _event=None):
        if self.pub_date_original:
            return
        titulo = self.ent_titulo.get()
        base = titulo.split(":")[0] if ":" in titulo else titulo
        slug = gerar_slug(base)
        self.ent_slug.delete(0, "end")
        self.ent_slug.insert(0, slug)

    def _selecionar_imagem(self):
        arquivo = filedialog.askopenfilename(
            title="Escolha a foto de capa",
            filetypes=[("Imagens", "*.jpg *.jpeg *.png *.webp")],
        )
        if arquivo:
            self.caminho_imagem = Path(arquivo)
            self.lbl_imagem.configure(text=self.caminho_imagem.name, text_color="#15803D")

    def _configurar_chave_ia(self):
        dialog = ctk.CTkInputDialog(
            text="Cole sua chave de API do Google AI Studio (Gemini):",
            title="Configurar IA Gemini",
        )
        nova_chave = dialog.get_input()
        if nova_chave:
            self._salvar_api_key(nova_chave)
            messagebox.showinfo("Salvo", "Chave de API salva com sucesso!")

    def _gerar_com_ia(self):
        if not TEM_GEMINI:
            messagebox.showerror("Biblioteca ausente", "Instale com: python -m pip install google-genai")
            return
        if not self.api_key:
            self._configurar_chave_ia()
            if not self.api_key:
                return

        roteiro = self.txt_roteiro.get("1.0", "end").strip()
        texto_existente = self.txt_conteudo.get("1.0", "end").strip()
        titulo_atual = self.ent_titulo.get().strip()

        if not roteiro and not titulo_atual:
            messagebox.showwarning("Atenção", "Preencha ao menos o Título ou cole anotações/roteiro antes de gerar.")
            return

        self.btn_gerar_ia.configure(state="disabled", text="Gerando guia...")
        self.lbl_status.configure(text="Gerando guia completo (650–900 palavras) com Gemini...")
        self.update()

        contexto_dados = (
            f"Título atual: {titulo_atual}\n"
            f"Bairro: {self.ent_bairro.get().strip() or 'Rio de Janeiro'}\n"
            f"Endereço: {self.ent_endereco.get().strip()}\n"
            f"Horário: {self.ent_horario.get().strip()}\n"
            f"Ingresso: {self.ent_ingresso.get().strip()}\n"
            f"Transporte: {self.ent_transporte.get().strip()}\n"
        )

        prompt = f"""
Você é editor-chefe do guia turístico Dicas Rio (@rj.dicas). Escreva um guia completo, prático, direto e otimizado para ranqueamento no Google (SEO) com **650 a 900 palavras**, ideal para leitura rápida no celular.

REGRAS EDITORIAIS OBRIGATÓRIAS:
1. TOM IMPESSOAL E OBJETIVO: Nunca use primeira pessoa ("eu fui", "quando visitei", "minha experiência"). Escreva como guia editorial confiável.
2. NÃO REPITA A TABELA DE SERVIÇO RÁPIDO: O site já renderiza um cartão lateral/superior com endereço, horário, ingresso e botão do Google Maps. Comece o Markdown direto com a resposta rápida e o veredito.
3. ESTRUTURA OBRIGATÓRIA DO MARKDOWN:
   - Parágrafo inicial direto: **Resposta rápida: sim/depende.** Resumindo em 2 a 3 linhas se vale a pena, custo, tempo médio de visita (ex: 30 min, 2h) e com que passeio combina.
   - `## Vale a pena?` com duas listas curtas: **Vale se você:** (3 bullets) e **Pode pular se você:** (3 bullets).
   - `## O que é e o que ver por lá` (contexto histórico factual e destaques principais).
   - `## Como chegar e melhor horário` (detalhando metrô/VLT/app e melhores horários para fotos sem fila e luz boa).
   - `## Segurança e dicas práticas` (orientações realistas de segurança no Rio, calçado, água, lotação).
   - `## O que fazer por perto` (3 a 4 atrações próximas no mesmo bairro/região + sugestão de mini-roteiro de meio dia).
   - `## Perguntas frequentes` (6 a 7 perguntas objetivas em **negrito** seguidas de resposta curta de 1 a 2 linhas — ótimo para Featured Snippets do Google).
4. PRECISÃO FACTUAL: Use apenas fatos históricos e dados amplamente confirmados. Não invente preços exatos se não foram informados.

Dados do passeio:
{contexto_dados}

Roteiro / Anotações extras:
{roteiro or 'Gerar guia completo com base nos dados oficiais do ponto turístico acima.'}

Rascunho atual (se houver, expanda e melhore mantendo os fatos):
{texto_existente if texto_existente != TEMPLATE_MARKDOWN.strip() else ''}

Responda EXATAMENTE neste formato JSON (sem crases markdown em volta):
{{
  "title": "Título SEO focado em busca (máx 68 caracteres, ex: Nome do Lugar: vale a pena? Guia completo)",
  "description": "Meta-descrição atrativa para Google e WhatsApp (máx 155 caracteres)",
  "coverAlt": "Descrição objetiva da cena para atributo alt da foto",
  "markdown": "Texto completo em Markdown seguindo rigorosamente a estrutura acima (650 a 900 palavras)"
}}
"""
        try:
            texto_resp = self._chamar_gemini_seguro(prompt, timeout_seg=45, tentativas=6)
            texto_resp = re.sub(r"^```json\s*|\s*```$", "", texto_resp)
            dados = json.loads(texto_resp)

            if dados.get("title"):
                self.ent_titulo.delete(0, "end")
                self.ent_titulo.insert(0, dados["title"])
                self._atualizar_slug_auto()
            if dados.get("description"):
                self.ent_desc.delete(0, "end")
                self.ent_desc.insert(0, dados["description"][:160])
            if dados.get("coverAlt") and not self.ent_cover_alt.get().strip():
                self.ent_cover_alt.delete(0, "end")
                self.ent_cover_alt.insert(0, dados["coverAlt"])
            if dados.get("markdown"):
                self.txt_conteudo.delete("1.0", "end")
                self.txt_conteudo.insert("1.0", dados["markdown"])

            self.traducoes_importadas = None
            qtd_palavras = len(dados.get("markdown", "").split())
            self.lbl_status.configure(text=f"Guia gerado com sucesso ({qtd_palavras} palavras)! Revise antes de publicar.")
        except Exception as e:
            messagebox.showerror("Erro na IA", f"Não foi possível gerar o texto:\n{e}")
            self.lbl_status.configure(text="Erro ao gerar com IA.")
        finally:
            self.btn_gerar_ia.configure(state="normal", text="Gerar Guia Completo com IA")

    def _traduzir_dados(self, dados_pt: dict) -> dict | None:
        if not TEM_GEMINI or not self.api_key:
            return None

        prompt = f"""
Você é um editor de turismo internacional do guia Dicas Rio (Rio de Janeiro).
Traduza e adapte naturalmente todo o conteúdo abaixo do Português para Inglês (en), Espanhol (es) e Francês (fr), mantendo a mesma profundidade, todos os subtítulos, listas e perguntas frequentes (FAQ).

Regras importantes:
- Mantenha nomes próprios de lugares famosos do Rio reconhecíveis (ex: Santa Teresa, Copacabana, Pão de Açúcar / Sugarloaf Mountain / Pan de Azúcar / Pain de Sucre).
- Mantenha toda a estrutura Markdown (## subtítulos, * listas, **negrito**) intacta e sem resumir nenhum parágrafo.
- Mantenha o endereço postal brasileiro legível para motoristas de aplicativo, traduzindo apenas complementos se necessário.

Conteúdo original em Português:
{json.dumps(dados_pt, ensure_ascii=False, indent=2)}

Responda EXATAMENTE neste formato JSON (sem crases markdown em volta):
{{
  "en": {{
    "title": "...",
    "description": "...",
    "coverAlt": "...",
    "bairro": "...",
    "horario": "...",
    "ingresso": "...",
    "transporte": "...",
    "markdown": "..."
  }},
  "es": {{
    "title": "...",
    "description": "...",
    "coverAlt": "...",
    "bairro": "...",
    "horario": "...",
    "ingresso": "...",
    "transporte": "...",
    "markdown": "..."
  }},
  "fr": {{
    "title": "...",
    "description": "...",
    "coverAlt": "...",
    "bairro": "...",
    "horario": "...",
    "ingresso": "...",
    "transporte": "...",
    "markdown": "..."
  }}
}}
"""
        texto_resp = self._chamar_gemini_seguro(prompt, timeout_seg=60, tentativas=6)
        texto_resp = re.sub(r"^```json\s*|\s*```$", "", texto_resp)
        return json.loads(texto_resp)

    def _converter_imagem_webp(self, slug: str) -> str | None:
        if not self.caminho_imagem or not self.caminho_imagem.exists():
            return None

        ASSETS_DIR.mkdir(parents=True, exist_ok=True)
        destino = ASSETS_DIR / f"{slug}.webp"

        img = Image.open(self.caminho_imagem).convert("RGB")
        largura_max = 1000
        if img.width > largura_max:
            proporcao = largura_max / img.width
            nova_altura = int(img.height * proporcao)
            img = img.resize((largura_max, nova_altura), Image.LANCZOS)

        img.save(destino, "WEBP", quality=85)
        return f"../../../assets/dicas/{slug}.webp"

    def _montar_conteudo_mdx(
        self,
        titulo: str,
        desc: str,
        data_pub: str,
        data_atualizacao: str | None,
        cover_relativo: str | None,
        cover_alt: str,
        regiao_id: str,
        bairro: str,
        endereco: str,
        horario: str,
        ingresso: str,
        transporte: str,
        maps_url: str,
        reel_url: str,
        corpo: str,
    ) -> str:
        linhas_yaml = [
            "---",
            f'title: "{escapar_yaml(titulo)}"',
            f'description: "{escapar_yaml(desc)}"',
            f"pubDate: {data_pub}",
        ]
        if data_atualizacao and data_atualizacao != data_pub:
            linhas_yaml.append(f"updatedDate: {data_atualizacao}")

        if cover_relativo:
            linhas_yaml.append(f'cover: "{cover_relativo}"')
            linhas_yaml.append(f'coverAlt: "{escapar_yaml(cover_alt)}"')

        linhas_yaml.extend([
            f'regiao: "{regiao_id}"',
            f'bairro: "{escapar_yaml(bairro)}"',
            f"gratuito: {'true' if self.var_gratuito.get() else 'false'}",
            f"pertoMetro: {'true' if self.var_metro.get() else 'false'}",
            f"diaDeChuva: {'true' if self.var_chuva.get() else 'false'}",
            f"comCriancas: {'true' if self.var_criancas.get() else 'false'}",
            f"porDoSol: {'true' if self.var_pordosol.get() else 'false'}",
        ])

        if reel_url:
            linhas_yaml.append(f'reelUrl: "{escapar_yaml(reel_url)}"')

        linhas_yaml.extend([
            "servico:",
            f'  endereco: "{escapar_yaml(endereco)}"',
            f'  horario: "{escapar_yaml(horario)}"',
            f'  ingresso: "{escapar_yaml(ingresso)}"',
            f'  transporte: "{escapar_yaml(transporte)}"',
            f'  mapsUrl: "{escapar_yaml(maps_url)}"',
            "---",
            "",
            corpo,
            "",
        ])
        return "\n".join(linhas_yaml)

    def _salvar_e_publicar(self, fazer_push: bool):
        titulo = self.ent_titulo.get().strip()
        slug = gerar_slug(self.ent_slug.get().strip())
        data_campo = self.ent_data.get().strip()
        data_pub = self.pub_date_original or data_campo
        data_atualizacao = data_campo if self.pub_date_original else None

        regiao_label = self.combo_regiao.get()
        regiao_id = dict(REGIOES).get(regiao_label, "zona-sul")
        bairro = self.ent_bairro.get().strip()
        desc = self.ent_desc.get().strip()
        endereco = self.ent_endereco.get().strip()
        horario = self.ent_horario.get().strip()
        ingresso = self.ent_ingresso.get().strip()
        transporte = self.ent_transporte.get().strip()
        maps_url = self.ent_maps.get().strip()
        reel_url = self.ent_reel.get().strip()
        cover_alt = self.ent_cover_alt.get().strip() or titulo
        corpo = self.txt_conteudo.get("1.0", "end").strip()

        obrigatorios = [titulo, slug, data_campo, bairro, desc, endereco, horario, ingresso, transporte, maps_url, corpo]
        if any(not campo for campo in obrigatorios):
            messagebox.showwarning("Campos obrigatórios", "Preencha todos os campos marcados com * antes de salvar.")
            return

        if not maps_url.startswith("http"):
            messagebox.showwarning("Link inválido", "O link do Google Maps deve começar com https://")
            return

        if reel_url and "/share/" in reel_url:
            messagebox.showwarning(
                "Link de Reel encurtado",
                "Links '/share/' do app não funcionam no player.\nAbra o link no navegador primeiro e copie a URL final contendo '/reel/CODIGO/'.",
            )
            return

        pasta_pt = DICAS_BASE_DIR / "pt"
        pasta_pt.mkdir(parents=True, exist_ok=True)
        arquivo_pt = pasta_pt / f"{slug}.mdx"

        if arquivo_pt.exists() and not self.pub_date_original:
            if not messagebox.askyesno("Sobrescrever?", f"Já existe uma dica com o slug '{slug}.mdx'. Deseja substituir?"):
                return

        try:
            cover_relativo = self._converter_imagem_webp(slug)
        except Exception as e:
            messagebox.showerror("Erro na imagem", f"Falha ao processar a foto de capa:\n{e}")
            return

        if not cover_relativo and (ASSETS_DIR / f"{slug}.webp").exists():
            cover_relativo = f"../../../assets/dicas/{slug}.webp"

        conteudo_pt = self._montar_conteudo_mdx(
            titulo=titulo,
            desc=desc,
            data_pub=data_pub,
            data_atualizacao=data_atualizacao,
            cover_relativo=cover_relativo,
            cover_alt=cover_alt,
            regiao_id=regiao_id,
            bairro=bairro,
            endereco=endereco,
            horario=horario,
            ingresso=ingresso,
            transporte=transporte,
            maps_url=maps_url,
            reel_url=reel_url,
            corpo=corpo,
        )
        arquivo_pt.write_text(conteudo_pt, encoding="utf-8")
        idiomas_salvos = ["pt"]

        # Tradução automática para EN, ES e FR (usa o pacote importado se existir, sem chamar API)
        if self.var_traduzir.get():
            traducoes = self.traducoes_importadas
            if not traducoes:
                if not TEM_GEMINI or not self.api_key:
                    messagebox.showwarning(
                        "Chave Gemini ausente",
                        "A versão em Português foi salva, mas configure sua chave API ou importe um pacote JSON com traduções.",
                    )
                else:
                    self.lbl_status.configure(text="Traduzindo guia completo para Inglês, Espanhol e Francês...")
                    self.update()
                    try:
                        traducoes = self._traduzir_dados({
                            "title": titulo,
                            "description": desc,
                            "coverAlt": cover_alt,
                            "bairro": bairro,
                            "horario": horario,
                            "ingresso": ingresso,
                            "transporte": transporte,
                            "markdown": corpo,
                        })
                    except Exception as e:
                        messagebox.showerror(
                            "Erro na tradução",
                            f"A dica em Português foi salva, mas houve erro ao traduzir:\n{e}",
                        )

            if traducoes:
                for codigo_lang in ["en", "es", "fr"]:
                    item = traducoes.get(codigo_lang)
                    if not item:
                        continue
                    pasta_lang = DICAS_BASE_DIR / codigo_lang
                    pasta_lang.mkdir(parents=True, exist_ok=True)
                    conteudo_lang = self._montar_conteudo_mdx(
                        titulo=item.get("title", titulo),
                        desc=item.get("description", desc),
                        data_pub=data_pub,
                        data_atualizacao=data_atualizacao,
                        cover_relativo=cover_relativo,
                        cover_alt=item.get("coverAlt", cover_alt),
                        regiao_id=regiao_id,
                        bairro=item.get("bairro", bairro),
                        endereco=endereco,
                        horario=item.get("horario", horario),
                        ingresso=item.get("ingresso", ingresso),
                        transporte=item.get("transporte", transporte),
                        maps_url=maps_url,
                        reel_url=reel_url,
                        corpo=item.get("markdown", corpo),
                    )
                    (pasta_lang / f"{slug}.mdx").write_text(conteudo_lang, encoding="utf-8")
                    idiomas_salvos.append(codigo_lang)

        self._atualizar_lista_dicas_existentes()
        lista_idiomas_str = ", ".join(i.upper() for i in idiomas_salvos)

        if not fazer_push:
            self.lbl_status.configure(text=f"Salvo localmente ({lista_idiomas_str}): {slug}.mdx")
            messagebox.showinfo("Salvo!", f"Dica salva nos idiomas: {lista_idiomas_str}")
            return

        self.lbl_status.configure(text="Enviando para o GitHub / Cloudflare Pages...")
        self.update()

        try:
            subprocess.run(["git", "add", "."], cwd=BASE_DIR, check=True, capture_output=True, text=True)
            subprocess.run(["git", "commit", "-m", f"Publica guia SEO ({lista_idiomas_str}): {titulo}"], cwd=BASE_DIR, check=True, capture_output=True, text=True)
            subprocess.run(["git", "pull", "--rebase"], cwd=BASE_DIR, check=True, capture_output=True, text=True)
            subprocess.run(["git", "push"], cwd=BASE_DIR, check=True, capture_output=True, text=True)
            self.lbl_status.configure(text=f"Publicado ({lista_idiomas_str})! No ar em ~1 min: /{slug}")
            messagebox.showinfo(
                "Publicado!",
                f"Guia publicado nos idiomas: {lista_idiomas_str}\n\n"
                f"URLs atualizadas:\n"
                f"• /{slug}\n"
                f"• /en/{slug}\n"
                f"• /es/{slug}\n"
                f"• /fr/{slug}",
            )
        except subprocess.CalledProcessError as e:
            detalhe = e.stderr or e.stdout or str(e)
            self.lbl_status.configure(text="Arquivos salvos, mas houve erro no Git Push.")
            messagebox.showerror(
                "Erro no Git",
                f"Os arquivos foram salvos localmente ({lista_idiomas_str}), mas o envio ao GitHub falhou:\n\n{detalhe}",
            )


if __name__ == "__main__":
    app = PublicadorDicasApp()
    app.mainloop()