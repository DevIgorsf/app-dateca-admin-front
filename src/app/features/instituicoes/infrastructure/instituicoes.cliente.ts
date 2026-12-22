import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from 'src/environments/environment';
import { Ficha, Instituicao, PedidoContrato, SegmentoDoBanco, SituacaoInstituicao } from '../domain/instituicao';

const API = environment.ApiUrl + '/instituicoes';

@Injectable({ providedIn: 'root' })
export class InstituicoesCliente {
  private readonly http = inject(HttpClient);

  listar() {
    return this.http.get<Instituicao[]>(API);
  }

  segmentos() {
    return this.http.get<SegmentoDoBanco[]>(`${environment.ApiUrl}/segmentos`);
  }

  ficha(id: number) {
    return this.http.get<Ficha>(`${API}/${id}`);
  }

  criar(nome: string, documento: string) {
    return this.http.post<Ficha>(API, { nome, documento });
  }

  editar(id: number, nome: string, documento: string, situacao: SituacaoInstituicao) {
    return this.http.put<Ficha>(`${API}/${id}`, { nome, documento, situacao });
  }

  contratar(id: number, p: PedidoContrato) {
    return this.http.post<Ficha>(`${API}/${id}/contratos`, p);
  }

  editarContrato(id: number, contrato: number, p: PedidoContrato) {
    return this.http.put<Ficha>(`${API}/${id}/contratos/${contrato}`, p);
  }

  encerrar(id: number, contrato: number, motivo: string) {
    return this.http.post<Ficha>(`${API}/${id}/contratos/${contrato}/encerrar`, { motivo });
  }
}
