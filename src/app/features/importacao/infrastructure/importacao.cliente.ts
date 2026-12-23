import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';
import {
  ExamDraftReviewView,
  PublishResult,
  ResumoRascunho,
  UpdateExamDraftCommand,
} from '../domain/importacao';
import type { EnvioDeMedicao, ResumoDeMedicao } from '../domain/medicao';
import { formularioDaFigura, OrigemRascunho } from './origem-rascunho';

const API = environment.ApiUrl;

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

  getDraft(jobId: string): Observable<ExamDraftReviewView> {
    return this.http.get<ExamDraftReviewView>(`${API}/importacao/provas/${jobId}/rascunho`);
  }

  updateDraft(jobId: string, command: UpdateExamDraftCommand): Observable<ExamDraftReviewView> {
    return this.http.put<ExamDraftReviewView>(`${API}/importacao/provas/${jobId}/rascunho`, command);
  }

  publish(jobId: string, paraAlunos = false): Observable<PublishResult> {
    return this.http.post<PublishResult>(`${API}/importacao/provas/${jobId}/publicar`, { paraAlunos });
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

  medir(jobId: string, envio: EnvioDeMedicao): Observable<void> {
    return this.http.put<void>(`${API}/importacao/provas/${jobId}/medicao`, envio);
  }

  resumoDaMedicao(): Observable<ResumoDeMedicao[]> {
    return this.http.get<ResumoDeMedicao[]>(`${API}/importacao/medicao`);
  }
}
