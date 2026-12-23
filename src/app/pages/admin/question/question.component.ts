import { questoes as planilha } from 'src/app/shared/exportacao/dados';
import { toSignal } from '@angular/core/rxjs-interop';
import { UserService } from 'src/app/service/auth/user.service';
import { Component, computed, DestroyRef, ElementRef, inject, signal, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MatPaginator } from '@angular/material/paginator';
import { TabelaPaginada } from 'src/app/shared/tabela-paginada';
import { Dificuldade, QuestaoBanco } from 'src/app/interfaces/banco-questoes';
import { isServicoIndisponivel } from 'src/app/service/http-error.util';
import { NotificationService } from 'src/app/service/notification.service';
import { TurmasService, Detalhe, Turma } from '../turmas/turmas.service';
import { BancoPagina, Montagem, QuestionService } from 'src/app/service/question/question.service';
import { Composicao, tituloDaCopia } from 'src/app/features/provas-do-professor/domain/provas';
import { comoQuestaoDoBanco, DadosDaMontagem, paraRascunho, ResumoRascunho } from 'src/app/features/montagem/domain/montagem';
import { MontagensCliente } from 'src/app/features/montagem/infrastructure/montagens.cliente';
import type { Sorteado } from 'src/app/features/montagem/presentation/modelos-de-prova.component';
import { ProvasDoProfessorCliente } from 'src/app/features/provas-do-professor/infrastructure/provas-do-professor.cliente';

type Origem = '' | QuestaoBanco['origem'];
/** Valores iniciais do formulário do montador, vindos de uma cópia ou de um rascunho. */
type Preenchimento = Omit<DadosDaMontagem, 'questoes' | 'destino'>;
const PAUSA_PARA_SALVAR_MS = 1500;
type Acervo = '' | 'OFICIAL' | 'PROPRIA';

@Component({
    selector: 'app-question',
    templateUrl: './question.component.html',
    styleUrls: ['./question.component.scss'],
    standalone: false
})
export class QuestionComponent {
  readonly exportar = async () => planilha(await this.tabela.todas());

  readonly usuario = toSignal(inject(UserService).retornaUsuario());
  readonly admin = computed(() => this.usuario()?.role === 'ADMIN');
  private readonly service = inject(QuestionService);
  private readonly toastr = inject(NotificationService);


  readonly dificuldades: Dificuldade[] = ['Fácil', 'Médio', 'Difícil'];
  readonly displayedColumns = ['numero', 'tituloProva', 'materia', 'enunciado', 'dificuldade', 'taxaAcerto', 'acoes'];
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  readonly busca = signal('');
  readonly materia = signal('');
  readonly dificuldade = signal<'' | Dificuldade>('');
  readonly origem = signal<Origem>('');
  readonly acervo = signal<Acervo>('');

  readonly inicio = signal('');
  readonly adiar = signal(false);
  readonly montando = signal(inject(ActivatedRoute).snapshot.data['montar'] === true);
  readonly selecionadas = signal<QuestaoBanco[]>([]);
  readonly ocupada = signal(false);
  readonly aviso = signal('');
  readonly publicada = signal('');
  readonly turmaPublicada = signal('');
  private turmasApi = inject(TurmasService);
  readonly turmas = signal<Turma[]>([]);
  readonly destino = signal(inject(ActivatedRoute).snapshot.queryParamMap.get('turma') ?? '');
  readonly previa = signal<Detalhe | null>(null);
  readonly erroTurma = signal('');
  /** Prova que está sendo duplicada: o montador já vem com as questões e os dados, para revisar e publicar. */
  readonly copia = signal<Composicao | null>(null);
  private readonly provasDoProfessor = inject(ProvasDoProfessorCliente);
  readonly preenchido = signal<Preenchimento | null>(null);
  @ViewChild('formulario') private formulario?: ElementRef<HTMLFormElement>;

  // Rascunho: salvo no servidor, volta depois de recarregar a página e em outro aparelho.
  private readonly montagens = inject(MontagensCliente);
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  readonly rascunhos = signal<ResumoRascunho[]>([]);
  readonly rascunhoId = signal<string | null>(null);
  readonly estadoRascunho = signal('');
  private espera?: ReturnType<typeof setTimeout>;
  private salvando?: Promise<void>;

