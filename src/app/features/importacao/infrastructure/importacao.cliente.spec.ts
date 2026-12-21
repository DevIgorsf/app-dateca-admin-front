import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from 'src/environments/environment';
import { ImportacaoCliente } from './importacao.cliente';

describe('ImportacaoCliente', () => {
  let service: ImportacaoCliente;
  let httpMock: HttpTestingController;
  const API = environment.ApiUrl;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ImportacaoCliente);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('getDraft faz GET no endpoint de rascunho', () => {
    service.getDraft('job-1').subscribe();
    const req = httpMock.expectOne(`${API}/importacao/provas/job-1/rascunho`);
    expect(req.request.method).toBe('GET');
    req.flush({
      importJobId: 'job-1', title: null, institution: null, year: null,
      edition: null, subjectArea: null, questions: [],
    });
  });

  it('updateDraft faz PUT com o comando informado', () => {
    const command = { title: 'Prova', institution: null, year: null, edition: null, subjectArea: null, questions: [] };

    service.updateDraft('job-1', command).subscribe();

    const req = httpMock.expectOne(`${API}/importacao/provas/job-1/rascunho`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(command);
    req.flush({ importJobId: 'job-1', ...command });
  });

  it('publish faz POST no endpoint de publicacao', () => {
    service.publish('job-1').subscribe();
    const req = httpMock.expectOne(`${API}/importacao/provas/job-1/publicar`);
    expect(req.request.method).toBe('POST');
    req.flush({ examId: 'exam-1' });
  });

  it('getDraftImageBlob busca a imagem como blob', () => {
    service.getDraftImageBlob('job-1', 'img-1').subscribe();
    const req = httpMock.expectOne(`${API}/importacao/provas/job-1/rascunho/imagens/img-1`);
    expect(req.request.method).toBe('GET');
    expect(req.request.responseType).toBe('blob');
    req.flush(new Blob());
  });
});
