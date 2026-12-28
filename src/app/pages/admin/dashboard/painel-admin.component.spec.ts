import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminModule } from 'src/app/pages/admin/admin.module';

import {
  Comparacao, PainelAdminComponent, PainelDaOperacao, Resumo, alertasDaOperacao, plural, variacao,
} from './painel-admin.component';

const zero: Comparacao = { atual: 0, anterior: 0 };

function serie(dias: number, respondidas = 0, acertos = 0) {
  return Array.from({ length: dias }, (_, i) => ({ dia: `2026-12-${String(i + 1).padStart(2, '0')}`, respondidas, acertos }));
}

function resumo(dias: number, mudar: Partial<NonNullable<Resumo['uso']>> = {}): Resumo {
  return {
    calculadoEm: '2026-12-24T12:00:00Z',
    dias,
    pendencias: { denuncias: 0, leads: 0, importacoes: 0, gabaritos: 0, convitesPendentes: 0, convitesVencidos: 0 },
    uso: {
      inicio: '2026-12-18', fim: '2026-12-24',
      alunosAtivos: zero, novasContas: zero,
      planos: { contas: zero, porPlano: [], grupos: 0, membrosDeGrupo: 0 },
      professoresAtivos: zero, instituicoes: zero, serie: serie(dias),
      ...mudar,
    },
    conteudo: { provasOficiais: 0, provasDeUsuarios: 0, questoesDoBanco: 0, questoesDeUsuarios: 0 },
  };
}

const coleta = '2026-12-24T12:00:00Z';
const operacaoOk: PainelDaOperacao = {
  coleta, desde: '2026-12-20T00:00:00Z', fila: 0, ultimaTarefa: null,
  aplicacoes: [{ app: 'API', versao: '0.0.2', ultima: coleta, parcial: false,
    linhas: [{ nome: '/prova', inicios: 0, sucessos: 10, falhas: 0, rejeicoes: 1, abandonos: 0, p95: 120 }] }],
  sondas: [],
};

const cobertura = {
  calculadaEm: coleta, segmento: 1, semArea: 0, bancas: [],
  total: { total: 0, conferidas: 0, classificadas: 0, comentadas: 0 },
  areas: [],
};

const piloto = (participantes: number) => ({
  calculadoEm: coleta, participantes, ativosNaSemana: 0, questoes: 0, simulados: 0, relatos: 0, respostas: 0,
  distribuicao: [], comentarios: [], contas: [], faixasEditaveis: true,
});

