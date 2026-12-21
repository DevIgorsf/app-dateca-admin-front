import { Pagina, Pedido } from 'src/app/shared/tabela-paginada';
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { NotificationService } from 'src/app/service/notification.service';
import { firstValueFrom, Observable } from 'rxjs';
import { QuestionMultipleChoiceDTO } from 'src/app/interfaces/QuestionMultipleChoiceDTO';
import { QuestionMultipleChoiceWithImage } from 'src/app/interfaces/QuestionMultipleChoiceWithImage';
import { QuestionResultDTO } from 'src/app/interfaces/QuestionResultaDTO';
import { QuestionMultipleChoice } from 'src/app/interfaces/questionMultipleChoice';
import { environment } from 'src/environments/environment';
import { isServicoIndisponivel, SERVICO_INDISPONIVEL_MENSAGEM } from 'src/app/service/http-error.util';

import { Dificuldade, QuestaoBanco } from 'src/app/interfaces/banco-questoes';

export interface Montagem {
  titulo: string;
  disciplina: string;
  dificuldade: Dificuldade;
  dataAbertura: string | null;
  dataEncerramento: string | null;
  duracaoMinutos: number | null;
  gabaritoAoFinal: boolean;
  embaralharAlternativas: boolean;
  questoes: Pick<QuestaoBanco, 'id' | 'origem'>[];
}

export interface BancoPagina extends Pagina<QuestaoBanco> {
  materias: string[];
  totalQuestoes: number;
}

const API = environment.ApiUrl;

@Injectable({
  providedIn: 'root'
})
export class QuestionService {
  constructor(private http: HttpClient, private toastr: NotificationService) {}

  getQuestion(id: number): Observable<QuestionMultipleChoiceWithImage> {
    return this.http.get<QuestionMultipleChoiceWithImage>(`${API}/questao/${id}`);
  }

  listar(params: Pedido) {
    return this.http.get<Pagina<QuestionMultipleChoiceDTO>>(`${API}/questao`, { params });
  }

  async create(question: QuestionMultipleChoice) {
    return this.salvar(this.http.post(`${API}/questao`, question));
  }

  update(id: number, question: QuestionMultipleChoice) {
    return this.salvar(this.http.put(`${API}/questao/${id}`, question));
  }

  private formulario(files: FileList, question: QuestionMultipleChoice) {
    const dados = new FormData();
    Array.from(files).forEach(file => dados.append('imageFile', file));
    for (const [key, value] of Object.entries(question)) {
      if (value != null && value !== '' && key !== 'images') dados.append(key, String(value));
    }
    return dados;
  }

  saveImages(files: FileList, question: QuestionMultipleChoice) {
    return this.salvar(this.http.post(`${API}/questao/imagens`, this.formulario(files, question)));
  }

  updateImages(files: FileList, id: number, question: QuestionMultipleChoice) {
    return this.salvar(this.http.put(`${API}/questao/imagens/${id}`, this.formulario(files, question)));
  }

  private async salvar(requisicao: Observable<unknown>) {
    try {
      await firstValueFrom(requisicao);
      this.toastr.success('Questão salva com sucesso!');
    } catch (erro) {
      this.toastr.error(isServicoIndisponivel(erro) ? SERVICO_INDISPONIVEL_MENSAGEM : 'Erro ao salvar questão.');
      throw erro;
    }
  }

  getQuestionData() {
    return this.http.get<number>(`${API}/questao/dados`);
  }

  publicarProva(pedido: Montagem) {
    return this.http.post<{ id: string; titulo: string; totalQuestoes: number }>(`${API}/prova/montar`, pedido);
  }

  getBanco(params: Pedido & { busca: string; origem: string; materia: string; dificuldade: string; acervo: string }) {
    return this.http.get<BancoPagina>(`${API}/questao/banco`, { params });
  }

  /** Exclui uma questão avulsa; quem chama decide o que fazer em caso de erro. */
  excluir(questionId: number): Observable<void> {
    return this.http.delete<void>(`${API}/questao/${questionId}`);
  }

  getQuestionPorcentagem(): Observable<QuestionResultDTO> {
    return this.http.get<QuestionResultDTO>(`${API}/questao/resultados`);
  }
}
