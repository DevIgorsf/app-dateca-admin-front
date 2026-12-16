import { TestBed } from '@angular/core/testing';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { provideRouter, RouterLink } from '@angular/router';
import { of } from 'rxjs';
import { NotificationService } from 'src/app/service/notification.service';
import { ProvaService } from 'src/app/service/prova/prova.service';
import { QuestionService } from 'src/app/service/question/question.service';
import { QuestionComponent } from './question.component';

describe('QuestionComponent', () => {
  it('pagina questões das provas e mantém as ações de edição apenas nas avulsas', async () => {
    const questoes = Array.from({ length: 5 }, (_, ordem) => ({
      id: String(ordem), ordem, provaId: 'p1', tituloProva: 'Prova A',
      statement: 'Pergunta ' + ordem, dificuldade: 'HARD'
    }));
    await TestBed.configureTestingModule({
      declarations: [QuestionComponent],
      imports: [MatTableModule, MatSortModule, MatPaginatorModule, RouterLink],
      providers: [
        provideRouter([]),
        { provide: NotificationService, useValue: {} },
        { provide: ProvaService, useValue: { getQuestoes: () => of(questoes) } },
        { provide: QuestionService, useValue: {
          getAll: () => {},
          questions$: of([{ id: 1, statement: 'Questão avulsa', pointsEnum: 'Fácil' }])
        } }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(QuestionComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const table = fixture.nativeElement.querySelector('table');
    expect(fixture.componentInstance.paginator.length).toBe(6);
    expect(table.querySelectorAll('a[href="/admin/prova/p1"]').length).toBe(5);
    expect(table.textContent).toContain('Difícil');
    expect(table.querySelector('.bi-trash-fill')).toBeNull();

    fixture.componentInstance.paginator.nextPage();
    fixture.detectChanges();
    expect(table.textContent).toContain('Questão avulsa');
    expect(table.querySelector('.bi-trash-fill')).toBeTruthy();
  });
});
