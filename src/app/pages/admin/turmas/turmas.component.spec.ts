import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from 'src/environments/environment';
import { TurmasComponent } from './turmas.component';
import { Turma } from './turmas.service';

const api = environment.ApiUrl + '/turmas';
const turma: Turma = { id: 't1', nome: 'R1 Clínica', disciplina: 'Clínica médica', periodo: '2027', ativa: true,
  convite: null, validade: null, instituicao: 3, nomeDaInstituicao: 'Hospital Escola' };
const detalhe = { turma, alunos: [], historico: [], aplicacoes: [] };
const meta = { questoes: 60, definida: false, feitas: 15, alunos: 2, semanaInicio: '2026-12-21', semanaFim: '2026-12-27' };

describe('TurmasComponent', () => {
  let fixture: ComponentFixture<TurmasComponent>;
  let http: HttpTestingController;
  let tela: HTMLElement;

  const esperar = async () => {
    for (let i = 0; i < 3; i++) { await new Promise(r => setTimeout(r)); fixture.detectChanges(); }
  };

  async function abrir(instituicao: { id: number; nome: string } | null) {
    TestBed.configureTestingModule({
      imports: [TurmasComponent], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    fixture = TestBed.createComponent(TurmasComponent);
    http = TestBed.inject(HttpTestingController);
    tela = fixture.nativeElement;
    http.expectOne({ method: 'GET', url: api }).flush([turma]);
    http.expectOne(api + '/opcoes').flush({ instituicao });
    await esperar();
    http.expectOne(api + '/t1').flush(detalhe);
    http.expectOne(api + '/t1/meta').flush(meta);
    await esperar();
  }

  afterEach(() => http.verify());

  it('mostra a instituição da turma e permite criar outra para ela', async () => {
    await abrir({ id: 3, nome: 'Hospital Escola' });
    expect(tela.querySelector('nav')?.textContent).toContain('Hospital Escola');
    expect(tela.textContent).toContain('Turma de Hospital Escola: aceita só alunos com vaga nela');
    const caixa = tela.querySelector('input[name=daInstituicao]') as HTMLInputElement;
    expect(caixa.parentElement?.textContent).toContain('Turma de Hospital Escola');
    const component = fixture.componentInstance;
    component.dados = { nome: 'R2', disciplina: 'Cirurgia', periodo: '2027', daInstituicao: true };
    void component.criar(tela.querySelector('dialog') as HTMLDialogElement);
    const pedido = http.expectOne({ method: 'POST', url: api });
    expect(pedido.request.body).toEqual({ nome: 'R2', disciplina: 'Cirurgia', periodo: '2027', daInstituicao: true });
    pedido.flush({ ...turma, id: 't2', nome: 'R2' });
    await esperar();
    http.expectOne({ method: 'GET', url: api }).flush([turma, { ...turma, id: 't2', nome: 'R2' }]);
    http.expectOne(api + '/opcoes').flush({ instituicao: { id: 3, nome: 'Hospital Escola' } });
    await esperar();
    http.expectOne(api + '/t2').flush({ ...detalhe, turma: { ...turma, id: 't2', nome: 'R2' } });
    http.expectOne(api + '/t2/meta').flush(meta);
    await esperar();
  });

  it('exporta a planilha e oferece a aula ao vivo só para prova sem cronômetro nem modo prova', async () => {
    const aplicacao = { id: 'p1', titulo: 'Revisão', status: 'Ativo', abertura: null, encerramento: null, minutos: null,
      gabaritoAoFinal: false, versao: 1, elegiveis: 1, entregas: 0, ausentes: 0, adesao: 0, participantes: [] };
    TestBed.configureTestingModule({
      imports: [TurmasComponent], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    fixture = TestBed.createComponent(TurmasComponent);
    http = TestBed.inject(HttpTestingController);
    tela = fixture.nativeElement;
    http.expectOne({ method: 'GET', url: api }).flush([turma]);
    http.expectOne(api + '/opcoes').flush({ instituicao: null });
    await esperar();
    http.expectOne(api + '/t1').flush({ ...detalhe, aplicacoes: [aplicacao, { ...aplicacao, id: 'p2', minutos: 60 }] });
    http.expectOne(api + '/t1/meta').flush('', { status: 500, statusText: 'Erro' });
    await esperar();
    expect(tela.textContent).not.toContain('Meta da turma na semana');

    const links = [...tela.querySelectorAll('a')].filter(a => a.textContent?.includes('Aplicar ao vivo'));
    expect(links.length).toBe(1);
    expect(links[0].getAttribute('href')).toBe('/admin/ao-vivo?turma=t1&prova=p1');

    const baixar = spyOn(HTMLAnchorElement.prototype, 'click');
    [...tela.querySelectorAll('button')].find(b => b.textContent?.includes('Exportar planilha'))!.click();
    http.expectOne(api + '/t1/planilha').flush(new Blob(['Aluno;Revisão']),
      { headers: { 'Content-Disposition': 'attachment; filename="turma-r1-clinica-2026-12-22.csv"' } });
    await esperar();
    expect(baixar).toHaveBeenCalled();
    expect((baixar.calls.mostRecent().object as HTMLAnchorElement).download).toBe('turma-r1-clinica-2026-12-22.csv');
  });

  it('mostra a meta coletiva e o professor define outra', async () => {
    await abrir(null);
    expect(tela.textContent).toContain('Meta da turma na semana');
    expect(tela.textContent).toContain('15 de 60 questões');
    expect(tela.textContent).toContain('30 por aluno até você definir');
    const component = fixture.componentInstance;
    component.novaMeta = 100;
    void component.definirMeta();
    const pedido = http.expectOne({ method: 'PUT', url: api + '/t1/meta' });
    expect(pedido.request.body).toEqual({ questoes: 100 });
    pedido.flush({ ...meta, questoes: 100, definida: true });
    await esperar();
    expect(tela.textContent).toContain('15 de 100 questões');
    expect(tela.textContent).toContain('definida por você');
  });

  it('mostra os tópicos mais errados e manda a revisão para quem errou', async () => {
    const aplicacao = { id: 'p1', titulo: 'Avaliação', status: 'Ativo', abertura: null, encerramento: null, minutos: null,
      gabaritoAoFinal: false, versao: 1, elegiveis: 2, entregas: 2, ausentes: 0, adesao: 100, participantes: [] };
    TestBed.configureTestingModule({
      imports: [TurmasComponent], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    fixture = TestBed.createComponent(TurmasComponent);
    http = TestBed.inject(HttpTestingController);
    tela = fixture.nativeElement;
    http.expectOne({ method: 'GET', url: api }).flush([turma]);
    http.expectOne(api + '/opcoes').flush({ instituicao: null });
    await esperar();
    http.expectOne(api + '/t1').flush({ ...detalhe, aplicacoes: [aplicacao] });
    http.expectOne(api + '/t1/meta').flush(meta);
    await esperar();

    const component = fixture.componentInstance;
    void component.verTopicos(aplicacao);
    http.expectOne(api + '/t1/aplicacoes/p1/topicos').flush({ prova: 'p1', titulo: 'Avaliação', entregas: 2, topicos: [
      { topico: 'Cardiologia', questoes: 2, respostas: 4, erros: 3, taxaErro: 75, alunos: 2, disponiveis: 8 },
      { topico: 'Pneumologia', questoes: 1, respostas: 2, erros: 0, taxaErro: 0, alunos: 0, disponiveis: 3 },
    ] });
    await esperar();
    expect(tela.textContent).toContain('75% de erro');
    expect(tela.textContent).toContain('Ninguém errou');
    const mandar = [...tela.querySelectorAll('button')].filter(b => b.textContent?.includes('Mandar 5'));
    expect(mandar.length).toBe(1);
    mandar[0].click();
    expect(component.pergunta).toContain('Mandar 5 questões de Cardiologia para 2 alunos que erraram');
    component.confirmar!();
    const pedido = http.expectOne({ method: 'POST', url: api + '/t1/aplicacoes/p1/revisao' });
    expect(pedido.request.body).toEqual({ topico: 'Cardiologia', questoes: 5 });
    pedido.flush({ id: 'r1', titulo: 'Revisão · Cardiologia', questoes: 5, alunos: 2 });
    await esperar();
    http.expectOne({ method: 'GET', url: api }).flush([turma]);
    http.expectOne(api + '/opcoes').flush({ instituicao: null });
    await esperar();
    http.expectOne(api + '/t1').flush({ ...detalhe, aplicacoes: [aplicacao] });
    http.expectOne(api + '/t1/meta').flush(meta);
    await esperar();
    expect(tela.textContent).toContain('Revisão · Cardiologia enviada para 2 alunos, com 5 questões.');
  });

  it('sem vaga com contrato vigente, não oferece a turma da instituição', async () => {
    await abrir(null);
    expect(tela.querySelector('input[name=daInstituicao]')).toBeNull();
  });
});
