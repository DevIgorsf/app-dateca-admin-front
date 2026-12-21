import type { Observable } from 'rxjs';
import type { ExamDraftReviewView, ResultadoPublicacao, UpdateExamDraftCommand } from '../domain/importacao';

/** Endereços de um rascunho aberto: importação em andamento ou nova versão de uma prova publicada. */
export interface OrigemRascunho {
  original(): Observable<Blob>;
  salvar(rascunho: UpdateExamDraftCommand): Observable<ExamDraftReviewView>;
  publicar(rascunho: UpdateExamDraftCommand, paraAlunos: boolean): Observable<ResultadoPublicacao>;
  imagem(id: string): Observable<Blob>;
  anexar(questao: string, png: Blob, letra?: string): Observable<ExamDraftReviewView>;
}

export function formularioDaFigura(png: Blob, letra?: string) {
  const dados = new FormData();
  dados.append('file', png, 'recorte.png');
  if (letra) dados.append('alternativeLabel', letra);
  return dados;
}
