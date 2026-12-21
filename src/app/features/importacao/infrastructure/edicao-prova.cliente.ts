import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from 'src/environments/environment';
import type { Rascunho } from '../domain/conferencia';
import type { ExamDraftReviewView } from '../domain/importacao';
import { formularioDaFigura, OrigemRascunho } from './origem-rascunho';

export interface EdicaoProva {
  draft: ExamDraftReviewView;
  pdf: boolean;
  versao: number;
  publicada: Rascunho;
}

const url = (provaId: string) => environment.ApiUrl + '/prova/admin/' + provaId + '/edicao';

/** Nova versão de uma prova publicada. A API restringe esta edição ao ADMIN. */
@Injectable({ providedIn: 'root' })
export class EdicaoProvaCliente {
  private readonly http = inject(HttpClient);

  abrir(provaId: string) {
    return this.http.get<EdicaoProva>(url(provaId));
  }

  origem(provaId: string): OrigemRascunho {
    const base = url(provaId);
    return {
      original: () => this.http.get(base + '/original', { responseType: 'blob' }),
      salvar: rascunho => this.http.put<ExamDraftReviewView>(base, rascunho),
      publicar: rascunho => this.http.put<{ provaId: string }>(base, rascunho, { params: { aplicar: true } }),
      imagem: id => this.http.get(base + '/imagens/' + id, { responseType: 'blob' }),
      anexar: (questao, png, letra) => this.http.post<ExamDraftReviewView>(
        base + '/questoes/' + questao + '/imagens', formularioDaFigura(png, letra)),
    };
  }
}
