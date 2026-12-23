import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from 'src/environments/environment';
import type {
  DadosDaMontagem, LinhaDoModelo, ModeloDeProva, RascunhoDeMontagem, ResumoRascunho, Sorteio,
} from '../domain/montagem';

const API = environment.ApiUrl + '/prova/montagens';

/** Rascunhos e modelos do montador. A API devolve só os da conta autenticada. */
@Injectable({ providedIn: 'root' })
export class MontagensCliente {
  private readonly http = inject(HttpClient);

  rascunhos() {
    return this.http.get<ResumoRascunho[]>(`${API}/rascunhos`);
  }

  rascunho(id: string) {
    return this.http.get<RascunhoDeMontagem>(`${API}/rascunhos/${id}`);
  }

  criarRascunho(dados: DadosDaMontagem) {
    return this.http.post<RascunhoDeMontagem>(`${API}/rascunhos`, dados);
  }

  salvarRascunho(id: string, dados: DadosDaMontagem) {
    return this.http.put<RascunhoDeMontagem>(`${API}/rascunhos/${id}`, dados);
  }

  excluirRascunho(id: string) {
    return this.http.delete<void>(`${API}/rascunhos/${id}`);
  }

  modelos() {
    return this.http.get<ModeloDeProva[]>(`${API}/modelos`);
  }

  criarModelo(nome: string, linhas: LinhaDoModelo[]) {
    return this.http.post<ModeloDeProva>(`${API}/modelos`, { nome, linhas });
  }

  salvarModelo(id: string, nome: string, linhas: LinhaDoModelo[]) {
    return this.http.put<ModeloDeProva>(`${API}/modelos/${id}`, { nome, linhas });
  }

  excluirModelo(id: string) {
    return this.http.delete<void>(`${API}/modelos/${id}`);
  }

  sortear(id: string) {
    return this.http.post<Sorteio>(`${API}/modelos/${id}/sorteio`, null);
  }

  assuntos(materia: string) {
    return this.http.get<string[]>(`${API}/assuntos`, { params: { materia } });
  }
}
