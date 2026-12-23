import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from 'src/environments/environment';
import { Plano } from '../domain/plano';
import { PlanosComponent } from './planos.component';

const api = environment.ApiUrl + '/acessos';
const beneficios = [
  { recurso: 'SIMULADO', rotulo: 'Simulados criados', janela: 'MES', modo: 'LIVRE', limite: null },
  { recurso: 'QUIZ', rotulo: 'Questões respondidas no quiz', janela: 'DIA', modo: 'LIVRE', limite: null },
];
const planos: Plano[] = [
  { id: 1, publico: 'ALUNO', nome: 'Gratuito', descricao: '', gratuito: true, ativo: true, piloto: false, grupo: false, revisao: 4, beneficios: beneficios as Plano['beneficios'], segmentos: [1], contas: 12 },
  { id: 2, publico: 'PROFESSOR', nome: 'Gratuito', descricao: '', gratuito: true, ativo: true, piloto: false, grupo: false, revisao: 0, beneficios: [], segmentos: [1], contas: 3 },
  { id: 3, publico: 'ALUNO', nome: 'Transição', descricao: '', gratuito: false, ativo: true, piloto: false, grupo: false, revisao: 0, beneficios: [], segmentos: [1], contas: 10 },
];

describe('PlanosComponent', () => {
  let fixture: ComponentFixture<PlanosComponent>;
  let http: HttpTestingController;
  let tela: HTMLElement;

  function carregar(lista = planos) {
    http.expectOne({ method: 'GET', url: api + '/planos' }).flush(lista);
    http.expectOne(environment.ApiUrl + '/segmentos').flush([{ id: 1, nome: 'Medicina', situacao: 'ATIVO' }]);
    http.expectOne(api + '/simulacao').flush({ calculadaEm: '2026-12-21T12:00:00Z', linhas: [
      { publico: 'ALUNO', recurso: 'SIMULADO', rotulo: 'Simulados criados', janela: 'MES', modo: 'LIMITADO', limite: 5,
        contas: 12, acimaDoGratuito: 4, cobertasPorConcessao: 3, operacoesAcima: 2 }] });
    http.expectOne(api + '/planos/1/historico').flush([{ autor: 9, acao: 'EDITAR', anterior: 'a', posterior: 'b', data: '2026-12-21T12:00:00Z' }]);
    fixture.detectChanges();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [PlanosComponent], providers: [provideHttpClient(), provideHttpClientTesting()] });
    fixture = TestBed.createComponent(PlanosComponent);
    http = TestBed.inject(HttpTestingController);
    tela = fixture.nativeElement;
    carregar();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('abre o gratuito do aluno com a simulação e o histórico', () => {
    expect(tela.querySelector('section h2 + .linha, .linha.ativa')?.textContent).toContain('Gratuito');
    expect(tela.textContent).toContain('4 de 12');
    expect(tela.textContent).toContain('2 operações passariam do limite atual');
    expect(tela.textContent).toContain('Edição');
    expect([...tela.querySelectorAll('form button')].map(b => b.textContent?.trim())).not.toContain('Excluir');
  });

  it('muda um limite e envia a revisão vista', async () => {
    const modo = tela.querySelector('select[aria-label="Modo de Simulados criados"]') as HTMLSelectElement;
    modo.value = 'LIMITADO';
    modo.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();
    const limite = tela.querySelector('input[aria-label="Limite de Simulados criados"]') as HTMLInputElement;
    limite.value = '3';
    limite.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    tela.querySelector('section form')!.dispatchEvent(new Event('submit'));
    const pedido = http.expectOne({ method: 'PUT', url: api + '/planos/1' });
    expect(pedido.request.body.revisao).toBe(4);
    expect(pedido.request.body.beneficios[0]).toEqual({ recurso: 'SIMULADO', modo: 'LIMITADO', limite: 3 });
    expect(pedido.request.body.beneficios[1]).toEqual({ recurso: 'QUIZ', modo: 'LIVRE', limite: null });
    expect(pedido.request.body.segmentos).toEqual([1]);
    pedido.flush(planos[0]);
    carregar();
    expect(tela.textContent).toContain('A mudança já vale para as contas.');
  });

  it('marca um plano de aluno como do piloto', async () => {
    (tela.querySelectorAll('.linha')[1] as HTMLButtonElement).click();
    http.expectOne(api + '/planos/3/historico').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();
    const piloto = tela.querySelector('input[name=piloto]') as HTMLInputElement;
    expect(tela.querySelector('input[name=grupo]')).withContext('plano de aluno pode ser em grupo').not.toBeNull();
    expect(piloto.checked).toBeFalse();
    piloto.click();
    fixture.detectChanges();
    tela.querySelector('section form')!.dispatchEvent(new Event('submit'));
    const pedido = http.expectOne({ method: 'PUT', url: api + '/planos/3' });
    expect(pedido.request.body.piloto).toBeTrue();
    expect(pedido.request.body.grupo).toBeFalse();
    pedido.flush({ ...planos[2], piloto: true });
    http.expectOne({ method: 'GET', url: api + '/planos' }).flush([planos[0], planos[1], { ...planos[2], piloto: true }]);
    http.expectOne(environment.ApiUrl + '/segmentos').flush([]);
    http.expectOne(api + '/simulacao').flush({ calculadaEm: '2026-12-21T12:00:00Z', linhas: [] });
    http.expectOne(api + '/planos/3/historico').flush([]);
    fixture.detectChanges();
    expect(tela.querySelector('.selo.piloto')?.textContent).toBe('Piloto');
  });

  it('troca de público', () => {
    const professor = [...tela.querySelectorAll('[role=tab]')].find(b => b.textContent?.includes('Professor')) as HTMLButtonElement;
    professor.click();
    http.expectOne(api + '/planos/2/historico').flush([]);
    fixture.detectChanges();
    expect(tela.textContent).toContain('Planos de professor');
    expect(tela.textContent).toContain('3 contas');
    expect([...tela.querySelectorAll('.linha')].map(l => l.textContent)).not.toContain(jasmine.stringContaining('Transição'));
  });
});
