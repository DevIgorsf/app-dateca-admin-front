import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environments/environment';
import type { Montagem } from 'src/app/service/question/question.service';

export interface Turma {
  id: string; nome: string; disciplina: string; periodo: string; ativa: boolean;
  convite: string | null; validade: string | null;
  /** Instituição dona da turma. Nulos na turma do próprio professor. */
  instituicao?: number | null; nomeDaInstituicao?: string | null;
}
/** Instituição em que o professor pode criar turmas agora. */
export interface Opcoes { instituicao: { id: number; nome: string } | null }
export interface NovaTurma { nome: string; disciplina: string; periodo: string; daInstituicao: boolean }
export interface Aluno { id: string; nome: string }
export interface Aplicacao {
  id: string; titulo: string; status: string; abertura: string | null; encerramento: string | null;
  minutos: number | null; gabaritoAoFinal: boolean; versao: number;
  elegiveis: number; entregas: number; ausentes: number; adesao: number | null;
  participantes: (Aluno & { situacao: string; inclusao: string; responsavel: number })[];
}
/** Meta semanal coletiva: questões respondidas pela turma de segunda a domingo, sem revisões. */
export interface MetaDaTurma {
  questoes: number;
  /** false enquanto vale o padrão de 30 por aluno. */
  definida: boolean;
  feitas: number;
  alunos: number;
  semanaInicio: string;
  semanaFim: string;
}
/** Tópico de uma prova aplicada, para a revisão atribuída. */
export interface TopicoDaProva {
  topico: string; questoes: number; respostas: number;
  /** Respostas erradas ou em branco nas entregas. */
  erros: number; taxaErro: number | null;
  /** Quem errou ao menos uma questão do tópico e continua na turma. */
  alunos: number;
  /** Outras questões do tópico no banco. */
  disponiveis: number;
}
export interface AnaliseDaProva { prova: string; titulo: string; entregas: number; topicos: TopicoDaProva[] }
export interface RevisaoEnviada { id: string; titulo: string; questoes: number; alunos: number }
export interface Detalhe {
  turma: Turma; alunos: Aluno[]; aplicacoes: Aplicacao[];
  historico: { nome: string; entrada: boolean; data: string }[];
}

@Injectable({ providedIn: 'root' })
export class TurmasService {
  private http = inject(HttpClient);
  private api = environment.ApiUrl + '/turmas';
  listar() { return this.http.get<Turma[]>(this.api); }
  detalhe(id: string) { return this.http.get<Detalhe>(this.api + '/' + id); }
  opcoes() { return this.http.get<Opcoes>(this.api + '/opcoes'); }
  criar(dados: NovaTurma) { return this.http.post<Turma>(this.api, dados); }
  alterar(id: string, caminho: string, metodo: 'POST' | 'DELETE' | 'PUT', body?: object) {
    return this.http.request<void>(metodo, this.api + '/' + id + caminho, { body });
  }
  meta(id: string) { return this.http.get<MetaDaTurma>(this.api + '/' + id + '/meta'); }
  definirMeta(id: string, questoes: number) {
    return this.http.put<MetaDaTurma>(this.api + '/' + id + '/meta', { questoes });
  }
  topicos(id: string, prova: string) {
    return this.http.get<AnaliseDaProva>(this.api + '/' + id + '/aplicacoes/' + prova + '/topicos');
  }
  revisao(id: string, prova: string, topico: string, questoes: 5 | 10) {
    return this.http.post<RevisaoEnviada>(this.api + '/' + id + '/aplicacoes/' + prova + '/revisao', { topico, questoes });
  }
  /** Relatório da turma em CSV, com o nome do arquivo sugerido pela API. */
  planilha(id: string) {
    return this.http.get(this.api + '/' + id + '/planilha', { observe: 'response', responseType: 'blob' });
  }
  aplicar(id: string, prova: Montagem, destinatarios: string[]) {
    return this.http.post<{id: string; titulo: string; totalQuestoes: number}>(
      this.api + '/' + id + '/aplicacoes', { prova, destinatarios });
  }
}
