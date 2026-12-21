import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { environment } from 'src/environments/environment';
import { firstValueFrom } from 'rxjs';
import { provas as planilha } from 'src/app/shared/exportacao/dados';
import { Component, inject, signal, ViewChild, ChangeDetectionStrategy, ChangeDetectorRef, OnInit, OnDestroy } from '@angular/core';
import { Subscription } from 'rxjs';
import { ProvaAdminResumo } from 'src/app/interfaces/prova';
import { ProvaService } from 'src/app/service/prova/prova.service';
import { MatPaginator } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { LiveAnnouncer } from '@angular/cdk/a11y';
import { MatSort, Sort } from '@angular/material/sort';

interface Exame {
  id: string;
  title: string;
  institution?: string;
  year?: number;
  questionCount: number;
}
interface Detalhe extends Exame {
  questions: { number: number; statement: string; correctAlternativeLabel: string | null;
    alternatives: { label: string; text: string }[]; images: unknown[] }[];
}
const PROFESSORES = 'Rascunhos de professores';
type Rascunho = { id: string; title: string; pdf: boolean; count: number };

@Component({
    selector: 'app-provas',
    templateUrl: './provas.component.html',
    styleUrls: ['./provas.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class ProvasComponent implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  readonly destaque = inject(ActivatedRoute).snapshot.queryParamMap.get('acervo');
  aba = this.destaque ? 'Acervo' : inject(ActivatedRoute).snapshot.queryParamMap.get('aba') === 'professores' ? PROFESSORES : 'Atividades';
  readonly professores = PROFESSORES;
  readonly abas = ['Atividades', 'Meus rascunhos', PROFESSORES, 'Acervo'];
  readonly acervo = signal<Exame[]>([]);
  readonly rascunhos = signal<Rascunho[]>([]);
  private consulta = 0;
  readonly detalhe = signal<Detalhe | null>(null);
  readonly aviso = signal('');
  readonly carregando = signal(false);
  readonly erroDialog = signal('');
  readonly publicando = signal(false);
  pagina = 0;
  paginas = 0;
  busca = '';
  status = '';
  incluirAnteriores = false;
  readonly exportar = () => planilha(this.dataSource.filteredData);

  provas: ProvaAdminResumo[] = [];
  provasSubscription: Subscription = new Subscription;

  public dataSource!: MatTableDataSource<ProvaAdminResumo>;
  public displayedColumns: string[] = [
    'titulo', 'disciplina', 'dificuldade', 'status', 'visibilidade',
    'participantes', 'totalQuestoes', 'criadorNome', 'criadaEm', 'acoes'
  ];

  constructor(
    private service: ProvaService,
    private _liveAnnouncer: LiveAnnouncer,
    private cdr: ChangeDetectorRef
  ) { }

  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  ngOnInit(): void {
    if (this.destaque) void this.carregar('Acervo');
    this.service.getAll();
    this.provasSubscription = this.service.provas$.subscribe(provas => {
      this.provas = provas;
      this.dataSource = new MatTableDataSource<ProvaAdminResumo>(provas);
      this.dataSource.filterPredicate = prova => (this.incluirAnteriores || !prova.proximaVersaoId) &&
        (!this.status || prova.status === this.status) &&
        [prova.titulo, prova.disciplina, prova.criadorNome].some(campo => campo?.toLowerCase().includes(this.busca));
      this.filtrar();
      this.dataSource.sort = this.sort;
      this.dataSource.paginator = this.paginator;
      this.cdr.detectChanges();
    });
  }

  ngOnDestroy(): void {
    this.provasSubscription.unsubscribe();
  }

  async carregar(aba: string, pagina = 0) {
    if (this.carregando()) return;
    this.aba = aba;
    this.aviso.set('');
    if (aba === 'Atividades' || aba === PROFESSORES) return;
    this.carregando.set(true);
    try {
      if (aba === 'Acervo') {
        const dados = await firstValueFrom(this.http.get<{ content: Exame[]; totalPages: number }>(
          environment.ApiUrl + '/exames', { params: { page: pagina, size: 15 } }));
        this.acervo.set(dados.content);
        this.pagina = pagina;
        this.paginas = dados.totalPages;
      } else {
        this.rascunhos.set(await firstValueFrom(this.http.get<Rascunho[]>(environment.ApiUrl + '/importacao/provas')));
      }
    } catch {
      this.aviso.set('Não foi possível carregar a lista. Tente novamente.');
    } finally {
      this.carregando.set(false);
    }
  }

  atividade(id: string) {
    return this.provas.find(prova => prova.examId === id);
  }

  async conferir(exame: Exame, modal: HTMLDialogElement) {
    this.erroDialog.set('');
    this.detalhe.set(null);
    const consulta = ++this.consulta;
    modal.showModal();
    try {
      const detalhe = await firstValueFrom(this.http.get<Detalhe>(environment.ApiUrl + '/exames/' + exame.id));
      if (consulta === this.consulta) this.detalhe.set(detalhe);
    } catch {
      if (consulta === this.consulta) this.erroDialog.set('Não foi possível abrir o exame.');
    }
  }

  async publicar(exame: Detalhe, modal: HTMLDialogElement) {
    if (this.publicando()) return;
    this.publicando.set(true);
    this.erroDialog.set('');
    try {
      const resultado = await firstValueFrom(this.http.post<{provaId: string}>(
        environment.ApiUrl + '/exames/' + exame.id + '/atividade', {}));
      modal.close();
      await this.router.navigate(['/admin/prova', resultado.provaId]);
    } catch (err) {
      this.erroDialog.set((err instanceof HttpErrorResponse && err.error?.message) ||
        'Não foi possível publicar. Confira o gabarito e as alternativas.');
    } finally {
      this.publicando.set(false);
    }
  }

  filtrar() {
    this.dataSource.filter = JSON.stringify([this.busca, this.status, this.incluirAnteriores]);
    this.dataSource.paginator?.firstPage();
  }

  aplicarFiltro(event: Event): void {
    const valor = (event.target as HTMLInputElement).value;
    if (this.dataSource) {
      this.busca = valor.trim().toLowerCase();
      this.filtrar();
    }
  }

  statusClass(status: string): string {
    switch (status) {
      case 'Ativo': return 'status--ativo';
      case 'Agendado': return 'status--agendado';
      case 'Encerrado': return 'status--encerrado';
      default: return 'status--rascunho';
    }
  }

  visibilidadeLabel(visibilidade: string): string {
    switch (visibilidade) {
      case 'TODOS': return 'Todos';
      case 'AMIGOS': return 'Amigos';
      case 'TURMA': return 'Turma';
      case 'GRUPO': return 'Grupo';
      default: return visibilidade;
    }
  }

  announceSortChange(sortState: Sort) {
    if (sortState.direction) {
      this._liveAnnouncer.announce(`Sorted ${sortState.direction}ending`);
    } else {
      this._liveAnnouncer.announce('Sorting cleared');
    }
  }

}