  constructor() {
    const parametros = this.rota.snapshot.queryParamMap;
    const duplicar = parametros.get('duplicar');
    const rascunho = parametros.get('rascunho');
    if (duplicar) this.duplicar(duplicar);
    else if (rascunho) this.abrirRascunho(rascunho);
    this.carregarRascunhos();
    inject(DestroyRef).onDestroy(() => clearTimeout(this.espera));
    this.turmasApi.listar().subscribe({
      next: lista => {
        this.turmas.set(lista.filter(t => t.ativa));
        if (this.destino()) this.escolher(this.destino());
      },
      error: () => this.erroTurma.set('Não foi possível carregar as turmas. Recarregue a página.'),
    });
  }

  private duplicar(id: string) {
    this.montando.set(true);
    this.ocupada.set(true);
    this.provasDoProfessor.composicao(id).subscribe({
      next: prova => {
        this.ocupada.set(false);
        const titulo = tituloDaCopia(prova.titulo);
        this.copia.set({ ...prova, titulo });
        this.preencher({ titulo, disciplina: prova.disciplina, dificuldade: prova.dificuldade, abertura: null,
          encerramento: null, duracaoMinutos: prova.duracaoMinutos, embaralhar: prova.embaralharAlternativas,
          gabaritoAoFinal: prova.gabaritoAoFinal });
        this.selecionadas.set(prova.questoes.map(comoQuestaoDoBanco));
      },
      error: erro => {
        this.ocupada.set(false);
        this.aviso.set(erro.error?.message || 'Não foi possível abrir a prova para duplicar.');
      },
    });
  }

  private preencher(dados: Preenchimento) {
    this.preenchido.set(dados);
    this.adiar.set(dados.gabaritoAoFinal);
    this.inicio.set(dados.abertura ?? '');
  }

  carregarRascunhos() {
    this.montagens.rascunhos().subscribe({ next: lista => this.rascunhos.set(lista), error: () => this.rascunhos.set([]) });
  }

  abrirRascunho(id: string) {
    if (this.ocupada()) return;
    clearTimeout(this.espera);
    this.montando.set(true);
    this.ocupada.set(true);
    this.aviso.set('');
    this.copia.set(null);
    this.montagens.rascunho(id).subscribe({
      next: ({ dados }) => {
        this.ocupada.set(false);
        this.rascunhoId.set(id);
        this.preencher(dados);
        this.selecionadas.set(dados.questoes.map(comoQuestaoDoBanco));
        this.escolher(dados.destino);
        this.estadoRascunho.set('Rascunho aberto. As alterações são salvas automaticamente.');
        this.marcarNaUrl(id);
      },
      error: erro => {
        this.ocupada.set(false);
        this.marcarNaUrl(null);
        this.aviso.set(erro.error?.message || 'Não foi possível abrir o rascunho.');
      },
    });
  }

  /** O endereço guarda o rascunho aberto: recarregar a página volta para ele. */
  private marcarNaUrl(id: string | null) {
    void this.router.navigate([], { relativeTo: this.rota, queryParams: { rascunho: id, duplicar: null },
      queryParamsHandling: 'merge', replaceUrl: true });
  }

  /** Dados atuais do formulário e da seleção, no formato do rascunho. */
  dadosAtuais(): DadosDaMontagem | null {
    const form = this.formulario?.nativeElement;
    if (!form) return null;
    const dados = new FormData(form);
    const campo = (nome: string) => String(dados.get(nome) ?? '').trim();
    const duracao = Number(campo('duracao'));
    return {
      titulo: campo('titulo'), disciplina: campo('disciplina'), dificuldade: (campo('nivel') || 'Médio') as Dificuldade,
      abertura: campo('abertura') || null, encerramento: campo('fim') || null,
      duracaoMinutos: Number.isInteger(duracao) && duracao > 0 ? duracao : null,
      embaralhar: dados.has('embaralhar'), gabaritoAoFinal: dados.has('modo'), destino: this.destino(),
      questoes: this.selecionadas().map(paraRascunho),
    };
  }

  /** Chamado a cada alteração. Depois do primeiro salvamento, o rascunho se salva sozinho após uma pausa. */
  alterou() {
    if (!this.rascunhoId()) return;
    clearTimeout(this.espera);
    this.estadoRascunho.set('Alterações não salvas…');
    this.espera = setTimeout(() => void this.salvarRascunho(), PAUSA_PARA_SALVAR_MS);
  }

