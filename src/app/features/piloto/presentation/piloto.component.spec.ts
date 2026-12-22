import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from 'src/environments/environment';
import { faixasValidas, Painel, percentual } from '../domain/piloto';
import { PilotoComponent } from './piloto.component';

const api = environment.ApiUrl + '/piloto';
const painel = (mudancas: Partial<Painel> = {}): Painel => ({
  calculadoEm: '2026-12-21T12:00:00Z', participantes: 2, ativosNaSemana: 1, questoes: 40, simulados: 3, relatos: 2, respostas: 2,
  distribuicao: [
    { faixa: 1, rotulo: 'Não pagaria', respostas: 0 },
    { faixa: 2, rotulo: 'De R$ 20 a R$ 39', respostas: 1 },
    { faixa: null, rotulo: 'Preferiu não responder', respostas: 1 },
  ],
  comentarios: [{ faixa: 'De R$ 20 a R$ 39', texto: 'Faltam questões de pediatria', data: '2026-12-20T10:00:00Z' }],
  contas: [
    { conta: 7, plano: 'Piloto', inicio: '2026-12-01T03:00:00Z', fim: null, diasAtivos: 5, ativoNaSemana: true, questoes: 40,
      simulados: 3, relatos: 2, ultimoDia: '2026-12-20', resposta: 'De R$ 20 a R$ 39' },
    { conta: 8, plano: 'Piloto', inicio: '2026-12-18T03:00:00Z', fim: null, diasAtivos: 0, ativoNaSemana: false, questoes: 0,
      simulados: 0, relatos: 0, ultimoDia: null, resposta: null },
  ],
  faixasEditaveis: false,
  ...mudancas,
});

describe('PilotoComponent', () => {
  let fixture: ComponentFixture<PilotoComponent>;
  let http: HttpTestingController;
  let tela: HTMLElement;

  async function estabilizar() {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function abrir(p: Painel) {
    TestBed.configureTestingModule({ imports: [PilotoComponent], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    fixture = TestBed.createComponent(PilotoComponent);
    http = TestBed.inject(HttpTestingController);
    tela = fixture.nativeElement;
    http.expectOne(api + '/painel').flush(p);
    await estabilizar();
  }

  afterEach(() => http.verify());

  const botao = (texto: string) => [...tela.querySelectorAll('button')].find(b => b.textContent?.trim() === texto) as HTMLButtonElement;

  it('mostra uso, relatos, participantes e a distribuição das respostas', async () => {
    await abrir(painel());
    expect(tela.querySelector('.numeros')?.textContent).toContain('2participantes');
    expect(tela.textContent).toContain('2erros relatados');
    expect(tela.textContent).toContain('Ainda não usou');
    expect(tela.textContent).toContain('Sem resposta');
    expect(tela.textContent).toContain('1 · 50%');
    expect(tela.textContent).toContain('Faltam questões de pediatria');
    expect(tela.textContent).toContain('ficaram fixas');
    expect(tela.querySelector('input[aria-label="Faixa 1"]')).toBeNull();
  });

  it('edita as faixas enquanto ninguém respondeu', async () => {
    await abrir(painel({ respostas: 0, comentarios: [], faixasEditaveis: true,
      distribuicao: [{ faixa: 1, rotulo: 'Não pagaria', respostas: 0 }, { faixa: 2, rotulo: 'Até R$ 19', respostas: 0 },
        { faixa: null, rotulo: 'Preferiu não responder', respostas: 0 }] }));
    expect(tela.querySelectorAll('.faixa').length).toBe(2);
    expect(botao('Remover').disabled).toBeTrue();
    botao('Nova faixa').click();
    await estabilizar();
    const nova = tela.querySelector('input[aria-label="Faixa 3"]') as HTMLInputElement;
    nova.value = ' Até R$ 19 ';
    nova.dispatchEvent(new Event('input'));
    await estabilizar();
    expect(botao('Salvar faixas').disabled).toBeTrue();
    nova.value = ' R$ 20 ou mais ';
    nova.dispatchEvent(new Event('input'));
    await estabilizar();
    botao('Salvar faixas').click();
    const pedido = http.expectOne({ method: 'PUT', url: api + '/faixas' });
    expect(pedido.request.body).toEqual({ rotulos: ['Não pagaria', 'Até R$ 19', 'R$ 20 ou mais'] });
    pedido.flush([]);
    http.expectOne(api + '/painel').flush(painel({ faixasEditaveis: true }));
    await estabilizar();
    expect(tela.textContent).toContain('Faixas salvas');
  });

  it('mostra o motivo quando a API recusa as faixas', async () => {
    await abrir(painel({ faixasEditaveis: true }));
    tela.querySelector('form')!.dispatchEvent(new Event('submit'));
    http.expectOne({ method: 'PUT', url: api + '/faixas' })
      .flush({ message: 'A pesquisa já tem respostas. Mudar as faixas agora misturaria resultados.' }, { status: 409, statusText: 'Conflict' });
    await estabilizar();
    expect(tela.querySelector('[role=alert]')?.textContent).toContain('misturaria resultados');
  });
});

describe('regras do piloto', () => {
  it('valida as faixas como a API', () => {
    expect(faixasValidas(['Sim'])).toBeFalse();
    expect(faixasValidas(['Sim', 'sim '])).toBeFalse();
    expect(faixasValidas(['Sim', ' '])).toBeFalse();
    expect(faixasValidas(['Sim', 'Não'])).toBeTrue();
    expect(faixasValidas(Array.from({ length: 11 }, (_, i) => 'F' + i))).toBeFalse();
    expect(percentual(1, 3)).toBe(33);
    expect(percentual(0, 0)).toBe(0);
  });
});
