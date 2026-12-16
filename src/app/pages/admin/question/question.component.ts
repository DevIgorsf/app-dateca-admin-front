import { Component, AfterViewInit, ViewChild, ChangeDetectionStrategy, computed, effect, inject, signal } from '@angular/core';
import { LiveAnnouncer } from '@angular/cdk/a11y';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort, Sort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { Dificuldade, QuestaoBanco } from 'src/app/interfaces/banco-questoes';
import { isServicoIndisponivel } from 'src/app/service/http-error.util';
import { NotificationService } from 'src/app/service/notification.service';
import { QuestionService } from 'src/app/service/question/question.service';

type Origem = '' | QuestaoBanco['origem'];

const ORDEM_DIFICULDADE: Record<Dificuldade, number> = { 'Fácil': 1, 'Médio': 2, 'Difícil': 3 };

/** Minúsculas e sem acentos, para a busca achar "funcao" em "Função". */
function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

@Component({
    selector: 'app-question',
    templateUrl: './question.component.html',
    styleUrls: ['./question.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class QuestionComponent implements AfterViewInit {
  private readonly service = inject(QuestionService);
  private readonly toastr = inject(NotificationService);
  private readonly liveAnnouncer = inject(LiveAnnouncer);

  readonly dificuldades: Dificuldade[] = ['Fácil', 'Médio', 'Difícil'];
  readonly displayedColumns = ['numero', 'tituloProva', 'materia', 'enunciado', 'dificuldade', 'taxaAcerto', 'acoes'];
  readonly dataSource = new MatTableDataSource<QuestaoBanco>();

  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  readonly carregando = signal(true);
  private readonly questoes = signal<QuestaoBanco[]>([]);

  readonly busca = signal('');
  readonly materia = signal('');
  readonly dificuldade = signal<'' | Dificuldade>('');
  readonly origem = signal<Origem>('');

  readonly materias = computed(() =>
    [...new Set(this.questoes().map(q => q.materia).filter((m): m is string => !!m))]
      .sort((a, b) => a.localeCompare(b, 'pt-BR')));

  readonly filtrosAtivos = computed(() =>
    !!(this.busca().trim() || this.materia() || this.dificuldade() || this.origem()));

  readonly filtradas = computed(() => {
    const termo = normalizar(this.busca().trim());
    const materia = this.materia();
    const dificuldade = this.dificuldade();
    const origem = this.origem();
    return this.questoes().filter(q =>
      (!termo || normalizar(q.enunciado).includes(termo) || normalizar(q.tituloProva ?? '').includes(termo))
      && (!materia || q.materia === materia)
      && (!dificuldade || q.dificuldadeEfetiva === dificuldade)
      && (!origem || q.origem === origem));
  });

  readonly totalQuestoes = computed(() => this.questoes().length);

  constructor() {
    this.dataSource.sortingDataAccessor = (q, coluna) => {
      switch (coluna) {
        case 'dificuldade': return q.dificuldadeEfetiva ? ORDEM_DIFICULDADE[q.dificuldadeEfetiva] : 0;
        // Sem respostas vai para o fim em qualquer direção útil: -1 fica abaixo de 0%.
        case 'taxaAcerto': return q.taxaAcerto ?? -1;
        case 'tituloProva': return q.tituloProva ?? '';
        case 'materia': return q.materia ?? '';
        case 'enunciado': return normalizar(q.enunciado);
        default: return q.numero;
      }
    };

    effect(() => {
      this.dataSource.data = this.filtradas();
      // Um filtro novo volta para a primeira página, senão a tabela pode abrir numa página vazia.
      this.paginator?.firstPage();
    });

    this.carregar();
  }

  ngAfterViewInit(): void {
    this.dataSource.sort = this.sort;
    this.dataSource.paginator = this.paginator;
  }

  limparFiltros(): void {
    this.busca.set('');
    this.materia.set('');
    this.dificuldade.set('');
    this.origem.set('');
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
        this.questoes.update(lista => lista.filter(q => q !== questao));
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

  announceSortChange(sortState: Sort) {
    if (sortState.direction) {
      this.liveAnnouncer.announce(`Ordenado de forma ${sortState.direction === 'asc' ? 'crescente' : 'decrescente'}`);
    } else {
      this.liveAnnouncer.announce('Ordenação removida');
    }
  }

  private carregar(): void {
    this.service.getBanco().subscribe({
      next: questoes => {
        this.questoes.set(questoes);
        this.carregando.set(false);
      },
      error: erro => {
        this.carregando.set(false);
        if (!isServicoIndisponivel(erro)) {
          this.toastr.error('Não foi possível carregar o banco de questões.');
        }
      },
    });
  }
}
