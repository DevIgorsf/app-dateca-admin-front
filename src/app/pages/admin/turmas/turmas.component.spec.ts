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
    await esperar();
  });

  it('sem vaga com contrato vigente, não oferece a turma da instituição', async () => {
    await abrir(null);
    expect(tela.querySelector('input[name=daInstituicao]')).toBeNull();
  });
});
