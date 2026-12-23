import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from 'src/environments/environment';
import { Diagnostico } from '../domain/plano';
import { AcessoDaContaComponent } from './acesso-da-conta.component';

const api = environment.ApiUrl + '/acessos';
const diagnostico: Diagnostico = {
  conta: 7, publico: 'ALUNO', criadaEm: '2026-12-01T12:00:00Z', observacao: true, historico: [],
  recursos: [{ recurso: 'SIMULADO', rotulo: 'Simulados criados', janela: 'MES', modo: 'LIVRE', limite: null, consumo: 12,
    desde: null, renovaEm: '2027-01-01T03:00:00Z', excedido: false, modoGratuito: 'LIMITADO', limiteGratuito: 10, excedidoNoGratuito: true,
    origem: { plano: 5, nome: 'Piloto', tipo: 'MANUAL', concessao: 9, fim: '2027-01-21T03:00:00Z' } }],
  segmentos: [{ id: 1, nome: 'Medicina', origens: [{ plano: 1, nome: 'Gratuito', tipo: 'GRATUITO', concessao: null, fim: null },
    { plano: 0, nome: 'Hospital Escola', tipo: 'INSTITUICAO', concessao: null, fim: '2027-03-01T03:00:00Z', instituicao: 3 }] }],
  instituicao: { id: 3, nome: 'Hospital Escola', vigente: true, fim: '2027-03-01T03:00:00Z' },
  concessoes: [{ id: 9, plano: 5, nomePlano: 'Piloto', tipo: 'MANUAL', situacao: 'VIGENTE', motivo: 'Piloto de residência',
    inicio: '2026-12-21T12:00:00Z', fim: '2027-01-21T03:00:00Z', autor: 1, revogadaEm: null, revogadaPor: null, motivoRevogacao: null }],
};

describe('AcessoDaContaComponent', () => {
  let fixture: ComponentFixture<AcessoDaContaComponent>;
  let http: HttpTestingController;
  let tela: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [AcessoDaContaComponent], providers: [provideHttpClient(), provideHttpClientTesting()] });
    fixture = TestBed.createComponent(AcessoDaContaComponent);
    fixture.componentRef.setInput('conta', 7);
    http = TestBed.inject(HttpTestingController);
    tela = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne(api + '/contas/7').flush(diagnostico);
    http.expectOne(api + '/contas/7/grupo').flush({
      posicao: 'TITULAR', titular: 'Ana Souza', planos: ['Turma 5'], vigente: true, fim: '2027-02-01T03:00:00Z', pessoas: 2, maximo: 5,
      integrantes: [{ conta: 7, nome: 'Ana Souza', titular: true, entrouEm: null },
        { conta: 8, nome: 'Bia Lima', titular: false, entrouEm: '2026-12-22T12:00:00Z' }],
    });
    http.expectOne(api + '/planos').flush([
      { id: 1, publico: 'ALUNO', nome: 'Gratuito', gratuito: true, ativo: true },
      { id: 5, publico: 'ALUNO', nome: 'Piloto', gratuito: false, ativo: true },
      { id: 6, publico: 'PROFESSOR', nome: 'Docente', gratuito: false, ativo: true },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => {
    http.match(api + '/contas/7/grupo').forEach(r => r.flush(null, { status: 204, statusText: 'Sem grupo' }));
    http.verify();
  });

  it('explica de onde vem cada acesso', () => {
    expect(tela.textContent).toContain('12, sem limite');
    expect(tela.textContent).toContain('Pela liberação do plano Piloto até 20/01/2027');
    expect(tela.textContent).toContain('Medicina');
    expect(tela.textContent).toContain('Piloto de residência');
    expect(tela.textContent).toContain('Vaga em Hospital Escola: sem limite até 28/02/2027');
    expect(tela.textContent).toContain('Hospital Escola (vaga)');
    const opcoes = [...tela.querySelectorAll('select[name=plano] option')].map(o => o.textContent?.trim());
    expect(opcoes).toEqual(['Escolha', 'Piloto']);
    expect(tela.textContent).toContain('Titular do grupo: Turma 5 até 31/01/2027. 2 de 5 pessoas.');
    expect(tela.textContent).toContain('Bia Lima · conta #8 · desde 22/12/2026');
  });

  it('libera um plano com prazo e motivo', async () => {
    const plano = tela.querySelector('select[name=plano]') as HTMLSelectElement;
    plano.value = plano.options[1].value;
    plano.dispatchEvent(new Event('change'));
    const motivo = tela.querySelector('input[name=motivo]') as HTMLInputElement;
    motivo.value = ' Piloto ';
    motivo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    tela.querySelector('form.liberar')!.dispatchEvent(new Event('submit'));
    const pedido = http.expectOne({ method: 'POST', url: api + '/contas/7/liberacoes' });
    expect(pedido.request.body.plano).toBe(5);
    expect(pedido.request.body.motivo).toBe('Piloto');
    expect(pedido.request.body.ate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    pedido.flush(diagnostico);
    fixture.detectChanges();
    expect(tela.textContent).toContain('Plano liberado.');
  });

  it('mostra o motivo do conflito ao revogar', async () => {
    const revogar = [...tela.querySelectorAll('button')].find(b => b.textContent?.trim() === 'Revogar') as HTMLButtonElement;
    revogar.click();
    fixture.detectChanges();
    const campo = tela.querySelector('dialog textarea') as HTMLTextAreaElement;
    campo.value = 'Saiu do piloto';
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    tela.querySelector('dialog form')!.dispatchEvent(new Event('submit'));
    http.expectOne({ method: 'POST', url: api + '/contas/7/liberacoes/9/revogar' })
      .flush({ message: 'A liberação já terminou.' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(tela.querySelector('dialog [role=alert]')?.textContent).toContain('A liberação já terminou.');
  });
});
