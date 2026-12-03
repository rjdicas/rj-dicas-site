import os
import re
import json
import unicodedata
import subprocess
from datetime import date
import tkinter as tk
from tkinter import filedialog, messagebox
import customtkinter as ctk
from PIL import Image
from google import genai
from google.genai import types

# Configurações do projeto
PASTA_PROJETO = os.path.dirname(os.path.abspath(__file__))
PASTA_DICAS = os.path.join(PASTA_PROJETO, "src", "content", "dicas")
PASTA_IMAGENS = os.path.join(PASTA_PROJETO, "src", "assets", "dicas")
ARQUIVO_CONFIG = os.path.join(PASTA_PROJETO, ".publicador_config.json")

GEMINI_MODEL = "gemini-3.8-flash"

IDIOMAS_TRADUCAO = {
    "en": "Inglês (en-US)",
    "es": "Espanhol (es-ES)",
    "fr": "Francês (fr-FR)",
    "ja": "Japonês (ja-JP)",
    "zh": "Chinês Simplificado / Mandarim (zh-CN)",
}

PARCEIROS_OPCOES = ["mercadolivre", "amazon", "getyourguide", "awin", "outro"]

ctk.set_appearance_mode("light")
ctk.set_default_color_theme("blue")


def gerar_slug(texto: str) -> str:
    texto = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode("utf-8")
    texto = re.sub(r"[^\w\s-]", "", texto.lower())
    return re.sub(r"[-\s]+", "-", texto).strip("-")


def escapar_yaml(texto: str) -> str:
    return texto.replace("\\", "\\\\").replace('"', '\\"').strip()


def carregar_chave_salva() -> str:
    if os.environ.get("GEMINI_API_KEY"):
        return os.environ["GEMINI_API_KEY"].strip()
    if os.path.exists(ARQUIVO_CONFIG):
        try:
            with open(ARQUIVO_CONFIG, "r", encoding="utf-8") as f:
                dados = json.load(f)
                return dados.get("gemini_api_key", "").strip()
        except Exception:
            pass
    return ""


def salvar_chave_local(chave: str):
    dados = {}
    if os.path.exists(ARQUIVO_CONFIG):
        try:
            with open(ARQUIVO_CONFIG, "r", encoding="utf-8") as f:
                dados = json.load(f)
        except Exception:
            dados = {}
    dados["gemini_api_key"] = chave.strip()
    with open(ARQUIVO_CONFIG, "w", encoding="utf-8") as f:
        json.dump(dados, f, ensure_ascii=False, indent=2)


