import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from 'src/environments/environment';
import { DadosSegmento, EventoSegmento, Segmento } from '../domain/segmento';

const API = environment.ApiUrl + '/segmentos';

@Injectable({ providedIn: 'root' })
export class SegmentosCliente {
  private readonly http = inject(HttpClient);

  listar() {
    return this.http.get<Segmento[]>(API);
  }

  historico(id: number) {
    return this.http.get<EventoSegmento[]>(`${API}/${id}/historico`);
  }

  criar({ nome, descricao, ordem }: DadosSegmento) {
    return this.http.post<Segmento>(API, { nome, descricao, ordem });
  }

  editar(segmento: Segmento, { nome, descricao, ordem, situacao }: DadosSegmento) {
    return this.http.put<Segmento>(`${API}/${segmento.id}`, { nome, descricao, ordem, situacao, revisao: segmento.revisao });
  }

  mudarProva(provaId: string, segmentoId: number) {
    return this.http.put<void>(`${environment.ApiUrl}/prova/admin/${provaId}/segmento`, { segmentoId });
  }

  excluir(id: number) {
    return this.http.delete<void>(`${API}/${id}`);
  }
}
