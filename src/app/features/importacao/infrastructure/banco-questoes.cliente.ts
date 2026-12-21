import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map } from 'rxjs';
import type { Candidato } from 'src/app/interfaces/banco-questoes';
import { QuestionService } from 'src/app/service/question/question.service';
import { environment } from 'src/environments/environment';
import type { ExamDraftReviewView } from '../domain/importacao';

const API = environment.ApiUrl + '/questao/editorial';

@Injectable({ providedIn: 'root' })
export class BancoQuestoesCliente {
  private readonly http = inject(HttpClient);
  private readonly questoes = inject(QuestionService);

  buscar(busca: string) {
    return this.questoes.getBanco({ page: 0, size: 20, sort: 'padrao,desc', busca, materia: '', origem: '', dificuldade: '', acervo: '' })
      .pipe(map(pagina => pagina.content.map((q): Candidato => ({ ...q, titulo: q.tituloProva }))));
  }

  semelhantes(texto: string, ignorar: string | null) {
    return this.http.post<Candidato[]>(API + '/semelhantes', { texto, ignorar });
  }

  copiar(questao: string, jobId: string, provaId: string | null) {
    return this.http.post<ExamDraftReviewView>(API + '/' + questao + '/reutilizar/' + jobId, {},
      { params: provaId ? { provaId } : {} });
  }
}
