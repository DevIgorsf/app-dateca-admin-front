import { provideHttpClient } from '@angular/common/http';
import { EditorialComponent } from './editorial.component';
import { TurmasService } from '../turmas/turmas.service';
import { ExportarComponent } from 'src/app/shared/exportacao/exportar.component';
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router, RouterLink } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ProvasDoProfessorCliente } from 'src/app/features/provas-do-professor/infrastructure/provas-do-professor.cliente';
import { Composicao } from 'src/app/features/provas-do-professor/domain/provas';
import { MontagensCliente } from 'src/app/features/montagem/infrastructure/montagens.cliente';
import { ModelosDeProvaComponent } from 'src/app/features/montagem/presentation/modelos-de-prova.component';
import type { RascunhoDeMontagem } from 'src/app/features/montagem/domain/montagem';

function montagensFalsas() {
  const m = jasmine.createSpyObj<MontagensCliente>('MontagensCliente',
    ['rascunhos', 'rascunho', 'criarRascunho', 'salvarRascunho', 'excluirRascunho', 'modelos', 'sortear', 'assuntos']);
  m.rascunhos.and.returnValue(of([]));
  m.modelos.and.returnValue(of([]));
  m.excluirRascunho.and.returnValue(of(undefined));
  return m;
}
import { BehaviorSubject, of, throwError } from 'rxjs';
import { QuestaoBanco } from 'src/app/interfaces/banco-questoes';
import { NotificationService } from 'src/app/service/notification.service';
import { UserService } from 'src/app/service/auth/user.service';
import { QuestionService } from 'src/app/service/question/question.service';
import { QuestionComponent } from './question.component';

