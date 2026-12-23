import { Component, ElementRef, HostListener, OnDestroy, ViewChild, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { NotificationService } from 'src/app/service/notification.service';
import { UserService } from 'src/app/service/auth/user.service';
import type { Candidato } from 'src/app/interfaces/banco-questoes';
import { EdicaoRascunho, mensagemDaApi } from '../../application/edicao-rascunho';
import type { QuestaoRevisao as Question } from '../../domain/conferencia';
import type { } from '../../domain/importacao';
import { baixar, xlsx } from 'src/app/shared/exportacao/planilha';
import { lerArquivo } from '../../infrastructure/arquivos';
import { limparMargens, LeitorOcr } from '../../infrastructure/leitura-pdf';
import { ROTULO_DO_TIPO } from '../../domain/medicao';
import { OrganizarComponent } from './organizar.component';
import { TextoBaseComponent } from './texto-base.component';
import { ConferenciaComponent } from './conferencia.component';
import { buscarFiguras, FiguraPdf } from '../../infrastructure/figuras';
import { DocumentoComponent } from './documento.component';
import { prepararPaginas, separarGabarito, separarQuestao, separarQuestoes } from '../../domain/extracao';

const CHAVE_LARGURA = 'dateca-estacao-largura-pdf';
const LARGURA_MINIMA_PDF = 240;
const LARGURA_MINIMA_EDITOR = 320;

function lerLargura(): number | null {
  const valor = Number(localStorage.getItem(CHAVE_LARGURA));
  return Number.isFinite(valor) && valor >= LARGURA_MINIMA_PDF ? valor : null;
}

function guardarLargura(largura: number | null) {
  if (largura === null) localStorage.removeItem(CHAVE_LARGURA);
  else localStorage.setItem(CHAVE_LARGURA, String(largura));
}

type Sugestao = FiguraPdf & {
  url: string;
  destino: Question | null;
  incluir: boolean;
  salva: boolean;
};

@Component({
  standalone: true,
  selector: 'app-estacao',
  providers: [EdicaoRascunho],
  imports: [OrganizarComponent, NgTemplateOutlet, FormsModule, MatIconModule, DocumentoComponent, ConferenciaComponent, TextoBaseComponent, RouterLink],
  templateUrl: './estacao.component.html',
  styleUrl: './estacao.component.scss',
})
export class EstacaoComponent implements OnDestroy {
  private edicao = inject(EdicaoRascunho);
  private router = inject(Router);
  private notifications = inject(NotificationService);
  private readonly retomar = inject(ActivatedRoute).snapshot.queryParamMap.get('rascunho');
  readonly provaId = inject(ActivatedRoute).snapshot.paramMap.get('id');
  /** O professor edita só as próprias provas importadas e volta para Minhas provas. */
  readonly admin = inject(UserService).admin;
  /** Copiar questões do banco para o editor continua com a administração. */
  get usaBanco() { return this.admin || !this.provaId; }
  get voltar() { return this.admin ? ['/admin/prova', this.provaId] : ['/admin/minhas-provas']; }
  @ViewChild(DocumentoComponent) viewer?: DocumentoComponent;
  readonly tabs = ['Questões', 'Gabarito', 'Revisão', 'Dados da prova'];
  readonly drafts = this.edicao.lista;
  readonly message = this.edicao.mensagem;
  readonly busy = this.edicao.ocupado;
  readonly status = this.edicao.situacao;
  readonly images = this.edicao.imagens;
  readonly podeDesfazer = this.edicao.podeDesfazer;
  readonly podeRefazer = this.edicao.podeRefazer;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly telaCheia = signal(false);
  readonly resumoDaMedicao = this.edicao.resumoDaMedicao;
  readonly falhaNaMedicao = this.edicao.falhaNaMedicao;
  readonly rotuloDoTipo = ROTULO_DO_TIPO;
  /** Largura do PDF em pixels, arrastada no divisor; nula segue a proporção padrão. */
  readonly larguraPdf = signal<number | null>(lerLargura());
  file?: File;
  title = '';
  tab = 0;
  index = 0;
  page = 1;
  batch = '';
  paste: string | null = null;
  duasColunas = false;
  removerMargens = true;
  margens: string[] = [];
  ocr = false;
  paginasOcr: number[] = [];
  lendoChave = signal(false);
  ordenarLote = false;
  intervalo = false;
  primeira = 1;
  ultima = 1;
  progresso = signal('');
  erroLeitura = signal('');
  leitura = prepararPaginas([], 1);
  usarRespostas = false;
  private versaoLeitura = 0;
  textoLote = '';
  paginaLote: number | null = null;
  previa = separarQuestoes('', new Set());
  students = false;
  get draft() { return this.edicao.draft; }
  get pdf() { return this.edicao.pdf; }
  get versao() { return this.edicao.versao; }
  get comparacao() { return this.edicao.comparacao; }
  readonly segmentos = this.edicao.segmentos;
  readonly falhaSegmentos = this.edicao.falhaSegmentos;
  /** Na edição de uma prova, o segmento vem da versão atual e muda na página da prova. */
  get escolheSegmento() { return !this.provaId && !this.deProfessor; }
  /** A administração corrige o rascunho de um professor aqui e decide o destino na Central de provas. */
  deProfessor = false;
  get segmento() { return this.segmentos().find(s => s.id === this.draft?.segmentoId); }
  get relatorio() { return this.edicao.relatorio; }
  readonly figuras = signal<Sugestao[]>([]);
  readonly progressoFiguras = signal('');
  readonly avisoFiguras = signal('');
  private buscaFiguras?: AbortController;
  revisando = false;

  constructor() {
    if (this.provaId) void this.open();
    else void this.iniciar();
  }
  get q() {
    return this.draft!.questions[this.index];
  }
  get allAnnulled() {
    return this.studentQuestionCount === 0;
  }
  get studentQuestionCount() {
    return this.draft!.questions.filter((q) => !q.annulled).length;
  }
  get completed() {
    return this.draft ? this.draft.questions.length - this.relatorio.erros : 0;
  }

  private async iniciar() {
    await this.edicao.listar();
    if (!this.retomar) return;
    const item = this.drafts().find(d => d.id === this.retomar);
    this.deProfessor = !item;
    await this.open(item ?? { id: this.retomar });
  }

  choose(input: HTMLInputElement) {
    this.file = input.files?.[0];
    if (this.file && !this.title.trim()) this.title = this.file.name.replace(/\.pdf$/i, '');
  }

  async open(item?: { id: string; pdf?: boolean }) {
    const aberta = await (this.provaId ? this.edicao.editarProva(this.provaId)
      : item ? this.edicao.retomar(item) : this.edicao.criar(this.title, this.file));
    if (!aberta) return;
    this.title = '';
    this.file = undefined;
    this.students = !!this.provaId;
    this.revisando = false;
    this.tab = this.index = 0;
    this.page = 1;
    this.batch = '';
    this.paste = null;
    if (this.escolheSegmento) void this.carregarSegmentos();
    const { importJobId, questions } = this.draft!;
    if (!questions.length) this.add();
    else {
      const pos = sessionStorage.getItem('dateca-pos-' + importJobId)?.split(',').map(Number);
      this.index = pos && questions[pos[0]] ? pos[0] : 0;
      this.page = pos?.[1] || this.q.sourcePageNumber || 1;
      void this.loadImages();
    }
  }

  position(page: number) {
    this.page = page;
    if (this.draft)
      sessionStorage.setItem('dateca-pos-' + this.draft.importJobId, [this.index, page].join(','));
  }
  select(index: number) {
    this.edicao.medicao.tocar();
    this.index = index;
    this.tab = 0;
    this.paste = null;
    this.message.set('');
    const page = this.q.sourcePageNumber;
    if (page && page !== this.page) void this.viewer?.pageTo(page);
    this.position(page || this.page);
    void this.loadImages();
  }
  async organizar(editor: OrganizarComponent) {
    this.busy.set(true);
    try {
      if (await this.save()) editor.abrir(this.draft!.questions);
    } finally {
      this.busy.set(false);
    }
  }
  aplicarOrganizacao(lista: Question[]) {
    const id = this.q.id;
    this.draft!.questions = lista;
    if (!lista.length) this.add();
    else this.select(Math.max(0, lista.findIndex(q => q.id === id)));
    this.changed();
    void this.save();
  }
  @HostListener('document:keydown', ['$event'])
  atalho(event: KeyboardEvent) {
    if (this.draft) this.edicao.medicao.tocar();
    if (!this.draft || this.busy() || event.isComposing || event.defaultPrevented ||
        document.querySelector('dialog[open], .cdk-overlay-pane') || this.paste !== null) return;
    const tecla = event.key.toLowerCase();
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && tecla === 's') {
      event.preventDefault();
      void this.save();
      return;
    }
    // Dentro de um campo de texto, Ctrl+Z continua sendo o desfazer do próprio navegador.
    const campo = (event.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable]');
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !campo && (tecla === 'z' || tecla === 'y')) {
      event.preventDefault();
      if (tecla === 'y' || event.shiftKey) this.refazer();
      else this.desfazer();
      return;
    }
    if (!event.altKey || event.shiftKey || event.ctrlKey || event.metaKey ||
        !['arrowup', 'arrowdown', 'n', 'r'].includes(tecla)) return;
    event.preventDefault();
    if (event.repeat) return;
    if (tecla === 'n') this.add();
    else if (tecla === 'r') this.tab = 2;
    else if (tecla === 'arrowup' && this.index > 0) this.select(this.index - 1);
    else if (tecla === 'arrowdown' && this.index + 1 < this.draft.questions.length) this.select(this.index + 1);
  }
  add() {
    const questions = this.draft!.questions;
    const number = Math.max(0, ...questions.map((q) => q.number || 0)) + 1;
    questions.push({
      number,
      statement: '',
      annulled: false,
      correctAlternativeLabel: null,
      sourcePageNumber: null,
      needsReview: false,
      images: [],
      alternatives: [...'ABCDE'].map((label) => ({ label, text: '' })),
    });
    this.select(questions.length - 1);
    this.changed();
  }
  remove() {
    const qs = this.draft!.questions;
    qs.splice(this.index, 1);
    if (!qs.length) this.add();
    else this.select(Math.min(this.index, qs.length - 1));
    this.changed();
  }
  abrirPendencia(indice: number) {
    this.revisando = true;
    this.select(indice);
  }
  proximaPendencia() {
    const proximas = this.relatorio.pendentes.filter(i => i.indice !== this.index);
    const item = proximas.find(i => i.indice > this.index) ?? proximas[0];
    if (item) this.select(item.indice);
    else this.tab = 2;
  }
  async carregarPrevia() {
    const draft = this.draft;
    for (const item of this.relatorio.ativas) {
      if (this.edicao.encerrada || this.draft !== draft || this.tab !== 2) return;
      if (item.q.images.length) await this.loadImages(item.q);
    }
  }
  answer(q: Question, value: string) {
    q.annulled = value === 'X';
    q.correctAlternativeLabel = q.annulled ? null : value || null;
    this.changed();
  }
  resize(delta: number) {
    const list = this.q.alternatives;
    if (delta > 0) list.push({ label: 'ABCDE'[list.length], text: '' });
    else {
      if (this.q.images.some(img => img.alternativeLabel === list.at(-1)?.label)) {
        this.message.set('Mova ou remova as figuras da última alternativa antes de excluí-la.');
        return;
      }
      if (list.at(-1)?.text && !confirm('Excluir a última alternativa?')) return;
      if (list.pop()?.label === this.q.correctAlternativeLabel) this.q.correctAlternativeLabel = null;
    }
    this.changed();
  }
  buscaBanco = '';
  resultados = signal<Candidato[]>([]);
  buscando = signal(false);
  avisoBanco = signal('');

  async pesquisar(comparar = false) {
    this.buscando.set(true);
    this.resultados.set([]);
    this.avisoBanco.set('');
    try {
      const texto = [this.q.sharedText?.text, this.q.statement].filter(Boolean).join('\n\n');
      const itens = comparar ? await this.edicao.compararComBanco(texto) : await this.edicao.consultarBanco(this.buscaBanco);
      this.resultados.set(itens);
      if (!itens.length) this.avisoBanco.set(comparar ? 'Nenhum enunciado com pelo menos 65% de semelhança.' : 'Nenhuma questão encontrada.');
    } catch { this.avisoBanco.set('Não foi possível consultar o banco. Tente novamente.'); }
    finally { this.buscando.set(false); }
  }

  async reutilizar(item: Candidato, modal: HTMLDialogElement) {
    if (!this.draft || this.busy()) return;
    this.busy.set(true);
    try {
      if (!await this.save()) {
        this.avisoBanco.set('Salve o rascunho antes de incluir outra questão.');
        return;
      }
      const vazio = this.campoInicialVazio;
      const copia = await this.edicao.copiarDoBanco(item.id);
      this.draft.questions = copia;
      if (vazio && copia.length === 2) {
        this.draft.questions.shift();
        this.draft.questions[0].number = 1;
      }
      this.select(this.draft.questions.length - 1);
      this.changed();
      modal.close();
      this.message.set(await this.save() ? 'Questão adicionada. Confira o conteúdo e o gabarito.' : 'Questão incluída. Salve as alterações pendentes.');
    } catch { this.avisoBanco.set('Não foi possível confirmar a cópia. Confira o rascunho antes de tentar novamente.'); }
    finally { this.busy.set(false); }
  }

  private get campoInicialVazio() {
    const q = this.q;
    return this.draft!.questions.length === 1 && q.number === 1 && !q.statement.trim() &&
      !q.images.length && !q.annulled && !q.correctAlternativeLabel && !q.needsReview &&
      !q.sharedText && !q.topic && !q.sourcePageNumber && q.alternatives.every(a => !a.text.trim());
  }
  abrirLote(dialog: HTMLDialogElement, intervalo = false) {
    this.duasColunas = this.ocr = false;
    this.removerMargens = true;
    this.ordenarLote = intervalo;
    this.intervalo = intervalo;
    this.primeira = 1;
    this.ultima = this.viewer?.pdf?.numPages || 1;
    this.limparLeitura();
    const texto = intervalo ? '' : this.viewer?.selected() || '';
    this.paginaLote = texto ? this.page : null;
    this.previa = separarQuestoes('', new Set());
    this.analisarLote(texto);
    dialog.showModal();
    if (intervalo) void this.lerPaginas();
  }
  limparLeitura() {
    ++this.versaoLeitura;
    this.margens = [];
    this.paginasOcr = [];
    this.progresso.set('');
    this.erroLeitura.set('');
    this.leitura = prepararPaginas([], 1);
    this.usarRespostas = false;
  }
  async modeloExcel(chave = false) {
    const nome = chave ? 'gabarito' : 'questoes';
    const colunas = chave ? ['Número', 'Gabarito'] : ['Número', 'Enunciado', 'A', 'B', 'C', 'D', 'E', 'Gabarito'];
    const linhas = chave ? [[1, 'B'], [2, 'X']] : [[1, 'Qual é o resultado de 2 + 2?', '3', '4', '5', '6', null, 'B']];
    try {
      baixar(await xlsx({ nome, colunas, linhas }), 'modelo-' + nome + '.xlsx');
    } catch {
      if (chave) this.message.set('Não foi possível gerar o modelo.');
      else this.erroLeitura.set('Não foi possível gerar o modelo.');
    }
  }
  async importarArquivo(input: HTMLInputElement, chave = false) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if ((chave ? this.batch : this.textoLote).trim() &&
        !confirm('Substituir o texto da prévia pelo conteúdo do arquivo? As questões do rascunho serão mantidas.')) return;
    if (chave) this.lendoChave.set(true);
    else this.progresso.set('Lendo arquivo…');
    const versao = this.versaoLeitura;
    try {
      const texto = await lerArquivo(file, chave);
      if (versao !== this.versaoLeitura) return;
      if (chave) {
        this.batch = texto;
        this.message.set('Confira o gabarito antes de aplicar as respostas.');
      } else {
        const partes = texto.split(/^\s*GABARITO(?: OFICIAL)?[ \t]*:?[ \t]*$/im);
        const mapa = partes.length === 2 ? separarGabarito(partes[1]) : null;
        this.usarRespostas = false;
        this.leitura.respostas = mapa ?? new Map();
        this.paginaLote = null;
        this.previa = separarQuestoes('', new Set());
        this.analisarLote(mapa ? partes[0] : texto);
        this.erroLeitura.set(this.previa.itens.length ? '' : 'Nenhuma questão numerada encontrada. Confira o texto abaixo.');
      }
    } catch (erro) {
      const mensagem = erro instanceof Error && /^(Confira|Use |Documento|Nenhum|O arquivo|O gabarito|Formato)/.test(erro.message)
        ? erro.message : 'Não foi possível ler o arquivo. Confira o formato e o conteúdo.';
      if (versao !== this.versaoLeitura) return;
      if (chave) this.message.set(mensagem);
      else this.erroLeitura.set(mensagem);
    } finally {
      if (chave) this.lendoChave.set(false);
      else if (versao === this.versaoLeitura) this.progresso.set('');
    }
  }
  async lerPaginas() {
    this.limparLeitura();
    this.analisarLote('');
    const viewer = this.viewer;
    const inicio = this.primeira, fim = this.ultima;
    if (!viewer?.pdf || !Number.isInteger(inicio) || !Number.isInteger(fim) ||
        inicio < 1 || fim < inicio || fim > viewer.pdf.numPages) {
      this.erroLeitura.set('Confira a página inicial e a final.');
      return;
    }
    const versao = this.versaoLeitura;
    const leitor = new LeitorOcr();
    try {
      const paginas: string[] = [];
      for (let n = inicio; n <= fim; n++) {
        this.progresso.set('Lendo página ' + n + ' de ' + fim + '…');
        let texto = await viewer.textoPagina(n, this.duasColunas);
        if (versao !== this.versaoLeitura) return;
        if (this.ocr && !texto.trim()) {
          this.progresso.set('Reconhecendo texto da página ' + n + ' de ' + fim + '…');
          texto = await leitor.reconhecer(await viewer.pdf.getPage(n), this.duasColunas);
          if (versao !== this.versaoLeitura) return;
          this.paginasOcr.push(n);
          this.edicao.medicao.leuComOcr();
        }
        paginas.push(texto);
        if (versao !== this.versaoLeitura) return;
      }
      const limpas = this.removerMargens ? limparMargens(paginas) : { paginas, removidas: [] };
      this.margens = limpas.removidas;
      this.leitura = prepararPaginas(limpas.paginas, inicio);
      this.analisarLote(this.leitura.texto);
      if (!this.previa.itens.length) this.erroLeitura.set('Nenhuma questão numerada encontrada. Confira o intervalo ou cole o texto.');
    } catch {
      if (versao === this.versaoLeitura) this.erroLeitura.set('Não foi possível ler o intervalo. Tente menos páginas.');
    } finally {
      if (versao === this.versaoLeitura) this.progresso.set('');
      await leitor.fechar();
    }
  }
  respostaLote(item: (typeof this.previa.itens)[number]) {
    const letra = this.leitura.respostas.get(item.number);
    return letra && (letra === 'X' || item.questao?.alternatives.some(a => a.label === letra)) ? letra : null;
  }
  analisarLote(texto: string) {
    this.textoLote = texto;
    const existentes = new Set<number>();
    if (!this.campoInicialVazio) {
      for (const q of this.draft!.questions) if (q.number) existentes.add(q.number);
    }
    const excluidas = new Set(this.previa.itens.filter(i => !i.aviso && !i.incluir).map(i => i.number));
    this.previa = separarQuestoes(texto, existentes);
    for (const item of this.previa.itens) if (excluidas.has(item.number)) item.incluir = false;
  }
  get selecionadas() {
    return this.previa.itens.filter(i => i.incluir && !i.aviso && i.questao);
  }
  adicionarLote(dialog: HTMLDialogElement) {
    const novas: Question[] = this.selecionadas.map(item => ({
      ...item.questao!,
      number: item.number,
      sourcePageNumber: this.leitura.origens.get(item.number) ?? this.paginaLote,
      correctAlternativeLabel: this.usarRespostas && this.respostaLote(item) !== 'X' ? this.respostaLote(item) : null,
      annulled: this.usarRespostas && this.respostaLote(item) === 'X',
      needsReview: this.paginasOcr.length > 0,
      images: [],
    }));
    if (!novas.length) return;
    const qs = this.draft!.questions;
    if (this.campoInicialVazio) qs.pop();
    qs.push(...novas);
    if (this.ordenarLote) qs.sort((a, b) => (a.number ?? Infinity) - (b.number ?? Infinity));
    const primeira = qs.indexOf(novas[0]);
    dialog.close();
    this.select(primeira);
    this.changed();
    this.message.set((novas.length === 1 ? '1 questão adicionada' : novas.length + ' questões adicionadas') +
      ' ao rascunho. Confira o gabarito.' + (this.pdf ? ' Use “Buscar figuras” se houver imagens no PDF.' : ''));
  }
  transfer(index?: number) {
    const text = this.viewer?.selected();
    if (!text) {
      this.message.set('Primeiro selecione o texto no PDF.');
      return;
    }
    this.message.set('');
    if (index === undefined) {
      this.paste = text;
      return;
    }
    if (index < 0) this.q.statement = [this.q.statement, text].filter(Boolean).join(' ');
    else {
      const alt = this.q.alternatives[index];
      alt.text = [alt.text, text].filter(Boolean).join(' ');
    }
    this.q.sourcePageNumber ??= this.page;
    this.changed();
  }
  apply() {
    const result = separarQuestao(this.paste || '');
    if (!result) {
      this.message.set('Confira o enunciado e as alternativas. Use A), B), C) em linhas separadas.');
      return;
    }
    if (this.q.images.some(img => img.alternativeLabel && !result.alternatives.some(a => a.label === img.alternativeLabel))) {
      this.message.set('O novo texto exclui uma alternativa com figura. Mova ou remova a figura antes de colar.');
      return;
    }
    Object.assign(this.q, result, { correctAlternativeLabel: null, annulled: false });
    if (this.pdf) this.q.sourcePageNumber = this.page;
    this.paste = null;
    this.message.set('');
    this.changed();
  }
  clean() {
    const clean = (s: string) =>
      s
        .trim()
        .replace(/[ \t]+/g, ' ')
        .replace(/([^\n])\n(?=[^\n])/g, '$1 ');
    this.q.statement = clean(this.q.statement);
    this.q.alternatives.forEach((a) => (a.text = clean(a.text)));
    this.changed();
  }
  applyKey() {
    const map = separarGabarito(this.batch);
    const qs = this.draft!.questions;
    if (
      !map ||
      [...map].some(([n, l]) => {
        const found = qs.filter((q) => q.number === n);
        return found.length !== 1 || (l !== 'X' && !found[0].alternatives.some((a) => a.label === l));
      })
    ) {
      this.message.set(
        'Confira os números, as letras e possíveis repetições. Nenhuma resposta foi alterada.',
      );
      return;
    }
    if (!confirm('Aplicar ' + map.size + ' respostas e substituir os gabaritos desses números?')) return;
    this.edicao.medicao.aplicouGabarito(map);
    for (const [n, l] of map)
      this.answer(
        qs.find((q) => q.number === n)!,
        l,
      );
    this.batch = '';
    this.message.set('Gabarito aplicado. Confira as respostas abaixo.');
  }
  changed() {
    this.edicao.alterado();
  }
  desfazer() {
    if (this.busy() || !this.edicao.desfazer()) return;
    this.depoisDeVoltar('Alteração desfeita.');
  }
  refazer() {
    if (this.busy() || !this.edicao.refazer()) return;
    this.depoisDeVoltar('Alteração refeita.');
  }
  private depoisDeVoltar(aviso: string) {
    const questoes = this.draft!.questions;
    if (!questoes.length) this.add();
    this.index = Math.min(this.index, this.draft!.questions.length - 1);
    this.paste = null;
    this.message.set(aviso + ' As figuras anexadas não entram no desfazer.');
  }

  async alternarTelaCheia() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await this.host.nativeElement.requestFullscreen();
    } catch {
      this.message.set('O navegador não permitiu a tela cheia.');
    }
  }
  @HostListener('document:fullscreenchange')
  mudouTelaCheia() {
    this.telaCheia.set(document.fullscreenElement === this.host.nativeElement);
  }

  /** Arrasta o divisor entre o PDF e o editor. A largura fica guardada neste navegador. */
  arrastar(inicio: PointerEvent, divisor: HTMLElement) {
    const mesa = divisor.parentElement!;
    const documento = divisor.previousElementSibling as HTMLElement;
    divisor.setPointerCapture?.(inicio.pointerId);
    const mover = (e: PointerEvent) => this.definirLargura(e.clientX - documento.getBoundingClientRect().left, mesa);
    const soltar = () => {
      divisor.removeEventListener('pointermove', mover);
      divisor.removeEventListener('pointerup', soltar);
      divisor.removeEventListener('pointercancel', soltar);
      guardarLargura(this.larguraPdf());
    };
    divisor.addEventListener('pointermove', mover);
    divisor.addEventListener('pointerup', soltar);
    divisor.addEventListener('pointercancel', soltar);
  }
  ajustarLargura(evento: KeyboardEvent, divisor: HTMLElement) {
    const mesa = divisor.parentElement!;
    const documento = divisor.previousElementSibling as HTMLElement;
    const atual = this.larguraPdf() ?? documento.getBoundingClientRect().width;
    if (evento.key === 'ArrowLeft' || evento.key === 'ArrowRight') {
      evento.preventDefault();
      this.definirLargura(atual + (evento.key === 'ArrowLeft' ? -40 : 40), mesa);
    } else if (evento.key === 'Home') {
      evento.preventDefault();
      this.larguraPdf.set(null);
    } else return;
    guardarLargura(this.larguraPdf());
  }
  private definirLargura(largura: number, mesa: HTMLElement) {
    const maximo = mesa.getBoundingClientRect().width - LARGURA_MINIMA_EDITOR - 90;
    this.larguraPdf.set(Math.round(Math.max(LARGURA_MINIMA_PDF, Math.min(largura, maximo))));
  }
  /** A medição só carrega quando a administração abre o quadro. */
  abrirMedicao(aberta: boolean, deNovo = false) {
    if (aberta && (deNovo || !this.resumoDaMedicao())) void this.edicao.carregarMedicao();
  }
  carregarSegmentos() {
    return this.edicao.carregarSegmentos();
  }
  save() {
    return this.edicao.salvar();
  }

  get figurasSelecionadas() {
    return this.figuras().filter(f => !f.salva && f.incluir && f.destino);
  }
  limparFiguras() {
    this.buscaFiguras?.abort();
    for (const figura of this.figuras()) URL.revokeObjectURL(figura.url);
    this.figuras.set([]);
    this.avisoFiguras.set('');
    this.progressoFiguras.set('');
  }
  async procurarFiguras(dialog: HTMLDialogElement) {
    const pdf = this.viewer?.pdf;
    if (!pdf || !this.draft) return;
    this.limparFiguras();
    const { signal } = this.buscaFiguras = new AbortController();
    const questoes = this.draft.questions;
    dialog.showModal();
    const falhas = await buscarFiguras(pdf, signal,
      n => this.progressoFiguras.set('Lendo página ' + n + ' de ' + pdf.numPages + '…'),
      figura => {
        const candidatas = questoes.filter(q => q.number === figura.numero && !!q.statement.trim());
        const destino = candidatas.length === 1 ? candidatas[0] : null;
        this.figuras.update(lista => [...lista, {
          ...figura, url: URL.createObjectURL(figura.png), destino,
          incluir: !!destino && !destino.images.length, salva: false,
        }]);
      });
    if (signal.aborted) return;
    this.progressoFiguras.set('');
    if (falhas.length) this.avisoFiguras.set('Leitura parcial. Confira o PDF a partir da página ' + falhas[0] + '.');
  }
  async anexarFiguras(dialog: HTMLDialogElement) {
    const selecionadas = this.figurasSelecionadas;
    if (!selecionadas.length || this.busy() || this.progressoFiguras()) return;
    this.busy.set(true);
    this.avisoFiguras.set('');
    let enviadas = 0;
    try {
      if (!(await this.save())) {
        this.avisoFiguras.set('Não foi possível salvar o rascunho. Confira os dados da prova e tente novamente.');
        return;
      }
      for (const figura of selecionadas) {
        this.progressoFiguras.set('Anexando figura ' + (enviadas + 1) + ' de ' + selecionadas.length + '…');
        await this.edicao.anexar(figura.destino!, figura.png);
        figura.salva = true;
        figura.incluir = false;
        enviadas++;
      }
      dialog.close();
      this.select(this.draft!.questions.indexOf(selecionadas[0].destino!));
      this.message.set(enviadas === 1 ? '1 figura anexada ao rascunho.' : enviadas + ' figuras anexadas ao rascunho.');
    } catch (error) {
      this.avisoFiguras.set(mensagemDaApi(error) ||
        'Envio interrompido. Confira as figuras já anexadas antes de tentar novamente.');
      void this.loadImages();
    } finally {
      this.progressoFiguras.set('');
      this.busy.set(false);
    }
  }
  async attach(blob: Blob, letra?: string) {
    const q = this.q;
    this.busy.set(true);
    try {
      if (this.pdf) q.sourcePageNumber ??= this.page;
      this.changed();
      if (!(await this.save())) return;
      await this.edicao.anexar(q, blob, letra);
      this.message.set('');
      void this.loadImages();
    } catch {
      this.message.set('Não foi possível anexar a figura. Use PNG de até 5 MB e 12 megapixels.');
    } finally {
      this.busy.set(false);
    }
  }
  async upload(el: HTMLInputElement, letra?: string) {
    const file = el.files?.[0];
    el.value = '';
    if (file) await this.attach(file, letra);
  }
  private loadImages(questao = this.q) {
    return this.edicao.carregarImagens(questao);
  }
  async close(publish = false) {
    this.busy.set(true);
    try {
      if (!(await this.save())) return;
      if (this.provaId) {
        const nova = publish ? await this.edicao.publicar(true) : null;
        this.busy.set(false);
        await this.router.navigate(this.admin ? ['/admin/prova', nova?.provaId ?? this.provaId] : this.voltar);
        if (nova) this.notifications.success('Versão ' + (this.versao + 1) + ' publicada. O histórico foi preservado.');
        return;
      }
      const publicado = publish ? await this.edicao.publicar(this.students) : null;
      this.limparLeitura();
      this.limparFiguras();
      this.edicao.fechar();
      if (publicado) {
        this.busy.set(false);
        this.notifications.success(publicado.provaId ? 'Prova disponibilizada aos alunos.' : 'Exame salvo no acervo.');
        await this.router.navigate(publicado.provaId ? ['/admin/prova', publicado.provaId] : ['/admin/prova'],
          { queryParams: publicado.provaId ? {} : { acervo: publicado.examId } });
        return;
      }
      if (this.deProfessor) {
        this.busy.set(false);
        await this.router.navigate(['/admin/prova'], { queryParams: { aba: 'professores' } });
        return;
      }
      this.message.set('');
      await this.edicao.listar();
    } catch (e) {
      this.message.set(mensagemDaApi(e) || 'Falha ao publicar. Seu rascunho foi mantido.');
    } finally {
      this.busy.set(false);
    }
  }
  @HostListener('window:beforeunload', ['$event'])
  warn(e: BeforeUnloadEvent) {
    if (this.edicao.pendente || this.busy()) e.preventDefault();
  }
  async leave() {
    return !this.busy() && ((await this.save()) || confirm('Sair e perder alterações não salvas?'));
  }
  ngOnDestroy() {
    this.limparLeitura();
    this.limparFiguras();
  }
}
