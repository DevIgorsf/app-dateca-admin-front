import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { environment } from 'src/environments/environment';
import { Painel } from '../domain/aula-ao-vivo';
import { AulaAoVivoComponent } from './aula-ao-vivo.component';

const API = environment.ApiUrl + '/turmas/t1/ao-vivo';

const pergunta: Painel = {
  id: 'a1', titulo: 'Revisão de cardiologia', turma: 'Turma A', numero: 1, total: 2, fase: 'PERGUNTA',
  faseDesde: '2026-12-22T10:00:00', responderam: 0, convocados: 3, gabarito: null, placar: [], registradas: null,
  questao: { id: 'q1', numero: 1, enunciado: 'Qual a conduta?', imagens: [], alternativas: [
    { letra: 'A', texto: 'Observar', imagens: [], marcacoes: null, correta: null },
    { letra: 'B', texto: 'Operar', imagens: [], marcacoes: null, correta: null },
  ] },
};

describe('AulaAoVivoComponent', () => {
  let fixture: ComponentFixture<AulaAoVivoComponent>;
  let http: HttpTestingController;
  let tela: HTMLElement;

  const botao = (texto: string) =>
    [...tela.querySelectorAll('button')].find(b => b.textContent?.trim() === texto) as HTMLButtonElement;

  beforeEach(() => {
    jasmine.clock().install();
    TestBed.configureTestingModule({
      imports: [AulaAoVivoComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({ turma: 't1', prova: 'p1' }) } } }],
    });
    fixture = TestBed.createComponent(AulaAoVivoComponent);
    http = TestBed.inject(HttpTestingController);
    tela = fixture.nativeElement;
  });

  afterEach(() => {
    fixture.destroy();
    jasmine.clock().uninstall();
    http.verify();
  });

  it('começa, acompanha quem respondeu, revela, avança e encerra com o placar final', () => {
    http.expectOne({ method: 'GET', url: API }).flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    botao('Começar agora').click();
    const inicio = http.expectOne({ method: 'POST', url: API });
    expect(inicio.request.body).toEqual({ prova: 'p1' });
    inicio.flush(pergunta);
    fixture.detectChanges();
    expect(tela.textContent).toContain('Questão 1 de 2');
    expect(tela.querySelector('.contagem')?.textContent).toContain('0 de 3 responderam');

    jasmine.clock().tick(2000);
    http.expectOne({ method: 'GET', url: API }).flush({ ...pergunta, responderam: 2 });
    fixture.detectChanges();
    expect(tela.querySelector('.contagem')?.textContent).toContain('2 de 3 responderam');

    botao('Mostrar resposta').click();
    const revelar = http.expectOne(API + '/revelar');
    expect(revelar.request.body).toEqual({ numero: 1 });
    revelar.flush({ ...pergunta, fase: 'RESULTADO', responderam: 2, gabarito: 'A',
      placar: [{ posicao: 1, nome: 'Ana', pontos: 950, acertos: 1, voce: false }],
      questao: { ...pergunta.questao!, alternativas: [
        { letra: 'A', texto: 'Observar', imagens: [], marcacoes: 1, correta: true },
        { letra: 'B', texto: 'Operar', imagens: [], marcacoes: 1, correta: false },
      ] } });
    fixture.detectChanges();
    expect(tela.querySelector('.contagem')?.textContent).toContain('Resposta certa: A');
    expect(tela.querySelector('li.correta')?.textContent).toContain('Observar');
    expect(tela.querySelector('.placar')?.textContent).toContain('Ana');

    botao('Próxima questão').click();
    expect(http.expectOne(API + '/proxima').request.body).toEqual({ numero: 1 });
  });

  it('encerra pela confirmação e para de consultar', () => {
    http.expectOne(API).flush({ ...pergunta, numero: 2, fase: 'RESULTADO', gabarito: 'A' });
    fixture.detectChanges();
    botao('Ver placar final').click();
    botao('Encerrar').click();
    http.expectOne({ method: 'POST', url: API + '/encerrar' }).flush({ ...pergunta, numero: 2, fase: 'ENCERRADA', questao: null,
      registradas: 2, placar: [{ posicao: 1, nome: 'Ana', pontos: 1900, acertos: 2, voce: false }] });
    fixture.detectChanges();
    expect(tela.textContent).toContain('Placar final');
    expect(tela.textContent).toContain('2 entregas gravadas na prova.');
    jasmine.clock().tick(6000);
    http.expectNone(API);
  });
});
