import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BaseChartDirective } from 'ng2-charts';
import { environment } from 'src/environments/environment';
import { ProvaRelatorio, ProvaRelatorioQuestao } from 'src/app/interfaces/prova';
import { provideAppCharts } from 'src/app/shared/charts/chart-theme';
import { ProvaRelatorioComponent } from './prova-relatorio.component';

const API = environment.ApiUrl;

function questao(numero: number, taxaAcerto: number | null, indiceDiscriminacao: number | null): ProvaRelatorioQuestao {
  return {
    questaoId: `q${numero}`,
    numero,
    enunciado: `Enunciado ${numero}`,
    gabarito: 'A',
    acertos: 1,
    erros: 1,
    emBranco: 0,
    taxaAcerto,
    indiceDiscriminacao,
    distratorMaisMarcado: 'B',
    alternativas: [
      { letra: 'A', marcacoes: 1, correta: true },
      { letra: 'B', marcacoes: 1, correta: false },
    ],
  };
}

function relatorio(parcial: Partial<ProvaRelatorio> = {}): ProvaRelatorio {
  return {
    provaId: 'p1',
    totalQuestoes: 2,
    participantes: 6,
    mediaAcertos: 1.2,
    medianaAcertos: 1,
    maiorAcerto: 2,
    menorAcerto: 0,
    taxaAcertoGeral: 0.6,
    distribuicaoAcertos: [{ acertos: 0, alunos: 1 }, { acertos: 1, alunos: 3 }, { acertos: 2, alunos: 2 }],
    questoes: [questao(1, 0.8, 0.5), questao(2, 0.2, -0.1)],
    submissoesDesatualizadas: 0,
    ...parcial,
  };
}

describe('ProvaRelatorioComponent', () => {
  let fixture: ComponentFixture<ProvaRelatorioComponent>;
  let component: ProvaRelatorioComponent;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ProvaRelatorioComponent],
      imports: [BaseChartDirective],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideAppCharts()],
    }).compileComponents();

    fixture = TestBed.createComponent(ProvaRelatorioComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.componentRef.setInput('provaId', 'p1');
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  function responder(corpo: ProvaRelatorio) {
    httpMock.expectOne(`${API}/prova/admin/p1/relatorio`).flush(corpo);
    fixture.detectChanges();
  }

  it('mostra os indicadores e ordena as questões da mais difícil para a mais fácil', () => {
    responder(relatorio());
    const el: HTMLElement = fixture.nativeElement;

    expect(el.textContent).toContain('60%');
    const linhas = Array.from(el.querySelectorAll('tbody tr')).map(tr => tr.querySelector('td')?.textContent?.trim());
    expect(linhas).toEqual(['2', '1']);
    expect(el.querySelectorAll('canvas').length).toBe(2);
  });

  it('classifica dificuldade e discriminação com rótulos textuais', () => {
    responder(relatorio());
    const [facil, dificil] = component.relatorio()!.questoes;

    expect(component.dificuldade(facil)?.texto).toBe('Fácil');
    expect(component.dificuldade(dificil)?.texto).toBe('Difícil');
    expect(component.discriminacao(facil)?.texto).toBe('Boa');
    expect(component.discriminacao(dificil)?.texto).toBe('Negativa');
    expect(component.discriminacao(questao(3, 0.5, null))).toBeNull();
  });

  it('sem participantes mostra o estado vazio e nenhum gráfico', () => {
    responder(relatorio({ participantes: 0, mediaAcertos: null, taxaAcertoGeral: null }));
    const el: HTMLElement = fixture.nativeElement;

    expect(el.textContent).toContain('quando o primeiro aluno responder');
    expect(el.querySelector('canvas')).toBeNull();
  });

  it('avisa quando há respostas anteriores a uma edição da prova', () => {
    responder(relatorio({ submissoesDesatualizadas: 2 }));

    expect(fixture.nativeElement.querySelector('[role="note"]')?.textContent).toContain('2');
  });

  it('mostra erro quando a API falha', () => {
    httpMock.expectOne(`${API}/prova/admin/p1/relatorio`).flush(null, { status: 500, statusText: 'Erro' });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Não foi possível carregar o relatório');
  });
});
