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
    TEM_GEMINI = True
except ImportError:
    TEM_GEMINI = False

# Caminhos do projeto Astro
BASE_DIR = Path(__file__).resolve().parent
DICAS_BASE_DIR = BASE_DIR / "src" / "content" / "dicas"
ASSETS_DIR = BASE_DIR / "src" / "assets" / "dicas"
CONFIG_FILE = BASE_DIR / ".publicador_config.json"

GEMINI_MODEL = "gemini-2.5-flash"

REGIOES = [
    ("Zona Sul", "zona-sul"),
    ("Centro & Santa Teresa", "centro"),
    ("Barra & Zona Oeste", "barra-zona-oeste"),
    ("Zona Norte", "zona-norte"),
    ("Arredores (Niterói / Serra / Lagos)", "arredores"),
]

TEMPLATE_MARKDOWN = (
    "Introdução curta sobre o passeio.\n\n"
    "## O que ver por lá\n\n"
    "Principais atrações e destaques.\n\n"
    "## Melhor horário e dicas práticas\n\n"
    "* **Dica 1:** \n"
    "* **Combine com:** \n"
)


def gerar_slug(texto: str) -> str:
    texto_norm = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode("ascii")
    texto_limpo = re.sub(r"[^a-zA-Z0-9\s-]", "", texto_norm).strip().lower()
    return re.sub(r"[\s_-]+", "-", texto_limpo)


def escapar_yaml(texto: str) -> str:
    return texto.replace("\\", "\\\\").replace('"', '\\"').strip()


