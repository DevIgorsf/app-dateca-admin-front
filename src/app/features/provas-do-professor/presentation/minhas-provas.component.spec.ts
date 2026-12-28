import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from 'src/environments/environment';
import { prova } from '../domain/provas.spec';
import { ProvasDoProfessorFachada } from '../application/provas-do-professor.fachada';
import { AgendaDoProfessorComponent } from './agenda-do-professor.component';
import { MinhasProvasComponent } from './minhas-provas.component';

const API = environment.ApiUrl + '/prova/professor';
const RASCUNHOS = environment.ApiUrl + '/prova/montagens/rascunhos';
const texto = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('Minhas provas do professor', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    // A agenda usa a fachada da tela que a contém.
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), ProvasDoProfessorFachada],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function abrir<T>(componente: Type<T>, lista: ReturnType<typeof prova>[], rascunhos: unknown[] = []) {
    const fixture = TestBed.createComponent(componente);
    fixture.detectChanges();
    http.expectOne(API).flush(lista);
    http.match(RASCUNHOS).forEach(r => r.flush(rascunhos));
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('lista as provas com destino, versão e o relatório só das publicadas', () => {
    const tela = abrir(MinhasProvasComponent, [
      prova({ id: 'a', titulo: 'Cardiologia', entregas: 3, relatosAbertos: 1 }),
      prova({ id: 'b', titulo: 'Rascunho de cirurgia', situacao: 'Rascunho', turma: null, visibilidade: 'TODOS' }),
    ]);
    const itens = [...tela.querySelectorAll('article')].map(texto);
    expect(itens.length).toBe(2);
    expect([...tela.querySelectorAll('.situacao')].map(texto)).toEqual(['Ativo', 'Rascunho']);
    expect(itens[0]).toContain('Montada · Turma Clínica A · Versão única');
    expect(itens[0]).toContain('3 entregas');
    expect(itens[0]).toContain('1 relato pendente');
    const links = [...tela.querySelectorAll('article a')].map(a => a.getAttribute('href'));
    expect(links).toEqual(['/admin/desempenho?prova=a', '/admin/montar-prova?duplicar=a', '/admin/montar-prova?duplicar=b']);
  });

  it('oferece editar só a versão atual da importada', () => {
    const tela = abrir(MinhasProvasComponent, [
      prova({ id: 'nova', tipo: 'IMPORTADA', versao: 2, versaoAnteriorId: 'velha' }),
    ]);
    const links = [...tela.querySelectorAll('article a')].map(a => [texto(a), a.getAttribute('href')]);
    expect(links).toEqual([['Relatório e impressão', '/admin/desempenho?prova=nova'],
      ['Editar nova versão', '/admin/prova/nova/editar']]);
  });

  it('filtra pela turma escolhida e explica a lista vazia', () => {
    const fixture = TestBed.createComponent(MinhasProvasComponent);
    fixture.detectChanges();
    http.expectOne(API).flush([prova({ id: 'a' }), prova({ id: 'b', turma: { id: 't2', nome: 'Bloco B' } })]);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    const turma = tela.querySelector('select[name="turma"]') as HTMLSelectElement;
    turma.value = 't2';
    turma.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(texto(tela.querySelector('.total')!)).toBe('1 de 2 provas');
    const situacao = tela.querySelector('select[name="situacao"]') as HTMLSelectElement;
    situacao.value = 'Encerrado';
    situacao.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(texto(tela.querySelector('.vazio')!)).toBe('Nenhuma prova com esses filtros.');
    (tela.querySelector('form button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(tela.querySelectorAll('article').length).toBe(2);
  });

  it('avisa a falha e tenta de novo', () => {
    const fixture = TestBed.createComponent(MinhasProvasComponent);
    fixture.detectChanges();
    http.expectOne(API).flush(null, { status: 500, statusText: 'Erro' });
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(texto(tela.querySelector('[role="alert"]')!)).toContain('Não foi possível carregar as suas provas.');
    (tela.querySelector('[role="alert"] button') as HTMLButtonElement).click();
    http.expectOne(API).flush([]);
  });

  it('a agenda mostra o que está em andamento, o que vem e o que pede revisão', () => {
    const tela = abrir(AgendaDoProfessorComponent, [
      prova({ id: 'a', titulo: 'Cardiologia', emAndamento: 2 }),
      prova({ id: 'c', titulo: 'Cirurgia', situacao: 'Agendado', abertura: '2027-01-05' }),
      prova({ id: 'f', titulo: 'Pediatria', situacao: 'Encerrado', relatosAbertos: 2 }),
    ]);
    expect([...tela.querySelectorAll('h3')].map(texto))
      .toEqual(['Em andamento', 'Próximas aplicações', 'Encerradas com relatos pendentes']);
    expect(texto(tela)).toContain('2 respondendo agora');
    expect(texto(tela)).toContain('abre em 05/01/2027');
    expect(texto(tela)).toContain('2 relatos de alunos aguardam parecer');
  });

  it('a agenda leva de volta às montagens salvas como rascunho', () => {
    const tela = abrir(AgendaDoProfessorComponent, [prova({ situacao: 'Encerrado' })],
      [{ id: 'r1', titulo: 'Cardio', questoes: 3, destino: '', atualizadoEm: '2026-12-22T13:05:00' }]);
    expect(tela.querySelector('.vazio')).toBeNull();
    expect([...tela.querySelectorAll('h3')].map(texto)).toEqual(['Montagens não publicadas']);
    expect(tela.querySelector('a[href="/admin/montar-prova?rascunho=r1"]')?.textContent).toBe('Cardio');
    expect(texto(tela)).toContain('3 questões · salvo em 22/12/2026 13:05');
  });

  it('a agenda sem pendências convida a montar uma prova', () => {
    const tela = abrir(AgendaDoProfessorComponent, [prova({ situacao: 'Encerrado' })]);
    expect(texto(tela.querySelector('.vazio')!)).toBe('Nada pendente. Monte uma prova para aplicá-la a uma turma.');
  });
});