  async salvarRascunho(): Promise<void> {
    clearTimeout(this.espera);
    if (this.salvando) await this.salvando;
    const dados = this.dadosAtuais();
    if (!dados) return;
    if (!dados.titulo && !dados.questoes.length) {
      this.estadoRascunho.set('Escolha questões ou dê um título antes de salvar o rascunho.');
      return;
    }
    const id = this.rascunhoId();
    this.estadoRascunho.set('Salvando…');
    this.salvando = new Promise<void>(fim => {
      (id ? this.montagens.salvarRascunho(id, dados) : this.montagens.criarRascunho(dados)).subscribe({
        next: salvo => {
          this.rascunhoId.set(salvo.id);
          const hora = new Date(salvo.atualizadoEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
          this.estadoRascunho.set(`Rascunho salvo às ${hora}.`);
          if (!id) this.marcarNaUrl(salvo.id);
          this.carregarRascunhos();
          fim();
        },
        error: erro => {
          this.estadoRascunho.set(erro.error?.message || 'Não foi possível salvar o rascunho. Suas alterações continuam na tela.');
          fim();
        },
      });
    });
    await this.salvando;
    this.salvando = undefined;
  }

  excluirRascunho(r: ResumoRascunho) {
    if (!confirm(`Excluir o rascunho “${r.titulo}”?`)) return;
    this.montagens.excluirRascunho(r.id).subscribe({
      next: () => {
        if (this.rascunhoId() === r.id) this.novaMontagem();
        this.carregarRascunhos();
      },
      error: erro => this.aviso.set(erro.error?.message || 'Não foi possível excluir o rascunho.'),
    });
  }

  /** Fecha o rascunho aberto e começa uma montagem em branco. O rascunho continua salvo. */
  novaMontagem() {
    clearTimeout(this.espera);
    this.rascunhoId.set(null);
    this.estadoRascunho.set('');
    this.copia.set(null);
    this.preenchido.set(null);
    this.selecionadas.set([]);
    this.formulario?.nativeElement.reset();
    this.adiar.set(false);
    this.inicio.set('');
    this.escolher('');
    this.marcarNaUrl(null);
  }

  aplicarModelo(sorteado: Sorteado) {
    this.aviso.set('');
    this.selecionadas.set(sorteado.questoes.map(comoQuestaoDoBanco));
    this.alterou();
  }

  escolher(id: string) {
    this.destino.set(id);
    this.previa.set(null);
    this.erroTurma.set('');
    if (!id || id === 'todos') return;
    this.turmasApi.detalhe(id).subscribe({
      next: dados => { if (this.destino() === id) this.previa.set(dados); },
      error: () => { if (this.destino() === id) this.erroTurma.set('Turma indisponível. Confira a seleção.'); }
    });
  }

  readonly colunas = computed(() => ['selecionar', ...this.displayedColumns]);

  selecionada(q: QuestaoBanco) {
    return this.selecionadas().some(item => item.id === q.id && item.origem === q.origem);
  }

  alternar(q: QuestaoBanco) {
    if (this.ocupada()) return;
    this.aviso.set('');
    if (this.selecionada(q)) {
      this.selecionadas.update(lista => lista.filter(item => item.id !== q.id || item.origem !== q.origem));
    } else if (this.selecionadas().length < 100) {
      this.selecionadas.update(lista => [...lista, q]);
    } else {
      this.aviso.set('A prova pode ter até 100 questões.');
    }
    this.alterou();
  }

  mover(i: number, delta: number) {
    const lista = [...this.selecionadas()];
    const [q] = lista.splice(i, 1);
    lista.splice(i + delta, 0, q);
    this.selecionadas.set(lista);
    this.alterou();
  }

  sortear(size: number) {
    if (this.ocupada()) return;
    if (!Number.isInteger(size) || size < 1 || size > 100) {
      this.aviso.set('Escolha de 1 a 100 questões.');
      return;
    }
    this.ocupada.set(true);
    this.aviso.set('');
    this.service.getBanco({ page: 0, size, sort: 'sorteio,asc', busca: this.busca().trim(),
      materia: this.materia(), dificuldade: this.dificuldade(), origem: this.origem(), acervo: this.acervo() }).subscribe({
      next: pagina => {
        this.ocupada.set(false);
        if (pagina.content.length < size) {
          this.aviso.set('Há apenas ' + pagina.totalElements + ' questões com esses filtros. Ajuste a quantidade.');
          return;
        }
        this.selecionadas.set(pagina.content);
        this.alterou();
      },
      error: () => {
        this.ocupada.set(false);
        this.aviso.set('Não foi possível sortear. Sua seleção foi mantida.');
      },
    });
  }

  publicar(form: HTMLFormElement) {
    if (this.ocupada() || !this.selecionadas().length || !form.reportValidity()) return;
    const dados = new FormData(form);
    const campo = (nome: string) => String(dados.get(nome) ?? '').trim();
    if (!campo('titulo') || !campo('disciplina')) {
      this.aviso.set('Informe o título e a disciplina.');
      return;
    }
    this.ocupada.set(true);
    this.aviso.set('');
    const destino = this.destino();
    const alunos = this.previa()?.alunos ?? [];
    if (!destino || (destino !== 'todos' && !alunos.length)) {
      this.ocupada.set(false);
      this.aviso.set('Escolha os destinatários da prova.');
      return;
    }
    const pedido: Montagem = {
      titulo: campo('titulo'), disciplina: campo('disciplina'), dificuldade: campo('nivel') as Dificuldade,
      dataAbertura: campo('abertura') || null, dataEncerramento: campo('fim') || null,
      duracaoMinutos: Number(campo('duracao')) || null, gabaritoAoFinal: dados.has('modo'),
      embaralharAlternativas: dados.has('embaralhar'),
      questoes: this.selecionadas().map(({ id, origem }) => ({ id, origem })),
    };
    const publicar = destino === 'todos' ? this.service.publicarProva(pedido)
      : this.turmasApi.aplicar(destino, pedido, alunos.map(a => a.id));
    publicar.subscribe({
      next: prova => {
        this.turmaPublicada.set(destino === 'todos' ? '' : destino);
        this.escolher('');
        this.ocupada.set(false);
        this.publicada.set(prova.titulo);
        this.montando.set(false);
        this.selecionadas.set([]);
        this.copia.set(null);
        this.preenchido.set(null);
        form.reset();
        const publicadoDe = this.rascunhoId();
        if (publicadoDe) {
          clearTimeout(this.espera);
          this.rascunhoId.set(null);
          this.estadoRascunho.set('');
          this.marcarNaUrl(null);
          this.montagens.excluirRascunho(publicadoDe).subscribe({
            next: () => this.carregarRascunhos(), error: () => this.carregarRascunhos() });
        }
        this.inicio.set('');
        this.adiar.set(false);
        this.tabela.recarregar();
      },
      error: erro => {
        this.ocupada.set(false);
        this.aviso.set(erro.error?.message || erro.error?.mensagem || 'Não foi possível publicar. Confira as datas e a seleção.');
      },
    });
  }

  readonly tabela = new TabelaPaginada<QuestaoBanco, BancoPagina>(pedido => this.service.getBanco({
    ...pedido, busca: this.busca().trim(), materia: this.materia(),
    dificuldade: this.dificuldade(), origem: this.origem(), acervo: this.acervo(),
  }), 'padrao,desc', 10);
  readonly materias = computed(() => this.tabela.pagina()?.materias ?? []);
  readonly totalQuestoes = computed(() => this.tabela.pagina()?.totalQuestoes ?? 0);
  readonly filtrosAtivos = computed(() =>
    !!(this.busca().trim() || this.materia() || this.dificuldade() || this.origem() || this.acervo()));

  limparFiltros(): void {
    this.tabela.primeiraPagina();
    this.busca.set('');
    this.materia.set('');
    this.dificuldade.set('');
    this.origem.set('');
    this.acervo.set('');
  }

  percentual(taxa: number | null): string {
    return taxa == null ? '—' : `${Math.round(taxa * 100)}%`;
  }

  /** Texto curto que explica de onde veio a dificuldade mostrada. */
  origemDificuldade(q: QuestaoBanco): string {
    if (q.dificuldadeCalibrada == null) {
      return q.dificuldadeDeclarada ? 'declarada' : '';
    }
    return q.dificuldadeCalibrada === q.dificuldadeDeclarada
      ? 'confirmada pelos acertos'
      : `declarada: ${q.dificuldadeDeclarada ?? '—'}`;
  }

  deleteQuestion(questao: QuestaoBanco): void {
    this.service.excluir(Number(questao.id)).subscribe({
      next: () => {
        if (this.selecionada(questao)) this.alternar(questao);
        this.tabela.recarregar();
        this.toastr.success('Questão excluída.');
      },
      error: erro => {
        if (!isServicoIndisponivel(erro)) {
          this.toastr.error(erro.status === 403
            ? 'Você não tem permissão para excluir esta questão.'
            : 'Não foi possível excluir a questão.');
        }
      },
    });
  }
}
