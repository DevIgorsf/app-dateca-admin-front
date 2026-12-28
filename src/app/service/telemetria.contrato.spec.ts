import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from 'src/environments/environment';
import { enviarSinais, telemetria } from './telemetria';

// Contrato comum: este arquivo é idêntico no painel e no aplicativo do aluno. Altere os dois juntos (ADR 0005).
// Os valores aceitos pela API são fixados em ContratosDosAplicativosTest, no app-dateca-backend.
describe('Contrato dos sinais de telemetria', () => {
  const api = environment.ApiUrl;
  const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
  let envio: jasmine.Spy;
  let cliente: HttpClient;
  let http: HttpTestingController;

  beforeEach(() => {
    envio = spyOn(window, 'fetch').and.rejectWith(new Error('sem rede'));
    enviarSinais();
    envio.calls.reset();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([telemetria])), provideHttpClientTesting()],
    });
    cliente = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  const sinais = () => {
    enviarSinais();
    return envio.calls.allArgs().flatMap(([, opcoes]) => JSON.parse(opcoes.body).eventos);
  };
  const estados = () => sinais().map(s => s.estado);

  it('envia só os campos do contrato, sem URL, dados ou credenciais', () => {
    cliente.post(api + '/login?origem=x', { login: '20260001', password: 'minha-senha' },
      { headers: { Authorization: 'Bearer segredo' } }).subscribe();
    const req = http.expectOne(api + '/login?origem=x');
    req.flush({ token: 'jwt-secreto' });
    const [inicio, fim] = sinais();
    expect(estados()).toEqual(['INICIO', 'SUCESSO']);
    for (const s of [inicio, fim]) {
      expect(Object.keys(s).sort()).toEqual(['app', 'estado', 'etapa', 'ms', 'operacao', 'requisicao', 'versao']);
      expect(['PROFESSOR', 'ALUNO']).toContain(s.app);
      expect(s.etapa).toBe('LOGIN');
      expect(s.versao).toMatch(/^[0-9]+[.][0-9]+[.][0-9]+$/);
      expect(s.operacao).toMatch(uuid);
      expect(s.requisicao).toMatch(uuid);
      expect(Number.isInteger(s.ms) && s.ms >= 0 && s.ms <= 3600000).toBeTrue();
    }
    expect(req.request.headers.get('X-Request-Id')).toBe(fim.requisicao);
    expect(req.request.headers.get('X-Operation-Id')).toBe(fim.operacao);
    const [url, opcoes] = envio.calls.mostRecent().args;
    expect(url).toBe(api + '/operacao/eventos/lote');
    expect(opcoes.credentials).toBe('omit');
    expect(opcoes.headers).toEqual({ 'Content-Type': 'application/json' });
    expect(JSON.stringify(envio.calls.allArgs())).not.toMatch(/20260001|senha|segredo|secreto|origem/);
  });

  it('separa recusa da API de falha técnica', () => {
    const casos = { 400: 'REJEICAO', 401: 'REJEICAO', 409: 'REJEICAO', 408: 'FALHA', 429: 'FALHA', 500: 'FALHA', 503: 'FALHA' };
    for (const [status, estado] of Object.entries(casos)) {
      cliente.get(api + '/turmas').subscribe({ error: () => undefined });
      http.expectOne(api + '/turmas').flush(null, { status: Number(status), statusText: 'x' });
      expect(estados().at(-1)).withContext(status).toBe(estado);
    }
    cliente.get(api + '/turmas').subscribe({ error: () => undefined });
    http.expectOne(api + '/turmas').error(new ProgressEvent('error'));
    expect(estados().at(-1)).toBe('FALHA');
  });

  it('conta como abandono o pedido cancelado e não mede outros endereços nem a própria central', () => {
    cliente.get(api + '/turmas').subscribe().unsubscribe();
    http.match(api + '/turmas');
    expect(estados()).toEqual(['INICIO', 'ABANDONO']);
    for (const url of ['https://externo.test/x', api + '/operacao?minutos=60']) {
      cliente.get(url).subscribe();
      const req = http.expectOne(url);
      expect(req.request.headers.has('X-Request-Id')).withContext(url).toBeFalse();
      req.flush({});
    }
    expect(sinais().length).toBe(2);
  });

  it('junta os sinais e manda em lotes de até 20', () => {
    const pedir = (vezes: number) => {
      for (let i = 0; i < vezes; i++) {
        cliente.get(api + '/turmas').subscribe();
        http.expectOne(api + '/turmas').flush({});
      }
    };
    pedir(9);
    expect(envio).not.toHaveBeenCalled();
    pedir(2);
    expect(envio).toHaveBeenCalledTimes(1);
    enviarSinais();
    expect(envio.calls.allArgs().map(([, opcoes]) => JSON.parse(opcoes.body).eventos.length)).toEqual([20, 2]);
    enviarSinais();
    expect(envio).toHaveBeenCalledTimes(2);
  });
});