function questao(parcial: Partial<QuestaoBanco>): QuestaoBanco {
  return {
    id: '1', origem: 'AVULSA', numero: 1, provaId: null, tituloProva: null, enunciado: 'Enunciado',
    materia: 'Redes', dificuldadeDeclarada: 'Médio', dificuldadeCalibrada: null, dificuldadeEfetiva: 'Médio',
    respostas: 0, acertos: 0, taxaAcerto: null, editavel: parcial.origem !== 'PROVA', ...parcial,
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
  let turmas: jasmine.SpyObj<TurmasService>;
  let toastr: jasmine.SpyObj<NotificationService>;
  let usuario: BehaviorSubject<{ role: string }>;
  let montagens: jasmine.SpyObj<MontagensCliente>;

  beforeEach(async () => {
    montagens = montagensFalsas();
    service = jasmine.createSpyObj<QuestionService>('QuestionService', ['getBanco', 'excluir', 'publicarProva']);
    service.getBanco.and.returnValue(of({
      content: BANCO.slice(0, 10), totalElements: 12, number: 0, size: 10,
      materias: ['Algoritmos', 'Banco de dados', 'Redes'], totalQuestoes: 12,
    }));
    usuario = new BehaviorSubject({ role: 'ADMIN' });
    turmas = jasmine.createSpyObj<TurmasService>('TurmasService', ['listar', 'detalhe', 'aplicar']);
    turmas.listar.and.returnValue(of([]));
    toastr = jasmine.createSpyObj<NotificationService>('NotificationService', ['success', 'error']);

    await TestBed.configureTestingModule({
      declarations: [QuestionComponent],
      imports: [EditorialComponent, ExportarComponent, MatTableModule, MatSortModule, MatPaginatorModule, RouterLink,
        ModelosDeProvaComponent],
      providers: [
        provideRouter([]), provideHttpClient(),
        { provide: MontagensCliente, useValue: montagens },
        { provide: TurmasService, useValue: turmas },
        { provide: UserService, useValue: { retornaUsuario: () => usuario } },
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

  it('identifica o banco oficial e só abre o relatório das provas do próprio professor', () => {
    usuario.next({ role: 'PROFESSOR' });
    service.getBanco.and.returnValue(of({
      content: [
        questao({ id: 'o', origem: 'PROVA', provaId: 'oficial', oficial: true }),
        questao({ id: 'm', origem: 'PROVA', provaId: 'minha', editavel: true }),
      ], totalElements: 2, number: 0, size: 10, materias: [], totalQuestoes: 2,
    }));
    const banco = Array.from<HTMLSelectElement>(fixture.nativeElement.querySelectorAll('.question__filtros select'))
      .find(s => s.textContent?.includes('Banco oficial'))!;
    banco.value = 'OFICIAL';
    banco.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(service.getBanco.calls.mostRecent().args[0].acervo).toBe('OFICIAL');
    fixture.detectChanges();
    expect(banco.textContent).toContain('Minhas questões');
    const linhas = tabela().querySelectorAll('tbody tr');
    expect(linhas[0].textContent).toContain('Banco oficial');
    expect(linhas[0].querySelector('a')).toBeNull();
    expect(linhas[1].textContent).not.toContain('Banco oficial');
    expect(linhas[1].querySelector('a')?.getAttribute('href')).toBe('/admin/desempenho?prova=minha');
  });

  it('mostra a dificuldade calibrada com a declarada ao lado', () => {
    expect(tabela().textContent).toContain('declarada: Difícil');
    expect(tabela().textContent).toContain('90%');
    expect(tabela().querySelector('.bi-graph-up')).toBeTruthy();
  });

  it('consulta outra página e envia os filtros ao servidor voltando à primeira', () => {
    component.paginator.nextPage();
    fixture.detectChanges();
    expect(service.getBanco.calls.mostRecent().args[0].page).toBe(1);
    component.materia.set('Algoritmos');
    component.dificuldade.set('Fácil');
    component.origem.set('AVULSA');
    component.acervo.set('PROPRIA');
    const busca = fixture.nativeElement.querySelector('input[type=search]');
    busca.value = 'funcao';
    busca.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(service.getBanco.calls.mostRecent().args[0]).toEqual({
      page: 0, size: 10, sort: 'padrao,desc', materia: 'Algoritmos',
      dificuldade: 'Fácil', origem: 'AVULSA', acervo: 'PROPRIA', busca: 'funcao',
    });
    component.limparFiltros();
    component.tabela.ordenar({ active: 'taxaAcerto', direction: 'desc' });
    fixture.detectChanges();
    expect(service.getBanco.calls.mostRecent().args[0].sort).toBe('taxaAcerto,desc');
    expect(component.filtrosAtivos()).toBeFalse();
  });

  it('sorteia com os filtros e publica as referências na ordem escolhida', () => {
    component.montando.set(true);
    component.origem.set('AVULSA');
    service.getBanco.and.returnValue(of({ content: BANCO.slice(0, 2), totalElements: 2,
      number: 0, size: 2, materias: [], totalQuestoes: 12 }));
    component.sortear(2);
    expect(service.getBanco.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({
      sort: 'sorteio,asc', size: 2, origem: 'AVULSA',
    }));
    component.mover(1, -1);
    fixture.detectChanges();
    const form: HTMLFormElement = fixture.nativeElement.querySelector('.montagem form');
    form.querySelector<HTMLInputElement>('[name=titulo]')!.value = 'P1';
    form.querySelector<HTMLInputElement>('[name=disciplina]')!.value = 'Redes';
    component.escolher('todos');
    fixture.detectChanges();
    service.publicarProva.and.returnValue(of({ id: 'p1', titulo: 'P1', totalQuestoes: 2 }));
    component.publicar(form);
    expect(service.publicarProva).toHaveBeenCalledWith(jasmine.objectContaining({
      titulo: 'P1', embaralharAlternativas: true,
      questoes: [{ id: '2', origem: 'AVULSA' }, { id: '1', origem: 'AVULSA' }],
    }));
    expect(component.selecionadas()).toEqual([]);
    expect(component.publicada()).toBe('P1');
  });

  it('exige a prévia e envia apenas os destinatários da turma na publicação privada', () => {
    component.montando.set(true);
    component.alternar(BANCO[0]);
    fixture.detectChanges();
    const form: HTMLFormElement = fixture.nativeElement.querySelector('.montagem form');
    form.querySelector<HTMLInputElement>('[name=titulo]')!.value = 'P1';
    form.querySelector<HTMLInputElement>('[name=disciplina]')!.value = 'Redes';
    component.publicar(form);
    expect(turmas.aplicar).not.toHaveBeenCalled();
    const turma = { id: 't1', nome: 'A', periodo: '2027', ativa: true, disciplina: 'Redes', convite: null, validade: null };
    turmas.detalhe.and.returnValue(of({ turma, alunos: [{id: 'a1', nome: 'Ana'}], historico: [], aplicacoes: [] }));
    turmas.aplicar.and.returnValue(of({ id: 'p1', titulo: 'P1', totalQuestoes: 1 }));
    component.turmas.set([turma]);
    component.escolher('t1');
    fixture.detectChanges();
    component.publicar(form);
    expect(turmas.aplicar).toHaveBeenCalledWith('t1', jasmine.objectContaining({titulo: 'P1'}), ['a1']);
    expect(service.publicarProva).not.toHaveBeenCalled();
    expect(component.turmaPublicada()).toBe('t1');
  });

  function preencher(titulo: string) {
    fixture.detectChanges();
    const form: HTMLFormElement = fixture.nativeElement.querySelector('.montagem form');
    form.querySelector<HTMLInputElement>('[name=titulo]')!.value = titulo;
    form.querySelector<HTMLInputElement>('[name=disciplina]')!.value = 'Redes';
    return form;
  }

  function salvo(id: string, dados: RascunhoDeMontagem['dados']): RascunhoDeMontagem {
    return { id, dados, atualizadoEm: '2026-12-23T10:32:00' };
  }

  it('salva a montagem como rascunho no servidor e marca o endereço para voltar depois', async () => {
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    component.montando.set(true);
    component.alternar(BANCO[2]);
    component.alternar(BANCO[0]);
    preencher('Prova de BD');
    montagens.criarRascunho.and.callFake(dados => of(salvo('r1', dados)));
    await component.salvarRascunho();
    const enviado = montagens.criarRascunho.calls.mostRecent().args[0];
    expect(enviado).toEqual(jasmine.objectContaining({ titulo: 'Prova de BD', disciplina: 'Redes', dificuldade: 'Médio',
      embaralhar: true, gabaritoAoFinal: false, destino: '', duracaoMinutos: null }));
    expect(enviado.questoes.map(x => [x.origem, x.id])).toEqual([['PROVA', 'p0'], ['AVULSA', '1']]);
    expect(component.rascunhoId()).toBe('r1');
    expect(component.estadoRascunho()).toMatch(/^Rascunho salvo às \d\d:\d\d\.$/);
    expect(router.navigate).toHaveBeenCalledWith([], jasmine.objectContaining({
      queryParams: { rascunho: 'r1', duplicar: null }, replaceUrl: true }));
    expect(montagens.rascunhos).toHaveBeenCalledTimes(2);
  });

  it('depois do primeiro salvamento, salva sozinho após uma pausa', fakeAsync(() => {
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    component.montando.set(true);
    component.rascunhoId.set('r1');
    preencher('Prova');
    montagens.salvarRascunho.and.callFake((id, dados) => of(salvo(id, dados)));
    component.alternar(BANCO[1]);
    component.alternar(BANCO[0]);
    expect(component.estadoRascunho()).toBe('Alterações não salvas…');
    tick(1000);
    expect(montagens.salvarRascunho).not.toHaveBeenCalled();
    tick(600);
    expect(montagens.salvarRascunho).toHaveBeenCalledTimes(1);
    expect(montagens.salvarRascunho.calls.mostRecent().args[1].questoes.map(x => x.id)).toEqual(['2', '1']);
  }));

  it('não salva rascunho vazio e explica o que falta', async () => {
    component.montando.set(true);
    preencher('');
    await component.salvarRascunho();
    expect(montagens.criarRascunho).not.toHaveBeenCalled();
    expect(component.estadoRascunho()).toBe('Escolha questões ou dê um título antes de salvar o rascunho.');
  });

  it('publicar a partir do rascunho apaga o rascunho', () => {
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    component.montando.set(true);
    component.rascunhoId.set('r1');
    component.alternar(BANCO[0]);
    const form = preencher('P1');
    component.escolher('todos');
    fixture.detectChanges();
    service.publicarProva.and.returnValue(of({ id: 'p1', titulo: 'P1', totalQuestoes: 1 }));
    component.publicar(form);
    expect(montagens.excluirRascunho).toHaveBeenCalledWith('r1');
    expect(component.rascunhoId()).toBeNull();
  });

  it('o modelo sorteado substitui a seleção', () => {
    component.alternar(BANCO[0]);
    component.aplicarModelo({ modelo: 'Básico', faltas: [], questoes: [
      { id: 'q9', origem: 'PROVA', numero: 3, provaId: 'p', tituloProva: 'Banco', enunciado: 'E', materia: 'Redes' }] });
    expect(component.selecionadas().map(x => x.id)).toEqual(['q9']);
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

    service.getBanco.and.returnValue(of({
      content: BANCO.filter(q => q.id !== '2').slice(0, 10), totalElements: 11,
      number: 0, size: 10, materias: ['Algoritmos', 'Banco de dados'], totalQuestoes: 11,
    }));
    service.excluir.and.returnValue(of(undefined));
    component.deleteQuestion(BANCO[1]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(service.excluir).toHaveBeenCalledWith(2);
    expect(component.paginator.length).toBe(11);
  });
});

describe('QuestionComponent duplicando uma prova', () => {
  const COMPOSICAO: Composicao = {
    titulo: 'Cardiologia', disciplina: 'Clínica', dificuldade: 'Difícil', duracaoMinutos: 90,
    embaralharAlternativas: false, gabaritoAoFinal: true,
    questoes: ['q1', 'q2'].map((id, i) => ({ id, origem: 'PROVA' as const, numero: i + 1, provaId: 'p9',
      tituloProva: 'Cardiologia', enunciado: 'Pergunta ' + (i + 1), materia: 'Clínica' })),
  };

  let montagens: jasmine.SpyObj<MontagensCliente>;

  async function abrir(resposta: ReturnType<ProvasDoProfessorCliente['composicao']>, url = '/montar-prova?duplicar=p9') {
    montagens ??= montagensFalsas();
    const service = jasmine.createSpyObj<QuestionService>('QuestionService', ['getBanco', 'excluir', 'publicarProva']);
    service.getBanco.and.returnValue(of({ content: [], totalElements: 0, number: 0, size: 10, materias: [], totalQuestoes: 0 }));
    const turmas = jasmine.createSpyObj<TurmasService>('TurmasService', ['listar', 'detalhe', 'aplicar']);
    turmas.listar.and.returnValue(of([]));
    const provas = jasmine.createSpyObj<ProvasDoProfessorCliente>('ProvasDoProfessorCliente', ['composicao']);
    provas.composicao.and.returnValue(resposta);
    await TestBed.configureTestingModule({
      declarations: [QuestionComponent],
      imports: [EditorialComponent, ExportarComponent, MatTableModule, MatSortModule, MatPaginatorModule, RouterLink, ModelosDeProvaComponent],
      providers: [
        provideRouter([{ path: 'montar-prova', component: QuestionComponent, data: { montar: true } }]),
        provideHttpClient(), provideNoopAnimations(),
        { provide: TurmasService, useValue: turmas },
        { provide: UserService, useValue: { retornaUsuario: () => new BehaviorSubject({ role: 'PROFESSOR' }) } },
        { provide: QuestionService, useValue: service },
        { provide: NotificationService, useValue: jasmine.createSpyObj('NotificationService', ['success', 'error']) },
        { provide: ProvasDoProfessorCliente, useValue: provas },
        { provide: MontagensCliente, useValue: montagens },
      ],
    }).compileComponents();
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl(url, QuestionComponent);
    harness.detectChanges();
    if (url.includes('duplicar')) expect(provas.composicao).toHaveBeenCalledWith('p9');
    return { component, tela: harness.routeNativeElement as HTMLElement, service };
  }

  it('abre o montador com as questões e os dados da prova, para revisar antes de publicar', async () => {
    const { component, tela } = await abrir(of(COMPOSICAO));
    expect(component.montando()).toBeTrue();
    expect(component.selecionadas().map(q => [q.id, q.origem])).toEqual([['q1', 'PROVA'], ['q2', 'PROVA']]);
    const campo = (nome: string) => tela.querySelector<HTMLInputElement>(`.montagem [name=${nome}]`)!;
    expect(campo('titulo').value).toBe('Cardiologia (cópia)');
    expect(campo('disciplina').value).toBe('Clínica');
    expect(tela.querySelector<HTMLSelectElement>('.montagem [name=nivel]')!.value).toBe('Difícil');
    expect(campo('duracao').value).toBe('90');
    expect(campo('embaralhar').checked).toBeFalse();
    expect(campo('modo').checked).toBeTrue();
    expect(campo('abertura').value).toBe('');
    expect(tela.textContent).toContain('A prova original não muda.');
  });

  it('reabre o rascunho do endereço depois de recarregar a página', async () => {
    montagens = montagensFalsas();
    montagens.rascunho.and.returnValue(of({ id: 'r1', atualizadoEm: '2026-12-23T10:00:00', dados: {
      titulo: 'Cardio', disciplina: 'Clínica', dificuldade: 'Fácil', abertura: '2030-01-10', encerramento: '2030-01-20',
      duracaoMinutos: 45, embaralhar: false, gabaritoAoFinal: false, destino: 'todos',
      questoes: [{ id: 'q1', origem: 'PROVA', numero: 1, provaId: 'p', tituloProva: 'Banco', enunciado: 'Primeira', materia: 'Clínica' }],
    } }));
    const { component, tela } = await abrir(of(COMPOSICAO), '/montar-prova?rascunho=r1');
    expect(montagens.rascunho).toHaveBeenCalledWith('r1');
    expect(component.rascunhoId()).toBe('r1');
    expect(component.selecionadas().map(q => q.enunciado)).toEqual(['Primeira']);
    expect(component.destino()).toBe('todos');
    const campo = (nome: string) => tela.querySelector<HTMLInputElement>(`.montagem [name=${nome}]`)!;
    expect(campo('titulo').value).toBe('Cardio');
    expect(campo('abertura').value).toBe('2030-01-10');
    expect(campo('fim').value).toBe('2030-01-20');
    expect(campo('duracao').value).toBe('45');
    expect(campo('embaralhar').checked).toBeFalse();
    expect(tela.textContent).toContain('As alterações são salvas automaticamente.');
  });

  it('explica quando a prova não pode ser duplicada', async () => {
    const { component } = await abrir(throwError(() => ({ status: 403, error: { message: 'Acesso negado' } })));
    expect(component.selecionadas()).toEqual([]);
    expect(component.aviso()).toBe('Acesso negado');
  });
});
