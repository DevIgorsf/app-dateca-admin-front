import { Component, HostListener, OnDestroy, ViewChild, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { firstValueFrom } from 'rxjs';
import { environment } from 'src/environments/environment';
import { ImportacaoService } from 'src/app/service/importacao/importacao.service';
import { UserService } from 'src/app/service/auth/user.service';
import { NotificationService } from 'src/app/service/notification.service';
import { ExamDraftReviewView } from 'src/app/interfaces/importacao';
import { conferir, Conferencia, QuestaoRevisao as Question } from './conferencia';
import { ConferenciaComponent } from './conferencia.component';
import { buscarFiguras, FiguraPdf } from './figuras';
import { DocumentoComponent } from './documento.component';
import { prepararPaginas, separarGabarito, separarQuestao, separarQuestoes } from './extracao';

type Summary = { id: string; title: string; pdf: boolean; count: number };
type Sugestao = FiguraPdf & {
  url: string;
  destino: Question | null;
  incluir: boolean;
  salva: boolean;
};
type Draft = Omit<ExamDraftReviewView, 'questions'> & { questions: Question[] };
const api = environment.ApiUrl + '/importacao/provas';

@Component({
  standalone: true,
  selector: 'app-estacao',
  imports: [FormsModule, MatIconModule, DocumentoComponent, ConferenciaComponent, RouterLink],
  templateUrl: './estacao.component.html',
  styleUrl: './estacao.component.scss',
})
export class EstacaoComponent implements OnDestroy {
  private http = inject(HttpClient);
  private service = inject(ImportacaoService);
  private router = inject(Router);
  private notifications = inject(NotificationService);
  readonly admin = inject(UserService).admin;
  private readonly retomar = inject(ActivatedRoute).snapshot.queryParamMap.get('rascunho');
  readonly provaId = inject(ActivatedRoute).snapshot.paramMap.get('id');
  private readonly editUrl = environment.ApiUrl + '/prova/admin/' + this.provaId + '/edicao';
  @ViewChild(DocumentoComponent) viewer?: DocumentoComponent;
  readonly tabs = ['Questões', 'Gabarito', 'Revisão', 'Dados da prova'];
  readonly drafts = signal<Summary[]>([]);
  readonly message = signal('');
  readonly busy = signal(false);
  readonly status = signal('');
  readonly images = signal<Record<string, string>>({});
  draft?: Draft;
  pdf?: Blob;
  file?: File;
  title = '';
  tab = 0;
  index = 0;
  page = 1;
  batch = '';
  paste: string | null = null;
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
  readonly figuras = signal<Sugestao[]>([]);
  readonly progressoFiguras = signal('');
  readonly avisoFiguras = signal('');
  private buscaFiguras?: AbortController;
  private diagnostico?: Conferencia;
  revisando = false;
  get relatorio() {
    return this.diagnostico ??= conferir(this.draft!.questions);
  }
  private dirty = false;
  private timer?: ReturnType<typeof setTimeout>;
  private pending?: Promise<boolean>;
  private disposed = false;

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
    await this.list();
    const item = this.drafts().find(d => d.id === this.retomar);
    if (item) await this.open(item);
  }
  async list() {
    this.busy.set(true);
    try {
      this.drafts.set(await firstValueFrom(this.http.get<Summary[]>(api)));
    } catch {
      this.message.set('Não foi possível carregar seus rascunhos.');
    } finally {
      this.busy.set(false);
    }
  }

  choose(input: HTMLInputElement) {
    this.file = input.files?.[0];
    if (this.file && !this.title.trim()) this.title = this.file.name.replace(/\.pdf$/i, '');
  }

  async open(item?: Summary) {
    this.message.set('');
    this.busy.set(true);
    try {
      let draft: ExamDraftReviewView;
      if (this.provaId) {
        const source = await firstValueFrom(
          this.http.get<{ draft: ExamDraftReviewView; pdf: boolean }>(this.editUrl),
        );
        draft = source.draft;
        this.pdf = source.pdf
          ? await firstValueFrom(this.http.get(this.editUrl + '/original', { responseType: 'blob' }))
          : undefined;
      } else if (item) {
        draft = await firstValueFrom(this.service.getDraft(item.id));
        this.pdf = item.pdf
          ? await firstValueFrom(this.http.get(api + '/' + item.id + '/original', { responseType: 'blob' }))
          : undefined;
      } else {
        const data = new FormData();
        data.append('title', this.title.trim());
        if (this.file) data.append('file', this.file);
        draft = await firstValueFrom(this.http.post<ExamDraftReviewView>(api + '/rascunhos', data));
        this.pdf = this.file;
      }
      this.title = '';
      this.file = undefined;
      this.students = !!this.provaId;
      this.draft = draft;
      this.diagnostico = undefined;
      this.revisando = false;
      this.dirty = false;
      this.tab = this.index = 0;
      this.page = 1;
      this.batch = '';
      this.paste = null;
      this.status.set('Salvo');
      if (!draft.questions.length) this.add();
      else {
        const pos = sessionStorage
          .getItem('dateca-pos-' + draft.importJobId)
          ?.split(',')
          .map(Number);
        this.index = pos && draft.questions[pos[0]] ? pos[0] : 0;
        this.page = pos?.[1] || this.q.sourcePageNumber || 1;
        void this.loadImages();
      }
    } catch (error) {
      this.message.set(this.provaId
        ? (error instanceof HttpErrorResponse && error.error?.message) || 'Não foi possível abrir a prova para edição.'
        : this.openError(error, !!item));
    } finally {
      this.busy.set(false);
    }
  }

  private openError(error: unknown, existing: boolean): string {
    const fallback = existing ? 'Não foi possível abrir o rascunho.' : 'Não foi possível criar o rascunho.';
    if (!(error instanceof HttpErrorResponse)) return fallback;
    switch (error.status) {
      case 0:
        return 'Sem conexão com a API. Verifique se o serviço está disponível.';
      case 401:
      case 403:
        return 'Verifique sua sessão e a permissão de acesso à prova.';
      case 404:
      case 405:
        return existing
          ? 'O rascunho ou o PDF original não foi encontrado.'
          : 'A API não disponibiliza o cadastro de rascunhos. Verifique a versão do serviço.';
      case 413:
        return 'O arquivo ultrapassa o limite de envio de 20 MB.';
      default:
        return error.status >= 500
          ? fallback + ' O servidor retornou um erro (' + error.status + ').'
          : error.error?.message || fallback;
    }
  }

  position(page: number) {
    this.page = page;
    if (this.draft)
      sessionStorage.setItem('dateca-pos-' + this.draft.importJobId, [this.index, page].join(','));
  }
  select(index: number) {
    this.index = index;
    this.tab = 0;
    this.paste = null;
    this.message.set('');
    const page = this.q.sourcePageNumber;
    if (page && page !== this.page) void this.viewer?.pageTo(page);
    this.position(page || this.page);
    void this.loadImages();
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
      if (this.disposed || this.draft !== draft || this.tab !== 2) return;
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
      if (list.at(-1)?.text && !confirm('Excluir a última alternativa?')) return;
      if (list.pop()?.label === this.q.correctAlternativeLabel) this.q.correctAlternativeLabel = null;
    }
    this.changed();
  }
  private get campoInicialVazio() {
    const q = this.q;
    return this.draft!.questions.length === 1 && q.number === 1 && !q.statement.trim() &&
      !q.images.length && !q.annulled && !q.correctAlternativeLabel && !q.needsReview &&
      !q.topic && !q.sourcePageNumber && q.alternatives.every(a => !a.text.trim());
  }
  abrirLote(dialog: HTMLDialogElement, intervalo = false) {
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
    this.progresso.set('');
    this.erroLeitura.set('');
    this.leitura = prepararPaginas([], 1);
    this.usarRespostas = false;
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
    try {
      const paginas: string[] = [];
      for (let n = inicio; n <= fim; n++) {
        this.progresso.set('Lendo página ' + n + ' de ' + fim + '…');
        paginas.push(await viewer.textoPagina(n));
        if (versao !== this.versaoLeitura) return;
      }
      this.leitura = prepararPaginas(paginas, inicio);
      this.analisarLote(this.leitura.texto);
      if (!this.previa.itens.length) this.erroLeitura.set('Nenhuma questão numerada encontrada. Confira o intervalo ou cole o texto.');
    } catch {
      if (versao === this.versaoLeitura) this.erroLeitura.set('Não foi possível ler o intervalo. Tente menos páginas.');
    } finally {
      if (versao === this.versaoLeitura) this.progresso.set('');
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
      needsReview: false,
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
    for (const [n, l] of map)
      this.answer(
        qs.find((q) => q.number === n)!,
        l,
      );
    this.batch = '';
    this.message.set('Gabarito aplicado. Confira as respostas abaixo.');
  }
  changed() {
    this.diagnostico = undefined;
    this.dirty = true;
    this.status.set('Alterações pendentes');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.save(), 1000);
  }
  async save(): Promise<boolean> {
    clearTimeout(this.timer);
    if (this.pending) return this.pending;
    if (!this.dirty) return true;
    this.pending = this.flush();
    try {
      return await this.pending;
    } finally {
      this.pending = undefined;
    }
  }
  private command(draft: Draft) {
    const questions = draft.questions.map(({ images, ...q }) => ({
      ...q, imageIds: images.map((i) => i.id),
    }));
    return { ...draft, title: draft.title!.trim(), questions };
  }
  private async flush() {
    const draft = this.draft;
    if (!draft) return true;
    while (this.dirty) {
      const title = draft.title?.trim();
      if (!title || draft.questions.some((q) => !Number.isInteger(q.number))) {
        this.status.set('Preencha o título e os números para salvar');
        return false;
      }
      this.dirty = false;
      this.status.set('Salvando…');
      const snapshot = [...draft.questions];
      const command = this.command(draft);
      try {
        const result = await firstValueFrom(
          this.provaId
            ? this.http.put<ExamDraftReviewView>(this.editUrl, command)
            : this.service.updateDraft(draft.importJobId, command),
        );
        result.questions.forEach((q, i) => (snapshot[i].id = q.id));
      } catch (error) {
        this.dirty = true;
        if (error instanceof HttpErrorResponse && error.status === 409) this.message.set(error.error.message);
        this.status.set('Falha ao salvar. Tente novamente.');
        return false;
      }
    }
    this.status.set('Salvo');
    return true;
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
        await this.enviarImagem(figura.destino!, figura.png);
        figura.salva = true;
        figura.incluir = false;
        enviadas++;
      }
      dialog.close();
      this.select(this.draft!.questions.indexOf(selecionadas[0].destino!));
      this.message.set(enviadas === 1 ? '1 figura anexada ao rascunho.' : enviadas + ' figuras anexadas ao rascunho.');
    } catch (error) {
      this.avisoFiguras.set((error instanceof HttpErrorResponse && error.error?.message) ||
        'Envio interrompido. Confira as figuras já anexadas antes de tentar novamente.');
      void this.loadImages();
    } finally {
      this.progressoFiguras.set('');
      this.busy.set(false);
    }
  }
  private async enviarImagem(q: Question, blob: Blob) {
    if (!q.id) throw new Error('Salve a questão antes de anexar.');
    const base = this.provaId ? this.editUrl : api + '/' + this.draft!.importJobId + '/rascunho';
    const data = new FormData();
    data.append('file', blob, 'recorte.png');
    const result = await firstValueFrom(this.http.post<ExamDraftReviewView>(
      base + '/questoes/' + q.id + '/imagens', data,
    ));
    q.images = result.questions.find(x => x.id === q.id)!.images;
    this.diagnostico = undefined;
  }
  async attach(blob: Blob) {
    const q = this.q;
    this.busy.set(true);
    try {
      if (this.pdf) q.sourcePageNumber ??= this.page;
      this.changed();
      if (!(await this.save())) return;
      await this.enviarImagem(q, blob);
      this.message.set('');
      void this.loadImages();
    } catch {
      this.message.set('Não foi possível anexar a figura. Use PNG de até 5 MB e 12 megapixels.');
    } finally {
      this.busy.set(false);
    }
  }
  async upload(el: HTMLInputElement) {
    const file = el.files?.[0];
    el.value = '';
    if (file) await this.attach(file);
  }
  private async loadImages(questao = this.q) {
    const d = this.draft!;
    for (const image of questao.images) {
      if (this.images()[image.id]) continue;
      try {
        const blob = await firstValueFrom(this.provaId
          ? this.http.get(this.editUrl + '/imagens/' + image.id, { responseType: 'blob' })
          : this.service.getDraftImageBlob(d.importJobId, image.id));
        if (this.disposed || this.draft !== d) return;
        if (this.images()[image.id]) continue;
        this.images.update((old) => ({ ...old, [image.id]: URL.createObjectURL(blob) }));
      } catch {
        this.message.set('Falha ao carregar uma figura.');
      }
    }
  }
  async close(publish = false) {
    this.busy.set(true);
    try {
      if (!(await this.save())) return;
      if (this.provaId) {
        if (publish) await firstValueFrom(this.http.put(this.editUrl, this.command(this.draft!), {
          params: { aplicar: true },
        }));
        this.busy.set(false);
        await this.router.navigate(['/admin/prova', this.provaId]);
        if (publish) this.notifications.success('Prova atualizada com sucesso.');
        return;
      }
      const publicado = publish
        ? await firstValueFrom(this.service.publish(this.draft!.importJobId, this.students))
        : null;
      this.release();
      this.draft = undefined;
      this.pdf = undefined;
      if (publicado && this.admin) {
        this.busy.set(false);
        this.notifications.success(publicado.provaId ? 'Prova disponibilizada aos alunos.' : 'Exame salvo no acervo.');
        await this.router.navigate(publicado.provaId ? ['/admin/prova', publicado.provaId] : ['/admin/prova'],
          { queryParams: publicado.provaId ? {} : { acervo: publicado.examId } });
        return;
      }
      this.message.set(publicado ? (publicado.provaId ? 'Prova disponível para os alunos.' : 'Exame salvo no acervo.') : '');
      await this.list();
    } catch (e) {
      this.message.set((e instanceof HttpErrorResponse && e.error?.message) || 'Falha ao publicar. Seu rascunho foi mantido.');
    } finally {
      this.busy.set(false);
    }
  }
  @HostListener('window:beforeunload', ['$event'])
  warn(e: BeforeUnloadEvent) {
    if (this.dirty || this.pending || this.busy()) e.preventDefault();
  }
  async leave() {
    return !this.busy() && ((await this.save()) || confirm('Sair e perder alterações não salvas?'));
  }
  private release() {
    this.limparFiguras();
    this.diagnostico = undefined;
    Object.values(this.images()).forEach((url) => URL.revokeObjectURL(url));
    this.images.set({});
  }
  ngOnDestroy() {
    this.disposed = true;
    clearTimeout(this.timer);
    this.release();
  }
}
