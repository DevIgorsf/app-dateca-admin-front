import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from 'src/environments/environment';
import { Diagnostico, EdicaoPlano, EventoAcesso, GrupoDaConta, Plano, Publico, SegmentoDoBanco, Simulacao } from '../domain/plano';

const API = environment.ApiUrl + '/acessos';

@Injectable({ providedIn: 'root' })
export class PlanosCliente {
  private readonly http = inject(HttpClient);

  listar() {
    return this.http.get<Plano[]>(`${API}/planos`);
  }

  segmentos() {
    return this.http.get<SegmentoDoBanco[]>(`${environment.ApiUrl}/segmentos`);
  }

  historico(id: number) {
    return this.http.get<EventoAcesso[]>(`${API}/planos/${id}/historico`);
  }

  criar(publico: Publico, nome: string, descricao: string) {
    return this.http.post<Plano>(`${API}/planos`, { publico, nome, descricao });
  }

  editar(plano: Plano, e: EdicaoPlano) {
    return this.http.put<Plano>(`${API}/planos/${plano.id}`, {
      nome: e.nome, descricao: e.descricao, ativo: e.ativo, piloto: e.piloto, grupo: e.grupo, revisao: plano.revisao, segmentos: e.segmentos,
      beneficios: e.beneficios.map(b => ({ recurso: b.recurso, modo: b.modo, limite: b.modo === 'LIMITADO' ? b.limite : null })),
    });
  }

  excluir(id: number) {
    return this.http.delete<void>(`${API}/planos/${id}`);
  }

  simulacao() {
    return this.http.get<Simulacao>(`${API}/simulacao`);
  }

  conta(id: number) {
    return this.http.get<Diagnostico>(`${API}/contas/${id}`);
  }

  /** Nulo quando a conta não é titular nem membro de um grupo (204). */
  grupo(id: number) {
    return this.http.get<GrupoDaConta | null>(`${API}/contas/${id}/grupo`);
  }

  liberar(conta: number, plano: number, ate: string, motivo: string) {
    return this.http.post<Diagnostico>(`${API}/contas/${conta}/liberacoes`, { plano, ate, motivo });
  }

  revogar(conta: number, liberacao: number, motivo: string) {
    return this.http.post<Diagnostico>(`${API}/contas/${conta}/liberacoes/${liberacao}/revogar`, { motivo });
  }

  meu() {
    return this.http.get<Diagnostico>(`${API}/me`);
  }
}
