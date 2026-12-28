import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from 'src/environments/environment';
import { enviarSinais, telemetria } from './telemetria';

describe('Etapas da telemetria neste aplicativo', () => {
  const api = environment.ApiUrl;
  let envio: jasmine.Spy;

  beforeEach(() => {
    envio = spyOn(window, 'fetch').and.resolveTo(new Response());
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([telemetria])), provideHttpClientTesting()],
    });
  });

  function sinais(metodo: string, rota: string, resposta: object = {}) {
    enviarSinais();
    envio.calls.reset();
    TestBed.inject(HttpClient).request(metodo, api + rota).subscribe();
    TestBed.inject(HttpTestingController).expectOne(api + rota).flush(resposta);
    enviarSinais();
    return envio.calls.allArgs().flatMap(([, opcoes]) => JSON.parse(opcoes.body).eventos)
      .map(s => { expect(s.app).toBe('PROFESSOR'); return s.etapa + ' ' + s.estado; });
  }

  it('identifica as jornadas acompanhadas na Central de Operação', () => {
    expect(sinais('POST', '/login')).toContain('LOGIN INICIO');
    expect(sinais('PUT', '/importacao/provas/j1/rascunho')).toContain('RASCUNHO INICIO');
    expect(sinais('PUT', '/prova/admin/p1/edicao')).toContain('RASCUNHO INICIO');
    expect(sinais('POST', '/importacao/provas')).toContain('ARQUIVO INICIO');
    expect(sinais('POST', '/importacao/provas/j1/publicar')).toContain('PUBLICACAO INICIO');
    expect(sinais('POST', '/prova/montar')).toContain('PUBLICACAO INICIO');
    expect(sinais('POST', '/turmas/t1/aplicacoes')).toContain('PUBLICACAO INICIO');
    expect(sinais('GET', '/prova/admin/p1/relatorio')).toContain('RELATORIO INICIO');
    expect(sinais('GET', '/desempenho/turma/topicos')).toContain('RELATORIO INICIO');
    expect(sinais('GET', '/contas')).toContain('REQUISICAO INICIO');
  });

  it('conclui a importação quando o processamento termina, não quando o arquivo chega', () => {
    expect(sinais('POST', '/importacao/provas', { importJobId: 'j1', status: 'PENDENTE' })).toEqual(['ARQUIVO INICIO']);
    expect(sinais('GET', '/importacao/provas/j1', { status: 'EXTRAINDO_IA' }).join()).not.toContain('ARQUIVO');
    expect(sinais('GET', '/importacao/provas/j1', { status: 'ERRO' })).toContain('ARQUIVO FALHA');
    expect(sinais('GET', '/importacao/provas/j1', { status: 'ERRO' }).join()).not.toContain('ARQUIVO');
  });
});
