import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from 'src/environments/environment';
import { Cobertura, metasValidas, progresso } from '../domain/cobertura';
import { CoberturaComponent } from './cobertura.component';

const api = environment.ApiUrl;
const ind = (total: number, conferidas = 0, classificadas = 0, comentadas = 0) => ({ total, conferidas, classificadas, comentadas });
const cobertura = (segmento = 1): Cobertura => ({
  calculadaEm: '2026-12-21T12:00:00Z', segmento, total: ind(5, 2, 4, 1), semArea: 1,
  areas: [
    { area: 'Clínica médica', meta: 3, questoes: ind(3, 2, 3, 1), faltam: 0 },
    { area: 'Pediatria', meta: 200, questoes: ind(1, 0, 1, 0), faltam: 199 },
    { area: 'Dermatologia', meta: null, questoes: ind(0), faltam: 0 },
  ],
  bancas: [{ banca: 'USP', total: 4, anos: [{ ano: 2025, total: 3 }, { ano: null, total: 1 }] }],
});
const metas = [{ area: 'Clínica médica', minimo: 3 }, { area: 'Pediatria', minimo: 200 }];

describe('CoberturaComponent', () => {
  let fixture: ComponentFixture<CoberturaComponent>;
  let http: HttpTestingController;
  let tela: HTMLElement;

  async function estabilizar() {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [CoberturaComponent], providers: [provideHttpClient(), provideHttpClientTesting()] });
    fixture = TestBed.createComponent(CoberturaComponent);
    http = TestBed.inject(HttpTestingController);
    tela = fixture.nativeElement;
    http.expectOne(api + '/segmentos').flush([{ id: 1, nome: 'Medicina', situacao: 'ATIVO' }, { id: 2, nome: 'Direito', situacao: 'RASCUNHO' }]);
    http.expectOne(api + '/cobertura/metas').flush(metas);
    http.expectOne(r => r.url === api + '/cobertura' && r.params.get('segmento') === '1').flush(cobertura());
    await estabilizar();
  });

  afterEach(() => http.verify());

  const botao = (texto: string) => [...tela.querySelectorAll('button')].find(b => b.textContent?.trim() === texto) as HTMLButtonElement;

  it('compara cada área com a meta e mostra bancas e anos', () => {
    const linhas = [...tela.querySelectorAll('tbody tr')].map(l => l.textContent);
    expect(linhas[0]).toContain('Meta atingida');
    expect(linhas[0]).toContain('2 (67%)');
    expect(linhas[1]).toContain('199');
    expect(linhas[2]).toContain('Sem meta');
    expect(tela.textContent).toContain('1 questão está sem área');
    expect(tela.textContent).toContain('USP · 4 questões');
    expect(tela.textContent).toContain('Sem ano: 1');
  });

  it('troca de segmento', async () => {
    const select = tela.querySelector('.segmento select') as HTMLSelectElement;
    select.value = select.options[1].value;
    select.dispatchEvent(new Event('change'));
    http.expectOne(r => r.url === api + '/cobertura' && r.params.get('segmento') === '2').flush({ ...cobertura(2), bancas: [] });
    await estabilizar();
    expect(tela.textContent).toContain('Nenhuma questão oficial neste segmento ainda.');
  });

  it('salva as metas editadas', async () => {
    botao('Nova área').click();
    await estabilizar();
    const area = tela.querySelector('input[aria-label="Área 3"]') as HTMLInputElement;
    area.value = ' Cirurgia ';
    area.dispatchEvent(new Event('input'));
    await estabilizar();
    botao('Salvar metas').click();
    const pedido = http.expectOne({ method: 'PUT', url: api + '/cobertura/metas' });
    expect(pedido.request.body).toEqual([...metas, { area: 'Cirurgia', minimo: 200 }]);
    pedido.flush([...metas, { area: 'Cirurgia', minimo: 200 }]);
    http.expectOne(r => r.url === api + '/cobertura').flush(cobertura());
    await estabilizar();
    expect(tela.textContent).toContain('Metas salvas.');
  });
});

describe('regras da cobertura', () => {
  it('valida as metas como a API, sem diferenciar acento', () => {
    expect(metasValidas([])).toBeFalse();
    expect(metasValidas([{ area: 'Clínica', minimo: 1 }, { area: 'clinica ', minimo: 2 }])).toBeFalse();
    expect(metasValidas([{ area: 'Clínica', minimo: -1 }])).toBeFalse();
    expect(metasValidas([{ area: 'Clínica', minimo: 1.5 }])).toBeFalse();
    expect(metasValidas([{ area: 'Clínica', minimo: 0 }, { area: 'Cirurgia', minimo: 100000 }])).toBeTrue();
    expect(progresso({ area: 'A', meta: 200, questoes: { total: 50, conferidas: 0, classificadas: 0, comentadas: 0 }, faltam: 150 })).toBe(25);
    expect(progresso({ area: 'A', meta: 10, questoes: { total: 50, conferidas: 0, classificadas: 0, comentadas: 0 }, faltam: 0 })).toBe(100);
  });
});
