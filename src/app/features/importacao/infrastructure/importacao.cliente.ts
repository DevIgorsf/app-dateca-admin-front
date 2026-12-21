import { HttpClient, HttpEvent } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, interval } from 'rxjs';
import { switchMap, takeWhile } from 'rxjs/operators';
import { environment } from 'src/environments/environment';
import {
  ExamDraftReviewView,
  ImportJobStatusView,
  PublishResult,
  ResumoRascunho,
  TERMINAL_STATUSES,
  UpdateExamDraftCommand,
  UploadImportResult,
} from '../domain/importacao';
import { formularioDaFigura, OrigemRascunho } from './origem-rascunho';

const API = environment.ApiUrl;
const POLL_INTERVAL_MS = 2000;

@Injectable({ providedIn: 'root' })
export class ImportacaoCliente {

  constructor(private http: HttpClient) {}

  listar(): Observable<ResumoRascunho[]> {
    return this.http.get<ResumoRascunho[]>(`${API}/importacao/provas`);
  }

  criar(titulo: string, pdf?: File): Observable<ExamDraftReviewView> {
    const dados = new FormData();
    dados.append('title', titulo);
    if (pdf) dados.append('file', pdf);
    return this.http.post<ExamDraftReviewView>(`${API}/importacao/provas/rascunhos`, dados);
  }

  origem(jobId: string): OrigemRascunho {
    const url = `${API}/importacao/provas/${jobId}`;
    return {
      original: () => this.http.get(url + '/original', { responseType: 'blob' }),
      salvar: rascunho => this.updateDraft(jobId, rascunho),
      publicar: (_, paraAlunos) => this.publish(jobId, paraAlunos),
      imagem: id => this.getDraftImageBlob(jobId, id),
      anexar: (questao, png, letra) => this.http.post<ExamDraftReviewView>(
        url + '/rascunho/questoes/' + questao + '/imagens', formularioDaFigura(png, letra)),
    };
  }

  upload(file: File): Observable<HttpEvent<UploadImportResult>> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<UploadImportResult>(`${API}/importacao/provas`, formData, {
      reportProgress: true,
      observe: 'events',
    });
  }

  getStatus(jobId: string): Observable<ImportJobStatusView> {
    return this.http.get<ImportJobStatusView>(`${API}/importacao/provas/${jobId}`);
  }

  /**
   * Faz polling do status até um estado terminal (AGUARDANDO_REVISAO, PUBLICADO, ERRO ou
   * CANCELADO). Os componentes só dependem deste Observable — trocar para push via WebSocket
   * no futuro é reimplementar só este método, sem tocar em quem o consome.
   */
  pollStatus(jobId: string): Observable<ImportJobStatusView> {
    return interval(POLL_INTERVAL_MS).pipe(
      switchMap(() => this.getStatus(jobId)),
      takeWhile((status) => !TERMINAL_STATUSES.includes(status.status), true),
    );
  }

  getDraft(jobId: string): Observable<ExamDraftReviewView> {
    return this.http.get<ExamDraftReviewView>(`${API}/importacao/provas/${jobId}/rascunho`);
  }

  updateDraft(jobId: string, command: UpdateExamDraftCommand): Observable<ExamDraftReviewView> {
    return this.http.put<ExamDraftReviewView>(`${API}/importacao/provas/${jobId}/rascunho`, command);
  }

  publish(jobId: string, paraAlunos = false): Observable<PublishResult> {
    return this.http.post<PublishResult>(`${API}/importacao/provas/${jobId}/publicar`, { paraAlunos });
  }

  cancel(jobId: string): Observable<void> {
    return this.http.delete<void>(`${API}/importacao/provas/${jobId}`);
  }

  /**
   * As imagens do rascunho ficam atrás de autenticação, então não podem ser usadas direto num
   * `<img src>` (o navegador não envia o header Authorization nesse tipo de requisição). O
   * componente busca o blob via HttpClient (que passa pelo interceptor de auth) e cria um
   * object URL local para exibir.
   */
  getDraftImageBlob(jobId: string, imageId: string): Observable<Blob> {
    return this.http.get(`${API}/importacao/provas/${jobId}/rascunho/imagens/${imageId}`, { responseType: 'blob' });
  }
}