describe('PainelAdminComponent', () => {
  let fixture: ComponentFixture<PainelAdminComponent>;
  let component: PainelAdminComponent;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminModule],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(PainelAdminComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const el = (seletor: string) => (fixture.nativeElement as HTMLElement).querySelector(seletor) as HTMLElement | null;
  const render = async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); };

  function responderResumo(corpo: Resumo | null, dias = 7) {
    const req = http.expectOne(r => r.url.endsWith('/admin/painel/resumo') && r.params.get('dias') === String(dias));
    if (corpo) req.flush(corpo);
    else req.flush('falhou', { status: 500, statusText: 'Erro' });
  }

  function responderOutras(participantesDoPiloto = 0, comSegmentos = true) {
    http.expectOne(r => r.url.endsWith('/operacao') && r.params.get('minutos') === '1440').flush(operacaoOk);
    http.expectOne(r => r.url.endsWith('/piloto/painel')).flush(piloto(participantesDoPiloto));
    // A lista de segmentos só é pedida na primeira carga; depois vale o segmento escolhido.
    if (comSegmentos) {
      http.expectOne(r => r.url.endsWith('/segmentos')).flush([
        { id: 2, nome: 'Concursos', situacao: 'ATIVO' }, { id: 1, nome: 'Residência médica', situacao: 'ATIVO' },
      ]);
    }
    http.expectOne(r => r.url.endsWith('/cobertura') && r.params.get('segmento') === '1').flush(cobertura);
  }

  it('mostra esqueletos enquanto carrega e o estado vazio sem inventar pendências', async () => {
    expect(el('.esqueleto')).toBeTruthy();
    expect(texto()).toContain('Carregando');

    responderResumo(resumo(7));
    responderOutras(0);
    await render();

    expect(el('.esqueleto')).toBeNull();
    const pendencias = fixture.nativeElement.querySelectorAll('.pendencia');
    expect(pendencias.length).toBe(6);
    expect(fixture.nativeElement.querySelectorAll('.pendencia--zero').length).toBe(6);
    expect(texto()).toContain('Nada pendente');
    expect(texto()).toContain('Tudo em dia.');
    expect(texto()).toContain('Nenhuma questão respondida no período.');
    expect(el('canvas')).toBeNull();
    expect(el('[data-estado="ok"]')).toBeTruthy();
    // Sem participantes, a seção do piloto não aparece.
    expect(el('#titulo-piloto')).toBeNull();
    expect(texto()).toContain('Atualizado às');
    expect(component.segmento()).toBe(1);
  });

  it('se o resumo falha, as outras seções continuam e só as dele mostram erro', async () => {
    responderResumo(null);
    responderOutras(3);
    await render();

    expect(texto()).toContain('Não foi possível carregar o uso da plataforma');
    expect(texto()).toContain('Não foi possível contar as pendências');
    // A pendência da operação vem de outra fonte e continua contada.
    expect(el('[data-pendencia="operacao"]')?.textContent).toContain('Nada pendente');
    expect(el('[data-pendencia="denuncias"]')?.textContent).toContain('Não foi possível contar');
    expect(el('#titulo-banco')).toBeTruthy();
    expect(texto()).not.toContain('Não foi possível carregar a cobertura');
    expect(el('[data-estado="ok"]')).toBeTruthy();
    expect(el('#titulo-piloto')).toBeTruthy();

    component.atualizar();
    responderResumo(resumo(7));
    responderOutras(3, false);
    await render();
    expect(texto()).not.toContain('Não foi possível carregar o uso da plataforma');
  });

  it('troca o período e mostra a variação com texto e ícone', async () => {
    responderResumo(resumo(7, { alunosAtivos: { atual: 12, anterior: 10 }, serie: serie(7, 4, 3) }));
    responderOutras();
    await render();

    const alunos = () => el('[data-cartao="alunos"]')!;
    expect(alunos().textContent).toContain('12');
    expect(alunos().textContent).toContain('▲ 20% em relação aos 7 dias anteriores');
    expect(alunos().querySelector('.variacao--alta .bi-arrow-up-right')).toBeTruthy();
    expect(fixture.nativeElement.querySelectorAll('canvas[aria-label]').length).toBe(2);

    (Array.from(fixture.nativeElement.querySelectorAll('[aria-label="Período"] button')) as HTMLButtonElement[])
      .find(b => b.textContent?.includes('30'))!.click();
    responderResumo(resumo(30, { alunosAtivos: { atual: 5, anterior: 10 } }), 30);
    await render();

    expect(component.periodo()).toBe(30);
    expect(alunos().textContent).toContain('▼ 50% em relação aos 30 dias anteriores');
    expect(alunos().querySelector('.variacao--queda .bi-arrow-down-right')).toBeTruthy();
    expect(el('[aria-label="Período"] button[aria-pressed="true"]')?.textContent).toContain('30');
  });

  it('conta as pendências no singular e no plural', async () => {
    const r = resumo(7);
    r.pendencias = { denuncias: 1, leads: 3, importacoes: 0, gabaritos: 2, convitesPendentes: 1, convitesVencidos: 2 };
    responderResumo(r);
    responderOutras();
    await render();

    expect(el('[data-pendencia="denuncias"]')?.textContent).toContain('1 denúncia aguarda decisão');
    expect(el('[data-pendencia="leads"]')?.textContent).toContain('3 pedidos de demonstração aguardam contato');
    expect(el('[data-pendencia="gabaritos"]')?.textContent).toContain('2 provas estão com o gabarito por conferir');
    expect(el('[data-pendencia="convites"]')?.textContent).toContain('1 convite aguarda resposta e 2 convites venceram');
    expect(el('[data-pendencia="importacoes"]')?.classList).toContain('pendencia--zero');
    expect(texto()).toContain('9 itens pedem ação.');
  });
});

describe('regras do painel da administração', () => {
  it('variação sem base anterior não inventa porcentagem', () => {
    expect(variacao({ atual: 4, anterior: null }, 7)).toEqual(jasmine.objectContaining({ direcao: 'sem-base' }));
    expect(variacao(null, 7).texto).toBe('Sem histórico para comparar');
    expect(variacao({ atual: 4, anterior: 0 }, 7).texto).toContain('▲ 4 a mais');
    expect(variacao({ atual: 3, anterior: 3 }, 30).direcao).toBe('estavel');
  });

  it('plural usa o número formatado', () => {
    expect(plural(1, 'questão', 'questões')).toBe('1 questão');
    expect(plural(1200, 'questão', 'questões')).toBe('1.200 questões');
  });

  it('aponta sonda com falhas seguidas e fila parada', () => {
    const alertas = alertasDaOperacao({
      ...operacaoOk, fila: 2, ultimaTarefa: '2026-12-24T11:30:00Z',
      sondas: [{ app: 'ALUNO', data: '2026-12-24T11:58:00Z', falhasSeguidas: 3 }],
    });
    expect(alertas).toEqual(['Sonda do app do aluno com 3 falhas seguidas', 'Fila de importação parada com 2 tarefas']);
    expect(alertasDaOperacao({ ...operacaoOk, fila: 2, ultimaTarefa: '2026-12-24T11:55:00Z' })).toEqual([]);
  });
});
