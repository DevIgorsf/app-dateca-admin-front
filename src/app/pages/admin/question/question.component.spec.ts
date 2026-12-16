import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, RouterLink } from '@angular/router';
import { of, throwError } from 'rxjs';
import { QuestaoBanco } from 'src/app/interfaces/banco-questoes';
import { NotificationService } from 'src/app/service/notification.service';
import { QuestionService } from 'src/app/service/question/question.service';
import { QuestionComponent } from './question.component';

function questao(parcial: Partial<QuestaoBanco>): QuestaoBanco {
  return {
    id: '1', origem: 'AVULSA', numero: 1, provaId: null, tituloProva: null, enunciado: 'Enunciado',
    materia: 'Redes', dificuldadeDeclarada: 'Médio', dificuldadeCalibrada: null, dificuldadeEfetiva: 'Médio',
    respostas: 0, acertos: 0, taxaAcerto: null, ...parcial,
  };
}

const BANCO: QuestaoBanco[] = [
  questao({ id: '1', numero: 1, enunciado: 'Função de hash', materia: 'Algoritmos',
    dificuldadeDeclarada: 'Difícil', dificuldadeCalibrada: 'Fácil', dificuldadeEfetiva: 'Fácil',
    respostas: 20, acertos: 18, taxaAcerto: 0.9 }),
  questao({ id: '2', numero: 2, enunciado: 'Camada de rede', materia: 'Redes' }),
  ...Array.from({ length: 10 }, (_, i) => questao({
    id: `p${i}`, origem: 'PROVA', numero: i + 1, provaId: 'prova-1', tituloProva: 'Prova de BD',
    enunciado: `Pergunta ${i}`, materia: 'Banco de dados', dificuldadeDeclarada: 'Fácil', dificuldadeEfetiva: 'Fácil',
  })),
];

describe('QuestionComponent', () => {
  let fixture: ComponentFixture<QuestionComponent>;
  let component: QuestionComponent;
  let service: jasmine.SpyObj<QuestionService>;
  let toastr: jasmine.SpyObj<NotificationService>;

  beforeEach(async () => {
    service = jasmine.createSpyObj<QuestionService>('QuestionService', ['getBanco', 'excluir']);
    service.getBanco.and.returnValue(of(BANCO));
    toastr = jasmine.createSpyObj<NotificationService>('NotificationService', ['success', 'error']);

    await TestBed.configureTestingModule({
      declarations: [QuestionComponent],
      imports: [MatTableModule, MatSortModule, MatPaginatorModule, RouterLink],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        { provide: QuestionService, useValue: service },
        { provide: NotificationService, useValue: toastr },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(QuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  const tabela = (): HTMLElement => fixture.nativeElement.querySelector('table');

  it('pagina o banco e mantém editar e excluir apenas nas avulsas', () => {
    expect(component.paginator.length).toBe(12);
    expect(tabela().querySelectorAll('a[href="/admin/prova/prova-1"]').length).toBe(8);
    expect(tabela().querySelectorAll('.bi-trash-fill').length).toBe(2);
  });

  it('mostra a dificuldade calibrada com a declarada ao lado', () => {
    expect(tabela().textContent).toContain('declarada: Difícil');
    expect(tabela().textContent).toContain('90%');
    expect(tabela().querySelector('.bi-graph-up')).toBeTruthy();
  });

  it('filtra por matéria, dificuldade efetiva, origem e busca sem acento', () => {
    component.materia.set('Banco de dados');
    expect(component.filtradas().length).toBe(10);

    component.limparFiltros();
    component.dificuldade.set('Fácil');
    // A questão 1 foi declarada difícil, mas os acertos a tornaram fácil.
    expect(component.filtradas().map(q => q.id)).toContain('1');
    expect(component.filtradas().length).toBe(11);

    component.limparFiltros();
    component.origem.set('AVULSA');
    expect(component.filtradas().map(q => q.id)).toEqual(['1', '2']);

    component.limparFiltros();
    component.busca.set('funcao');
    expect(component.filtradas().map(q => q.id)).toEqual(['1']);
    expect(component.filtrosAtivos()).toBeTrue();
  });

  it('lista as matérias sem repetir, em ordem alfabética', () => {
    expect(component.materias()).toEqual(['Algoritmos', 'Banco de dados', 'Redes']);
  });

  it('só tira a questão da lista quando a exclusão dá certo', async () => {
    service.excluir.and.returnValue(throwError(() => ({ status: 403 })));
    component.deleteQuestion(BANCO[1]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(component.paginator.length).toBe(12);
    expect(toastr.error).toHaveBeenCalledWith('Você não tem permissão para excluir esta questão.');

    service.excluir.and.returnValue(of(undefined));
    component.deleteQuestion(BANCO[1]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(service.excluir).toHaveBeenCalledWith(2);
    expect(component.paginator.length).toBe(11);
  });
});