class PublicadorDicasApp(ctk.CTk):
    def __init__(self):
        super().__init__()
        ctk.set_appearance_mode("light")
        ctk.set_default_color_theme("blue")

        self.title("Publicador Dicas Rio — @rj.dicas (PT / EN / ES / FR)")
        self.geometry("1120x830")
        self.minsize(960, 720)

        self.caminho_imagem: Path | None = None
        self.api_key = self._carregar_api_key()
        self.pacote_traducoes_pronto: dict | None = None

        self._construir_interface()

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

    def _chamar_gemini_seguro(self, prompt: str, timeout_seg: int = 35, tentativas: int = 4) -> str:
        client = genai.Client(api_key=self.api_key)

        def _executar():
            resp = client.models.generate_content(
                model=GEMINI_MODEL,
                contents=prompt,
            )
            return resp.text.strip()

        ultimo_erro = None
        for tentativa in range(1, tentativas + 1):
            self.lbl_status.configure(
                text=f"Consultando Gemini IA (tentativa {tentativa}/{tentativas})..."
            )
            self.update()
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
                time.sleep(3)

        raise RuntimeError(f"O servidor do Gemini não respondeu após {tentativas} tentativas: {ultimo_erro}")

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
            text="• Publicador Multilíngue (PT • EN • ES • FR)",
            font=ctk.CTkFont(size=14),
            text_color="#E2E8F0",
        ).pack(side="left")

        ctk.CTkButton(
            header,
            text="Chave API Gemini (IA)",
            width=165,
            height=32,
            fg_color="#1E3A8A",
            hover_color="#1D4ED8",
            command=self._configurar_chave_ia,
        ).pack(side="right", padx=(6, 20))

        ctk.CTkButton(
            header,
            text="Limpar Campos",
            width=120,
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

        # Área principal com rolagem
        scroll = ctk.CTkScrollableFrame(self, fg_color="transparent")
        scroll.pack(fill="both", expand=True, padx=18, pady=14)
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

        self.ent_titulo = self._criar_campo(col_esq, "Título SEO em Português (ex: Parque das Ruínas: horários e como chegar)*")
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
        ctk.CTkLabel(f_data, text="Data (AAAA-MM-DD)*", font=ctk.CTkFont(size=12, weight="bold")).pack(anchor="w")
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
        ctk.CTkLabel(f_bairro, text="Bairro* (ex: Santa Teresa)", font=ctk.CTkFont(size=12, weight="bold")).pack(anchor="w")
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
        self.ent_reel = self._criar_campo(col_esq, "Link do Post/Reel no Instagram (opcional)")

        # ================= COLUNA DIREITA: IMAGEM, IA E TEXTO =================
        col_dir = ctk.CTkFrame(scroll, fg_color="white", corner_radius=14)
        col_dir.grid(row=0, column=1, sticky="nsew", padx=(8, 0), pady=4)

        ctk.CTkLabel(
            col_dir,
            text="2. Foto de Capa, IA e Conteúdo do Artigo",
            font=ctk.CTkFont(size=16, weight="bold"),
            text_color="#172554",
        ).pack(anchor="w", padx=16, pady=(14, 10))

        # Seleção de Foto de Capa
        frame_img = ctk.CTkFrame(col_dir, fg_color="#F8FAFC", corner_radius=10)
        frame_img.pack(fill="x", padx=16, pady=(0, 6))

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
        self.ent_cover_credit = self._criar_campo(
            col_dir,
            "Crédito / Atribuição da foto (opcional — ex: Foto: Autor / Wikimedia Commons CC BY-SA 4.0)",
        )

        # Assistente IA a partir do roteiro do Reel
        frame_ia = ctk.CTkFrame(col_dir, fg_color="#FEFCE8", border_width=1, border_color="#FACC15", corner_radius=10)
        frame_ia.pack(fill="x", padx=16, pady=8)

        top_ia = ctk.CTkFrame(frame_ia, fg_color="transparent")
        top_ia.pack(fill="x", padx=10, pady=(8, 4))

        ctk.CTkLabel(
            top_ia,
            text="Roteiro do Reel / Anotações (para gerar texto em PT)",
            font=ctk.CTkFont(size=12, weight="bold"),
            text_color="#854D0E",
        ).pack(side="left")

        self.btn_gerar_ia = ctk.CTkButton(
            top_ia,
            text="Gerar Artigo SEO com IA",
            height=28,
            fg_color="#CA8A04",
            hover_color="#A16207",
            text_color="white",
            font=ctk.CTkFont(size=12, weight="bold"),
            command=self._gerar_com_ia,
        )
        self.btn_gerar_ia.pack(side="right")

        self.txt_roteiro = ctk.CTkTextbox(frame_ia, height=65, font=ctk.CTkFont(size=12))
        self.txt_roteiro.pack(fill="x", padx=10, pady=(0, 10))

        # Meta Description
        self.ent_desc = self._criar_campo(col_dir, "Meta-descrição SEO (até 160 caracteres — aparece no Google/WhatsApp)*")

        # Corpo do Artigo Markdown
        ctk.CTkLabel(
            col_dir,
            text="Corpo do Artigo em Português (Markdown)*",
            font=ctk.CTkFont(size=12, weight="bold"),
        ).pack(anchor="w", padx=16, pady=(6, 2))

        self.txt_conteudo = ctk.CTkTextbox(col_dir, height=185, font=ctk.CTkFont(size=13))
        self.txt_conteudo.insert("1.0", TEMPLATE_MARKDOWN)
        self.txt_conteudo.pack(fill="both", expand=True, padx=16, pady=(0, 10))

        # Opção de Tradução Automática Multilíngue
        frame_trad = ctk.CTkFrame(col_dir, fg_color="#EFF6FF", border_width=1, border_color="#93C5FD", corner_radius=10)
        frame_trad.pack(fill="x", padx=16, pady=(0, 14))

        self.var_traduzir = ctk.BooleanVar(value=True)
        ctk.CTkCheckBox(
            frame_trad,
            text="Traduzir e criar automaticamente versões em Inglês (EN), Espanhol (ES) e Francês (FR) via Gemini",
            variable=self.var_traduzir,
            font=ctk.CTkFont(size=12, weight="bold"),
            text_color="#1E3A8A",
            checkbox_width=18,
            checkbox_height=18,
        ).pack(anchor="w", padx=12, pady=10)

        # ================= BARRA INFERIOR DE AÇÕES =================
        footer = ctk.CTkFrame(self, fg_color="white", corner_radius=0, height=64)
        footer.pack(fill="x", side="bottom")
        footer.pack_propagate(False)

        self.lbl_status = ctk.CTkLabel(
            footer,
            text="Pronto para criar nova dica multilíngue.",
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

    def _limpar_formulario(self):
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
            self.ent_cover_credit,
            self.ent_desc,
        ):
            campo.delete(0, "end")

        self.ent_data.delete(0, "end")
        self.ent_data.insert(0, date.today().isoformat())
        self.combo_regiao.set(REGIOES[0][0])

        for var in (self.var_gratuito, self.var_metro, self.var_chuva, self.var_criancas, self.var_pordosol):
            var.set(False)

        self.caminho_imagem = None
        self.pacote_traducoes_pronto = None
        self.lbl_imagem.configure(text="Nenhuma foto selecionada (opcional)", text_color="#475569")

        self.txt_roteiro.delete("1.0", "end")
        self.txt_conteudo.delete("1.0", "end")
        self.txt_conteudo.insert("1.0", TEMPLATE_MARKDOWN)
        self.lbl_status.configure(text="Formulário limpo. Pronto para nova dica.")

    def _importar_pacote_json(self):
        try:
            bruto = self.clipboard_get().strip()
        except Exception:
            messagebox.showwarning("Área de transferência vazia", "Copie o bloco JSON primeiro (Ctrl + C).")
            return

        bruto = re.sub(r"^```json\s*|\s*```$", "", bruto, flags=re.IGNORECASE).strip()
        try:
            dados = json.loads(bruto)
        except Exception as e:
            messagebox.showerror(
                "JSON inválido",
                f"Não foi possível ler o JSON da área de transferência:\n\n{e}",
            )
            return

        pt = dados.get("pt", dados)
        self._limpar_formulario()

        if pt.get("title"):
            self.ent_titulo.insert(0, pt["title"])
        if dados.get("slug"):
            self.ent_slug.insert(0, dados["slug"])
        else:
            self._atualizar_slug_auto()

        if dados.get("pubDate"):
            self.ent_data.delete(0, "end")
            self.ent_data.insert(0, dados["pubDate"])

        regiao_id = dados.get("regiao", "zona-sul")
        mapa_inverso = {rid: rlabel for rlabel, rid in REGIOES}
        if regiao_id in mapa_inverso:
            self.combo_regiao.set(mapa_inverso[regiao_id])

        if pt.get("bairro"):
            self.ent_bairro.insert(0, pt["bairro"])

        self.var_gratuito.set(bool(dados.get("gratuito", False)))
        self.var_metro.set(bool(dados.get("pertoMetro", False)))
        self.var_chuva.set(bool(dados.get("diaDeChuva", False)))
        self.var_criancas.set(bool(dados.get("comCriancas", False)))
        self.var_pordosol.set(bool(dados.get("porDoSol", False)))

        servico = pt.get("servico", {})
        endereco = dados.get("endereco") or pt.get("endereco") or servico.get("endereco", "")
        horario = pt.get("horario") or dados.get("horario") or servico.get("horario", "")
        ingresso = pt.get("ingresso") or dados.get("ingresso") or servico.get("ingresso", "")
        transporte = pt.get("transporte") or dados.get("transporte") or servico.get("transporte", "")
        maps_url = dados.get("mapsUrl") or pt.get("mapsUrl") or servico.get("mapsUrl", "")
        reel_url = dados.get("reelUrl") or pt.get("reelUrl", "")

        if endereco:
            self.ent_endereco.insert(0, endereco)
        if horario:
            self.ent_horario.insert(0, horario)
        if ingresso:
            self.ent_ingresso.insert(0, ingresso)
        if transporte:
            self.ent_transporte.insert(0, transporte)
        if maps_url:
            self.ent_maps.insert(0, maps_url)
        if reel_url:
            self.ent_reel.insert(0, reel_url)

        cover_alt = pt.get("coverAlt") or dados.get("coverAlt", "")
        cover_credit = dados.get("coverCredit") or pt.get("coverCredit", "")
        if cover_alt:
            self.ent_cover_alt.insert(0, cover_alt)
        if cover_credit:
            self.ent_cover_credit.insert(0, cover_credit)

        if pt.get("description"):
            self.ent_desc.insert(0, pt["description"])

        markdown = pt.get("markdown") or pt.get("conteudo", "")
        if markdown:
            self.txt_conteudo.delete("1.0", "end")
            self.txt_conteudo.insert("1.0", markdown)

        # Guarda traduções prontas se o JSON já trouxe en/es/fr
        if all(k in dados for k in ("en", "es", "fr")):
            self.pacote_traducoes_pronto = {
                "en": dados["en"],
                "es": dados["es"],
                "fr": dados["fr"],
            }
            self.lbl_status.configure(
                text="Pacote JSON multilíngue importado! Selecione a foto (opcional) e clique em Publicar."
            )
        else:
            self.lbl_status.configure(
                text="Pacote JSON importado! Selecione a foto (opcional) e clique em Publicar."
            )

    def _atualizar_slug_auto(self, _event=None):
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
        if not roteiro:
            messagebox.showwarning("Atenção", "Cole o roteiro do Reel ou anotações antes de gerar.")
            return

        self.btn_gerar_ia.configure(state="disabled", text="Gerando...")
        self.lbl_status.configure(text="Gerando artigo otimizado para SEO com Gemini...")
        self.update()

        prompt = f"""
Você é editor do guia turístico Dicas Rio (@rj.dicas). Transforme as anotações/roteiro de vídeo abaixo em um artigo prático, direto e otimizado para busca no Google (SEO) para leitura rápida no celular.

Bairro informado: {self.ent_bairro.get().strip() or 'Rio de Janeiro'}
Roteiro/Anotações:
{roteiro}

Responda EXATAMENTE neste formato JSON (sem crases markdown em volta):
{{
  "title": "Título focado em busca no Google (máx 65 caracteres, ex: Nome do Lugar no Bairro: horários e como chegar)",
  "description": "Meta-descrição atrativa para Google e WhatsApp (máx 155 caracteres)",
  "coverAlt": "Descrição objetiva da cena para atributo alt da foto",
  "markdown": "Texto completo em Markdown com 1 parágrafo curto de abertura e 2 a 3 subtítulos ## (O que ver por lá, Melhor horário, Dicas práticas), usando parágrafos curtos de até 3 linhas."
}}
"""
        try:
            texto_resp = self._chamar_gemini_seguro(prompt, timeout_seg=35, tentativas=4)
            texto_resp = re.sub(r"^```json\s*|\s*```$", "", texto_resp)
            dados = json.loads(texto_resp)

            self.pacote_traducoes_pronto = None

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

            self.lbl_status.configure(text="Texto SEO gerado com sucesso! Revise antes de publicar.")
        except Exception as e:
            messagebox.showerror("Erro na IA", f"Não foi possível gerar o texto:\n{e}")
            self.lbl_status.configure(text="Erro ao gerar com IA.")
        finally:
            self.btn_gerar_ia.configure(state="normal", text="Gerar Artigo SEO com IA")

    def _traduzir_dados(self, dados_pt: dict) -> dict | None:
        if not TEM_GEMINI or not self.api_key:
            return None

        prompt = f"""
Você é um editor de turismo internacional do guia Dicas Rio (Rio de Janeiro).
Traduza e adapte naturalmente os campos abaixo do Português para Inglês (en), Espanhol (es) e Francês (fr).
Regras importantes:
- Mantenha nomes próprios de lugares famosos do Rio reconhecíveis (ex: Santa Teresa, Copacabana, Pão de Açúcar / Sugarloaf Mountain / Pan de Azúcar / Pain de Sucre).
- Mantenha a estrutura Markdown (## subtítulos, * listas, **negrito**) intacta.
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
        texto_resp = self._chamar_gemini_seguro(prompt, timeout_seg=45, tentativas=4)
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
        cover_relativo: str | None,
        cover_alt: str,
        cover_credit: str,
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
        if cover_relativo:
            linhas_yaml.append(f'cover: "{cover_relativo}"')
            linhas_yaml.append(f'coverAlt: "{escapar_yaml(cover_alt)}"')
        if cover_credit:
            linhas_yaml.append(f'coverCredit: "{escapar_yaml(cover_credit)}"')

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
        data_pub = self.ent_data.get().strip()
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
        cover_credit = self.ent_cover_credit.get().strip()
        corpo = self.txt_conteudo.get("1.0", "end").strip()

        obrigatorios = [titulo, slug, data_pub, bairro, desc, endereco, horario, ingresso, transporte, maps_url, corpo]
        if any(not campo for campo in obrigatorios):
            messagebox.showwarning("Campos obrigatórios", "Preencha todos os campos marcados com * antes de salvar.")
            return

        if not maps_url.startswith("http"):
            messagebox.showwarning("Link inválido", "O link do Google Maps deve começar com https://")
            return

        if reel_url and "/share/" in reel_url:
            messagebox.showwarning(
                "Link de Reel encurtado",
                "Links '/share/' do app não funcionam no player.\nAbra o link no navegador primeiro e copie a URL final contendo '/reel/CODIGO/' ou '/p/CODIGO/'.",
            )
            return

        pasta_pt = DICAS_BASE_DIR / "pt"
        pasta_pt.mkdir(parents=True, exist_ok=True)
        arquivo_pt = pasta_pt / f"{slug}.mdx"

        if arquivo_pt.exists():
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
            cover_relativo=cover_relativo,
            cover_alt=cover_alt,
            cover_credit=cover_credit,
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

        # Usa traduções já importadas via JSON ou traduz via Gemini
        if self.var_traduzir.get():
            traducoes = self.pacote_traducoes_pronto
            if not traducoes:
                if not TEM_GEMINI or not self.api_key:
                    messagebox.showwarning(
                        "Chave Gemini ausente",
                        "A versão em Português foi salva, mas configure sua chave API do Gemini no topo para traduzir automaticamente para EN, ES e FR.",
                    )
                else:
                    self.lbl_status.configure(text="Traduzindo automaticamente para Inglês, Espanhol e Francês...")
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
                    corpo_lang = item.get("markdown") or item.get("conteudo") or corpo
                    conteudo_lang = self._montar_conteudo_mdx(
                        titulo=item.get("title", titulo),
                        desc=item.get("description", desc),
                        data_pub=data_pub,
                        cover_relativo=cover_relativo,
                        cover_alt=item.get("coverAlt", cover_alt),
                        cover_credit=cover_credit,
                        regiao_id=regiao_id,
                        bairro=item.get("bairro", bairro),
                        endereco=endereco,
                        horario=item.get("horario", horario),
                        ingresso=item.get("ingresso", ingresso),
                        transporte=item.get("transporte", transporte),
                        maps_url=maps_url,
                        reel_url=reel_url,
                        corpo=corpo_lang,
                    )
                    (pasta_lang / f"{slug}.mdx").write_text(conteudo_lang, encoding="utf-8")
                    idiomas_salvos.append(codigo_lang)

        lista_idiomas_str = ", ".join(i.upper() for i in idiomas_salvos)

        if not fazer_push:
            self.lbl_status.configure(text=f"Salvo localmente ({lista_idiomas_str}): {slug}.mdx")
            messagebox.showinfo("Salvo!", f"Dica salva nos idiomas: {lista_idiomas_str}")
            return

        self.lbl_status.configure(text="Enviando para o GitHub / Cloudflare Pages...")
        self.update()

        try:
            subprocess.run(["git", "add", "."], cwd=BASE_DIR, check=True, capture_output=True, text=True)
            subprocess.run(["git", "commit", "-m", f"Publica dica ({lista_idiomas_str}): {titulo}"], cwd=BASE_DIR, check=True, capture_output=True, text=True)
            subprocess.run(["git", "pull", "--rebase"], cwd=BASE_DIR, check=True, capture_output=True, text=True)
            subprocess.run(["git", "push"], cwd=BASE_DIR, check=True, capture_output=True, text=True)
            self.lbl_status.configure(text=f"Publicado ({lista_idiomas_str})! No ar em ~1 min: /{slug}")
            messagebox.showinfo(
                "Publicado!",
                f"Dica publicada nos idiomas: {lista_idiomas_str}\n\n"
                f"URLs geradas:\n"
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