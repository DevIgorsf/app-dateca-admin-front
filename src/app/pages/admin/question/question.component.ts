import { Component, AfterViewInit, OnInit, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { catchError, combineLatest, of, startWith } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ProvaService } from 'src/app/service/prova/prova.service';
import { NotificationService } from 'src/app/service/notification.service';
import { MatPaginator } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { LiveAnnouncer } from '@angular/cdk/a11y';
import { MatSort, Sort } from '@angular/material/sort';
import { QuestionService } from 'src/app/service/question/question.service';

interface QuestionRow {
  id: number | string;
  codigo: number;
  statement: string;
  pointsEnum: string;
  provaId?: string;
  tituloProva?: string;
}

const dificuldades = { EASY: 'Fácil', REGULAR: 'Médio', HARD: 'Difícil' };

@Component({
    selector: 'app-question',
    templateUrl: './question.component.html',
    styleUrls: ['./question.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class QuestionComponent implements OnInit, AfterViewInit {
  readonly dataSource = new MatTableDataSource<QuestionRow>();
  readonly displayedColumns = ['codigo', 'tituloProva', 'statement', 'pointsEnum', 'acoes'];

  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  constructor(
    private service: QuestionService,
    provas: ProvaService,
    toastr: NotificationService,
    private _liveAnnouncer: LiveAnnouncer
  ) {
    const questoesProvas = provas.getQuestoes().pipe(
      catchError(() => {
        toastr.error('Não foi possível carregar as questões das provas.');
        return of([]);
      }),
      startWith([])
    );
    combineLatest([questoesProvas, service.questions$]).pipe(
      takeUntilDestroyed()
    ).subscribe(([questoes, avulsas]) => {
      this.dataSource.data = [
        ...questoes.map(q => ({
          id: q.id,
          codigo: q.ordem + 1,
          provaId: q.provaId,
          tituloProva: q.tituloProva,
          statement: q.statement,
          pointsEnum: q.dificuldade ? dificuldades[q.dificuldade] : '—'
        })),
        ...avulsas.map(q => ({ id: q.id, codigo: q.id, statement: q.statement, pointsEnum: q.pointsEnum }))
      ];
    });
  }

  ngOnInit(): void {
    this.service.getAll();
  }

  ngAfterViewInit(): void {
    this.dataSource.sort = this.sort;
    this.dataSource.paginator = this.paginator;
  }

  deleteQuestion(id: number): void {
    this.service.deleteQuestion(id);
  }

  announceSortChange(sortState: Sort) {
    if (sortState.direction) {
      this._liveAnnouncer.announce(`Sorted ${sortState.direction}ending`);
    } else {
      this._liveAnnouncer.announce('Sorting cleared');
    }
  }

}
