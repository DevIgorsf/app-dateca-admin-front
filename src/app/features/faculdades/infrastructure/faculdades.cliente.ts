import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from 'src/environments/environment';
import { DadosDaFaculdade, FaculdadeDoCatalogo } from '../domain/faculdade';

const API = environment.ApiUrl + '/faculdades/catalogo';

@Injectable({ providedIn: 'root' })
export class FaculdadesCliente {
  private readonly http = inject(HttpClient);

  listar() {
    return this.http.get<FaculdadeDoCatalogo[]>(API);
  }

  criar(dados: DadosDaFaculdade) {
    return this.http.post<FaculdadeDoCatalogo>(API, dados);
  }

  editar(id: number, dados: DadosDaFaculdade) {
    return this.http.put<FaculdadeDoCatalogo>(`${API}/${id}`, dados);
  }

  aprovar(id: number, dados: DadosDaFaculdade) {
    return this.http.post<FaculdadeDoCatalogo>(`${API}/${id}/aprovar`, dados);
  }

  juntar(id: number, destino: number) {
    return this.http.post<FaculdadeDoCatalogo>(`${API}/${id}/juntar`, { destino });
  }

  excluir(id: number) {
    return this.http.delete<void>(`${API}/${id}`);
  }
}