class PublicadorDicasApp(ctk.CTk):
    def __init__(self):
        super().__init__()
        self.title("Publicador Dicas Rio — 6 Idiomas & Afiliados")
        self.geometry("920x920")

        self.caminho_imagem_original = ""
        self.slug_manual = False
        self.afiliados_rows = []

        self.scroll = ctk.CTkScrollableFrame(self, fg_color="transparent")
        self.scroll.pack(fill="both", expand=True, padx=16, pady=12)

        # Cabeçalho
        header = ctk.CTkFrame(self.scroll, fg_color="#172554", corner_radius=12)
        header.pack(fill="x", pady=(0, 12))
        ctk.CTkLabel(
            header,
            text="Dicas Rio — Publicador Rápido (PT / EN / ES / FR / JA / ZH)",
            font=ctk.CTkFont(size=17, weight="bold"),
            text_color="#FACC15",
        ).pack(side="left", padx=16, pady=12)

        ctk.CTkButton(
            header,
            text="Colar Pacote JSON (1 Clique)",
            fg_color="#FACC15",
            text_color="#172554",
            hover_color="#FDE047",
            font=ctk.CTkFont(weight="bold"),
            command=self.colar_pacote_json,
        ).pack(side="right", padx=16, pady=10)

        # Seção IA
        ia_frame = ctk.CTkFrame(self.scroll)
        ia_frame.pack(fill="x", pady=(0, 12))

        ctk.CTkLabel(
            ia_frame,
            text="Assistente IA (Roteiro → Artigo SEO + Traduções)",
            font=ctk.CTkFont(size=14, weight="bold"),
        ).pack(anchor="w", padx=12, pady=(10, 4))

        key_row = ctk.CTkFrame(ia_frame, fg_color="transparent")
        key_row.pack(fill="x", padx=12, pady=4)
        ctk.CTkLabel(key_row, text="Chave API Gemini:", width=130, anchor="w").pack(side="left")
        self.entry_api_key = ctk.CTkEntry(key_row, show="*", placeholder_text="Cole sua GEMINI_API_KEY")
        self.entry_api_key.pack(side="left", fill="x", expand=True, padx=(0, 8))
        chave_inicial = carregar_chave_salva()
        if chave_inicial:
            self.entry_api_key.insert(0, chave_inicial)

        ctk.CTkButton(key_row, text="Salvar Chave", width=110, command=self.salvar_chave).pack(side="right")

        ctk.CTkLabel(ia_frame, text="Roteiro do vídeo / anotações brutas:").pack(anchor="w", padx=12, pady=(6, 2))
        self.txt_roteiro = ctk.CTkTextbox(ia_frame, height=90)
        self.txt_roteiro.pack(fill="x", padx=12, pady=(0, 8))

        ctk.CTkButton(
            ia_frame,
            text="Gerar Artigo em Português com IA",
            fg_color="#0369A1",
            hover_color="#075985",
            command=self.gerar_com_ia,
        ).pack(anchor="e", padx=12, pady=(0, 10))

        # Dados principais
        dados_frame = ctk.CTkFrame(self.scroll)
        dados_frame.pack(fill="x", pady=(0, 12))

        ctk.CTkLabel(
            dados_frame,
            text="Dados da Dica (Português)",
            font=ctk.CTkFont(size=14, weight="bold"),
        ).pack(anchor="w", padx=12, pady=(10, 6))

        self.entry_titulo = self._criar_campo(dados_frame, "Título SEO:*")
        self.entry_titulo.bind("<KeyRelease>", self._atualizar_slug_auto)

        self.entry_slug = self._criar_campo(dados_frame, "Slug (URL):*")
        self.entry_slug.bind("<KeyRelease>", lambda _: setattr(self, "slug_manual", True))

        self.entry_desc = self._criar_campo(dados_frame, "Descrição (SEO):*")

        row_loc = ctk.CTkFrame(dados_frame, fg_color="transparent")
        row_loc.pack(fill="x", padx=12, pady=4)
        ctk.CTkLabel(row_loc, text="Região:*", width=130, anchor="w").pack(side="left")
        self.combo_regiao = ctk.CTkComboBox(
            row_loc,
            values=["zona-sul", "centro", "barra-zona-oeste", "zona-norte", "arredores"],
            width=190,
        )
        self.combo_regiao.pack(side="left", padx=(0, 16))
        ctk.CTkLabel(row_loc, text="Bairro:*", width=60, anchor="w").pack(side="left")
        self.entry_bairro = ctk.CTkEntry(row_loc)
        self.entry_bairro.pack(side="left", fill="x", expand=True)

        # Checkboxes de situação
        checks_row = ctk.CTkFrame(dados_frame, fg_color="transparent")
        checks_row.pack(fill="x", padx=12, pady=8)
        self.var_gratuito = ctk.BooleanVar(value=False)
        self.var_metro = ctk.BooleanVar(value=False)
        self.var_chuva = ctk.BooleanVar(value=False)
        self.var_criancas = ctk.BooleanVar(value=False)
        self.var_pordosol = ctk.BooleanVar(value=False)

        for texto, var in [
            ("Gratuito", self.var_gratuito),
            ("Perto do Metrô/VLT", self.var_metro),
            ("Dia de Chuva", self.var_chuva),
            ("Com Crianças", self.var_criancas),
            ("Pôr do Sol", self.var_pordosol),
        ]:
            ctk.CTkCheckBox(checks_row, text=texto, variable=var).pack(side="left", padx=(0, 14))

        # Imagem + Crédito
        img_row = ctk.CTkFrame(dados_frame, fg_color="transparent")
        img_row.pack(fill="x", padx=12, pady=4)
        ctk.CTkLabel(img_row, text="Foto de Capa:", width=130, anchor="w").pack(side="left")
        self.lbl_imagem = ctk.CTkLabel(img_row, text="Nenhuma selecionada (ou reaproveita existente)", text_color="gray")
        self.lbl_imagem.pack(side="left", fill="x", expand=True)
        ctk.CTkButton(img_row, text="Escolher Foto", width=130, command=self.selecionar_imagem).pack(side="right")

        self.entry_cover_alt = self._criar_campo(dados_frame, "Alt da Foto:")
        self.entry_cover_credit = self._criar_campo(dados_frame, "Crédito Foto:")

        # Serviço Rápido
        servico_frame = ctk.CTkFrame(self.scroll)
        servico_frame.pack(fill="x", pady=(0, 12))
        ctk.CTkLabel(
            servico_frame,
            text="Cartão de Serviço Rápido & Reel",
            font=ctk.CTkFont(size=14, weight="bold"),
        ).pack(anchor="w", padx=12, pady=(10, 6))

        self.entry_endereco = self._criar_campo(servico_frame, "Endereço:*")
        self.entry_horario = self._criar_campo(servico_frame, "Horário:*")
        self.entry_ingresso = self._criar_campo(servico_frame, "Ingresso:*")
        self.entry_transporte = self._criar_campo(servico_frame, "Como chegar:*")
        self.entry_maps = self._criar_campo(servico_frame, "Link Google Maps:*")
        self.entry_reel = self._criar_campo(servico_frame, "Link Reel (opcional):")

        # Monetização / Links de Afiliados Múltiplos
        afiliados_frame = ctk.CTkFrame(self.scroll)
        afiliados_frame.pack(fill="x", pady=(0, 12))

        af_header = ctk.CTkFrame(afiliados_frame, fg_color="transparent")
        af_header.pack(fill="x", padx=12, pady=(10, 6))
        ctk.CTkLabel(
            af_header,
            text="Links de Afiliados (Opcional — GetYourGuide, Awin, Mercado Livre, Amazon)",
            font=ctk.CTkFont(size=14, weight="bold"),
        ).pack(side="left")

        ctk.CTkButton(
            af_header,
            text="+ Adicionar Link",
            width=130,
            fg_color="#D97706",
            hover_color="#B45309",
            command=self.adicionar_linha_afiliado,
        ).pack(side="right")

        self.container_afiliados = ctk.CTkFrame(afiliados_frame, fg_color="transparent")
        self.container_afiliados.pack(fill="x", padx=12, pady=(0, 8))

        # Corpo Markdown
        corpo_frame = ctk.CTkFrame(self.scroll)
        corpo_frame.pack(fill="x", pady=(0, 12))
        ctk.CTkLabel(
            corpo_frame,
            text="Texto do Artigo (Markdown):*",
            font=ctk.CTkFont(size=14, weight="bold"),
        ).pack(anchor="w", padx=12, pady=(10, 4))

        self.txt_markdown = ctk.CTkTextbox(corpo_frame, height=220)
        self.txt_markdown.pack(fill="x", padx=12, pady=(0, 12))

        # Rodapé de publicação
        footer = ctk.CTkFrame(self.scroll)
        footer.pack(fill="x", pady=(0, 16))

        self.var_traduzir = ctk.BooleanVar(value=True)
        ctk.CTkCheckBox(
            footer,
            text="Traduzir e publicar automaticamente em Inglês, Espanhol, Francês, Japonês e Chinês",
            variable=self.var_traduzir,
            font=ctk.CTkFont(weight="bold"),
        ).pack(anchor="w", padx=12, pady=(10, 8))

        btn_row = ctk.CTkFrame(footer, fg_color="transparent")
        btn_row.pack(fill="x", padx=12, pady=(0, 12))

        ctk.CTkButton(
            btn_row,
            text="Limpar Formulário",
            fg_color="#64748B",
            hover_color="#475569",
            width=150,
            command=self.limpar_formulario,
        ).pack(side="left")

        self.btn_publicar = ctk.CTkButton(
            btn_row,
            text="Publicar no Site (Salvar + Git Push)",
            fg_color="#16A34A",
            hover_color="#15803D",
            height=42,
            font=ctk.CTkFont(size=15, weight="bold"),
            command=self.publicar,
        )
        self.btn_publicar.pack(side="right", fill="x", expand=True, padx=(12, 0))

        self.lbl_status = ctk.CTkLabel(footer, text="", text_color="#0369A1")
        self.lbl_status.pack(anchor="w", padx=12, pady=(0, 8))

        self.pacote_pre_traduzido = None

    def _criar_campo(self, parent, rotulo: str) -> ctk.CTkEntry:
        row = ctk.CTkFrame(parent, fg_color="transparent")
        row.pack(fill="x", padx=12, pady=4)
        ctk.CTkLabel(row, text=rotulo, width=130, anchor="w").pack(side="left")
        entry = ctk.CTkEntry(row)
        entry.pack(side="left", fill="x", expand=True)
        return entry

    def adicionar_linha_afiliado(self, parceiro="mercadolivre", texto="", url=""):
        row = ctk.CTkFrame(self.container_afiliados, fg_color="transparent")
        row.pack(fill="x", pady=3)

        combo = ctk.CTkComboBox(row, values=PARCEIROS_OPCOES, width=135)
        combo.set(parceiro if parceiro in PARCEIROS_OPCOES else "outro")
        combo.pack(side="left", padx=(0, 6))

        ent_texto = ctk.CTkEntry(row, placeholder_text="Texto do botão (ex: Doleira antifurto)")
        ent_texto.pack(side="left", fill="x", expand=True, padx=(0, 6))
        if texto:
            ent_texto.insert(0, texto)

        ent_url = ctk.CTkEntry(row, placeholder_text="URL de afiliado (https://...)", width=230)
        ent_url.pack(side="left", padx=(0, 6))
        if url:
            ent_url.insert(0, url)

        item_ref = {"frame": row, "combo": combo, "texto": ent_texto, "url": ent_url}

        def remover():
            row.destroy()
            if item_ref in self.afiliados_rows:
                self.afiliados_rows.remove(item_ref)

        ctk.CTkButton(
            row,
            text="X",
            width=32,
            fg_color="#DC2626",
            hover_color="#B91C1C",
            command=remover,
        ).pack(side="right")

        self.afiliados_rows.append(item_ref)

    def coletar_afiliados(self) -> list:
        lista = []
        for item in self.afiliados_rows:
            texto = item["texto"].get().strip()
            url = item["url"].get().strip()
            parceiro = item["combo"].get().strip()
            if texto and url:
                lista.append({"parceiro": parceiro, "texto": texto, "url": url})
        return lista

    def _atualizar_slug_auto(self, _event=None):
        if not self.slug_manual:
            self.entry_slug.delete(0, "end")
            self.entry_slug.insert(0, gerar_slug(self.entry_titulo.get()))

    def salvar_chave(self):
        chave = self.entry_api_key.get().strip()
        if not chave:
            messagebox.showwarning("Aviso", "Cole uma chave API válida antes de salvar.")
            return
        salvar_chave_local(chave)
        messagebox.showinfo("Sucesso", "Chave salva localmente em .publicador_config.json.")

    def selecionar_imagem(self):
        caminho = filedialog.askopenfilename(
            title="Selecione a foto de capa",
            filetypes=[("Imagens", "*.jpg *.jpeg *.png *.webp")],
        )
        if caminho:
            self.caminho_imagem_original = caminho
            self.lbl_imagem.configure(text=os.path.basename(caminho), text_color="#0F172A")

    def limpar_formulario(self):
        self.pacote_pre_traduzido = None
        self.slug_manual = False
        self.caminho_imagem_original = ""
        self.lbl_imagem.configure(text="Nenhuma selecionada (ou reaproveita existente)", text_color="gray")
        for entry in [
            self.entry_titulo,
            self.entry_slug,
            self.entry_desc,
            self.entry_bairro,
            self.entry_cover_alt,
            self.entry_cover_credit,
            self.entry_endereco,
            self.entry_horario,
            self.entry_ingresso,
            self.entry_transporte,
            self.entry_maps,
            self.entry_reel,
        ]:
            entry.delete(0, "end")
        for var in [self.var_gratuito, self.var_metro, self.var_chuva, self.var_criancas, self.var_pordosol]:
            var.set(False)
        for item in list(self.afiliados_rows):
            item["frame"].destroy()
        self.afiliados_rows.clear()
        self.txt_markdown.delete("1.0", "end")
        self.lbl_status.configure(text="")

    def colar_pacote_json(self):
        try:
            raw = self.clipboard_get().strip()
            if raw.startswith("```"):
                raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw, flags=re.DOTALL).strip()
            dados = json.loads(raw)
        except Exception as e:
            messagebox.showerror("Erro ao ler JSON", f"A área de transferência não contém um JSON válido.\n\nDetalhe: {e}")
            return

        self.limpar_formulario()
        pt = dados.get("pt", {})

        self.entry_titulo.insert(0, pt.get("title", ""))
        self.entry_slug.insert(0, dados.get("slug", gerar_slug(pt.get("title", ""))))
        self.slug_manual = True
        self.entry_desc.insert(0, pt.get("description", ""))
        if dados.get("regiao"):
            self.combo_regiao.set(dados["regiao"])
        self.entry_bairro.insert(0, pt.get("bairro", ""))

        self.var_gratuito.set(bool(dados.get("gratuito", False)))
        self.var_metro.set(bool(dados.get("pertoMetro", False)))
        self.var_chuva.set(bool(dados.get("diaDeChuva", False)))
        self.var_criancas.set(bool(dados.get("comCriancas", False)))
        self.var_pordosol.set(bool(dados.get("porDoSol", False)))

        self.entry_cover_alt.insert(0, pt.get("coverAlt", ""))
        self.entry_cover_credit.insert(0, dados.get("coverCredit", ""))
        self.entry_endereco.insert(0, dados.get("endereco", ""))
        self.entry_horario.insert(0, pt.get("horario", ""))
        self.entry_ingresso.insert(0, pt.get("ingresso", ""))
        self.entry_transporte.insert(0, pt.get("transporte", ""))
        self.entry_maps.insert(0, dados.get("mapsUrl", ""))
        self.entry_reel.insert(0, dados.get("reelUrl", ""))

        for af in dados.get("afiliados", []):
            self.adicionar_linha_afiliado(
                parceiro=af.get("parceiro", "outro"),
                texto=af.get("texto", ""),
                url=af.get("url", ""),
            )

        self.txt_markdown.insert("1.0", pt.get("markdown", ""))

        prontos = {k: dados[k] for k in ("en", "es", "fr", "ja", "zh") if k in dados}
        if prontos:
            self.pacote_pre_traduzido = prontos
            idiomas_txt = ", ".join(k.upper() for k in prontos.keys())
            self.lbl_status.configure(text=f"Pacote JSON carregado com traduções prontas (PT, {idiomas_txt})!")
        else:
            self.lbl_status.configure(text="Pacote JSON carregado em Português.")

    def gerar_com_ia(self):
        chave = self.entry_api_key.get().strip()
        roteiro = self.txt_roteiro.get("1.0", "end").strip()
        if not chave:
            messagebox.showwarning("Aviso", "Informe sua chave API do Gemini primeiro.")
            return
        if not roteiro:
            messagebox.showwarning("Aviso", "Cole o roteiro ou anotações do passeio.")
            return

        self.lbl_status.configure(text="Gerando artigo otimizado com Gemini...")
        self.update()

        try:
            client = genai.Client(api_key=chave, http_options={"timeout": 45000})
            prompt = f"""
Você é redator editorial do guia turístico Dicas Rio (dicasrio.com.br).
Use sempre a grafia "rolé" (com acento agudo) caso utilize essa gíria.
Com base nas anotações abaixo, retorne APENAS um JSON válido (sem blocos markdown) com as chaves:
- title (título SEO até 65 caracteres)
- description (meta-descrição até 155 caracteres)
- coverAlt (descrição acessível da foto de capa)
- bairro (nome do bairro)
- endereco (endereço completo se mencionado)
- horario (horário de funcionamento se mencionado)
- ingresso (valor ou "Entrada gratuita")
- transporte (como chegar de metrô, VLT, barca ou ônibus)
- markdown (artigo prático em Markdown com **Resumo rápido:** no início, subtítulos ## O que esperar, ## O que ver por lá, ## Como chegar e melhor horário, ## Dicas práticas e ## Perguntas frequentes)

Anotações:
{roteiro}
"""
            resp = client.models.generate_content(
                model=GEMINI_MODEL,
                contents=prompt,
                config=types.GenerateContentConfig(response_mime_type="application/json"),
            )
            dados = json.loads(resp.text)

            for campo, chave_json in [
                (self.entry_titulo, "title"),
                (self.entry_desc, "description"),
                (self.entry_cover_alt, "coverAlt"),
                (self.entry_bairro, "bairro"),
                (self.entry_endereco, "endereco"),
                (self.entry_horario, "horario"),
                (self.entry_ingresso, "ingresso"),
                (self.entry_transporte, "transporte"),
            ]:
                if dados.get(chave_json):
                    campo.delete(0, "end")
                    campo.insert(0, dados[chave_json])

            self._atualizar_slug_auto()
            if dados.get("markdown"):
                self.txt_markdown.delete("1.0", "end")
                self.txt_markdown.insert("1.0", dados["markdown"])

            self.lbl_status.configure(text="Artigo gerado com sucesso! Revise os campos antes de publicar.")
        except Exception as e:
            messagebox.showerror("Erro na IA", f"Falha ao gerar texto: {e}")
            self.lbl_status.configure(text="")

    def _traduzir_pacote(self, payload_pt: dict, idioma_nome: str) -> dict:
        chave = self.entry_api_key.get().strip()
        if not chave:
            raise ValueError("Chave API do Gemini necessária para traduzir automaticamente.")

        client = genai.Client(api_key=chave, http_options={"timeout": 45000})
        prompt = f"""
Traduza e adapte naturalmente para {idioma_nome} os campos turísticos abaixo do guia Dicas Rio (Rio de Janeiro).
Mantenha nomes próprios de bairros, estações de metrô e atrações reconhecíveis, mantendo a formatação Markdown intacta.
Retorne APENAS um JSON válido com as mesmas chaves do objeto de entrada.

Objeto:
{json.dumps(payload_pt, ensure_ascii=False)}
"""
        resp = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(response_mime_type="application/json"),
        )
        return json.loads(resp.text)

    def _processar_imagem(self, slug: str) -> str:
        os.makedirs(PASTA_IMAGENS, exist_ok=True)
        destino_webp = os.path.join(PASTA_IMAGENS, f"{slug}.webp")

        if self.caminho_imagem_original:
            with Image.open(self.caminho_imagem_original) as img:
                img = img.convert("RGB")
                if img.width > 900:
                    nova_altura = int((900 / img.width) * img.height)
                    img = img.resize((900, nova_altura), Image.Resampling.LANCZOS)
                img.save(destino_webp, "WEBP", quality=84, method=6)
            return f"../../../assets/dicas/{slug}.webp"

        for ext in ("webp", "jpg", "jpeg", "png"):
            existente = os.path.join(PASTA_IMAGENS, f"{slug}.{ext}")
            if os.path.exists(existente):
                return f"../../../assets/dicas/{slug}.{ext}"

        return ""

    def _montar_mdx(self, dados_idioma: dict, comum: dict, cover_relativo: str, afiliados_idioma: list) -> str:
        linhas = [
            "---",
            f'title: "{escapar_yaml(dados_idioma["title"])}"',
            f'description: "{escapar_yaml(dados_idioma["description"])}"',
            f"pubDate: {date.today().isoformat()}",
        ]
        if cover_relativo:
            linhas.append(f'cover: "{cover_relativo}"')
            if dados_idioma.get("coverAlt"):
                linhas.append(f'coverAlt: "{escapar_yaml(dados_idioma["coverAlt"])}"')
            if comum.get("coverCredit"):
                linhas.append(f'coverCredit: "{escapar_yaml(comum["coverCredit"])}"')

        linhas.extend([
            f'regiao: "{comum["regiao"]}"',
            f'bairro: "{escapar_yaml(dados_idioma["bairro"])}"',
            f'gratuito: {"true" if comum["gratuito"] else "false"}',
            f'pertoMetro: {"true" if comum["pertoMetro"] else "false"}',
            f'diaDeChuva: {"true" if comum["diaDeChuva"] else "false"}',
            f'comCriancas: {"true" if comum["comCriancas"] else "false"}',
            f'porDoSol: {"true" if comum["porDoSol"] else "false"}',
            "servico:",
            f'  endereco: "{escapar_yaml(comum["endereco"])}"',
            f'  horario: "{escapar_yaml(dados_idioma["horario"])}"',
            f'  ingresso: "{escapar_yaml(dados_idioma["ingresso"])}"',
            f'  transporte: "{escapar_yaml(dados_idioma["transporte"])}"',
            f'  mapsUrl: "{comum["mapsUrl"]}"',
        ])

        if comum.get("reelUrl"):
            linhas.append(f'reelUrl: "{comum["reelUrl"]}"')

        if afiliados_idioma:
            linhas.append("afiliados:")
            for af in afiliados_idioma:
                linhas.append(f'  - parceiro: "{escapar_yaml(af.get("parceiro", "outro"))}"')
                linhas.append(f'    texto: "{escapar_yaml(af["texto"])}"')
                linhas.append(f'    url: "{af["url"]}"')

        linhas.extend(["---", "", dados_idioma["markdown"].strip(), ""])
        return "\n".join(linhas)

    def publicar(self):
        titulo = self.entry_titulo.get().strip()
        slug = gerar_slug(self.entry_slug.get().strip() or titulo)
        desc = self.entry_desc.get().strip()
        bairro = self.entry_bairro.get().strip()
        endereco = self.entry_endereco.get().strip()
        horario = self.entry_horario.get().strip()
        ingresso = self.entry_ingresso.get().strip()
        transporte = self.entry_transporte.get().strip()
        maps_url = self.entry_maps.get().strip()
        markdown = self.txt_markdown.get("1.0", "end").strip()

        if not all([titulo, slug, desc, bairro, endereco, horario, ingresso, transporte, maps_url, markdown]):
            messagebox.showwarning("Campos obrigatórios", "Preencha todos os campos marcados com * antes de publicar.")
            return

        self.btn_publicar.configure(state="disabled")
        self.lbl_status.configure(text="Processando imagem e salvando arquivos...")
        self.update()

        try:
            cover_relativo = self._processar_imagem(slug)
            afiliados_pt = self.coletar_afiliados()

            comum = {
                "regiao": self.combo_regiao.get().strip(),
                "gratuito": self.var_gratuito.get(),
                "pertoMetro": self.var_metro.get(),
                "diaDeChuva": self.var_chuva.get(),
                "comCriancas": self.var_criancas.get(),
                "porDoSol": self.var_pordosol.get(),
                "endereco": endereco,
                "mapsUrl": maps_url,
                "reelUrl": self.entry_reel.get().strip(),
                "coverCredit": self.entry_cover_credit.get().strip(),
            }

            dados_pt = {
                "title": titulo,
                "description": desc,
                "coverAlt": self.entry_cover_alt.get().strip() or titulo,
                "bairro": bairro,
                "horario": horario,
                "ingresso": ingresso,
                "transporte": transporte,
                "markdown": markdown,
            }

            # Salva PT
            pasta_pt = os.path.join(PASTA_DICAS, "pt")
            os.makedirs(pasta_pt, exist_ok=True)
            with open(os.path.join(pasta_pt, f"{slug}.mdx"), "w", encoding="utf-8") as f:
                f.write(self._montar_mdx(dados_pt, comum, cover_relativo, afiliados_pt))

            # Traduções EN, ES, FR, JA, ZH
            if self.var_traduzir.get():
                for cod, nome_idioma in IDIOMAS_TRADUCAO.items():
                    self.lbl_status.configure(text=f"Gerando versão em {nome_idioma}...")
                    self.update()

                    if self.pacote_pre_traduzido and cod in self.pacote_pre_traduzido:
                        dados_trad = self.pacote_pre_traduzido[cod]
                        afiliados_trad = afiliados_pt
                    else:
                        payload_para_traduzir = {
                            **dados_pt,
                            "afiliados_textos": [a["texto"] for a in afiliados_pt],
                        }
                        trad_resp = self._traduzir_pacote(payload_para_traduzir, nome_idioma)
                        dados_trad = trad_resp
                        textos_trad = trad_resp.get("afiliados_textos", [])
                        afiliados_trad = [
                            {
                                "parceiro": af["parceiro"],
                                "texto": textos_trad[i] if i < len(textos_trad) else af["texto"],
                                "url": af["url"],
                            }
                            for i, af in enumerate(afiliados_pt)
                        ]

                    pasta_lang = os.path.join(PASTA_DICAS, cod)
                    os.makedirs(pasta_lang, exist_ok=True)
                    with open(os.path.join(pasta_lang, f"{slug}.mdx"), "w", encoding="utf-8") as f:
                        f.write(self._montar_mdx(dados_trad, comum, cover_relativo, afiliados_trad))

            # Git Add, Commit & Push
            self.lbl_status.configure(text="Enviando para o GitHub (Cloudflare deploy)...")
            self.update()

            subprocess.run(["git", "add", "."], cwd=PASTA_PROJETO, check=True)
            subprocess.run(
                ["git", "commit", "-m", f"Publica dica: {titulo}"],
                cwd=PASTA_PROJETO,
                check=True,
                capture_output=True,
                text=True,
            )
            subprocess.run(["git", "pull", "--rebase"], cwd=PASTA_PROJETO, check=True)
            subprocess.run(
                ["git", "push"],
                cwd=PASTA_PROJETO,
                check=True,
                capture_output=True,
                text=True,
            )

            self.lbl_status.configure(text=f"Publicado com sucesso! URL: [https://dicasrio.com.br/](https://dicasrio.com.br/){slug}")
            messagebox.showinfo(
                "Publicado!",
                f"A dica '{titulo}' foi salva e enviada para o GitHub.\n"
                f"Em ~1 minuto estará no ar em:\n[https://dicasrio.com.br/](https://dicasrio.com.br/){slug}",
            )
        except subprocess.CalledProcessError as e:
            detalhe = e.stderr or e.stdout or str(e)
            messagebox.showerror("Erro no Git", f"Os arquivos foram salvos localmente, mas o Git falhou:\n\n{detalhe}")
            self.lbl_status.configure(text="Erro ao enviar pelo Git.")
        except Exception as e:
            messagebox.showerror("Erro", f"Ocorreu um erro durante a publicação:\n\n{e}")
            self.lbl_status.configure(text="Falha na publicação.")
        finally:
            self.btn_publicar.configure(state="normal")


if __name__ == "__main__":
    app = PublicadorDicasApp()
    app.mainloop()