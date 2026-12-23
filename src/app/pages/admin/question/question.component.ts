import { questoes as planilha } from 'src/app/shared/exportacao/dados';
import { toSignal } from '@angular/core/rxjs-interop';
import { UserService } from 'src/app/service/auth/user.service';
import { Component, computed, inject, signal, ViewChild } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { MatPaginator } from '@angular/material/paginator';
import { TabelaPaginada } from 'src/app/shared/tabela-paginada';
import { Dificuldade, QuestaoBanco } from 'src/app/interfaces/banco-questoes';
import { isServicoIndisponivel } from 'src/app/service/http-error.util';
import { NotificationService } from 'src/app/service/notification.service';
import { TurmasService, Detalhe, Turma } from '../turmas/turmas.service';
import { BancoPagina, Montagem, QuestionService } from 'src/app/service/question/question.service';
import { Composicao, tituloDaCopia } from 'src/app/features/provas-do-professor/domain/provas';
import { ProvasDoProfessorCliente } from 'src/app/features/provas-do-professor/infrastructure/provas-do-professor.cliente';

type Origem = '' | QuestaoBanco['origem'];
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

  constructor() {
    const duplicar = inject(ActivatedRoute).snapshot.queryParamMap.get('duplicar');
    if (duplicar) this.duplicar(duplicar);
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
        this.copia.set({ ...prova, titulo: tituloDaCopia(prova.titulo) });
        this.adiar.set(prova.gabaritoAoFinal);
        this.selecionadas.set(prova.questoes.map(q => ({
          ...q, dificuldadeDeclarada: null, dificuldadeCalibrada: null, dificuldadeEfetiva: null,
          respostas: 0, acertos: 0, taxaAcerto: null,
        })));
      },
      error: erro => {
        this.ocupada.set(false);
        this.aviso.set(erro.error?.message || 'Não foi possível abrir a prova para duplicar.');
      },
    });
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
  }

  mover(i: number, delta: number) {
    const lista = [...this.selecionadas()];
    const [q] = lista.splice(i, 1);
    lista.splice(i + delta, 0, q);
    this.selecionadas.set(lista);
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
        form.reset();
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
