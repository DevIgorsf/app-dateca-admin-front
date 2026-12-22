import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from 'src/environments/environment';
import { DetalheDaTurma, PlacarDasTurmas, TurmaDaInstituicao } from '../domain/turmas';

const API = environment.ApiUrl + '/turmas';

@Injectable({ providedIn: 'root' })
export class TurmasDaInstituicaoCliente {
  private readonly http = inject(HttpClient);

  listar() {
    return this.http.get<TurmaDaInstituicao[]>(API + '/instituicao');
  }

  placar() {
    return this.http.get<PlacarDasTurmas>(API + '/instituicao/placar');
  }

  detalhe(id: string) {
    return this.http.get<DetalheDaTurma>(`${API}/${id}`);
  }
}
