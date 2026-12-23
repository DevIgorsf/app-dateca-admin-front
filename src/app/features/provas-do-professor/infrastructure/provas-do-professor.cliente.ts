import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from 'src/environments/environment';
import { Composicao, ProvaDoProfessor } from '../domain/provas';

const API = environment.ApiUrl + '/prova/professor';

@Injectable({ providedIn: 'root' })
export class ProvasDoProfessorCliente {
  private readonly http = inject(HttpClient);

  listar() {
    return this.http.get<ProvaDoProfessor[]>(API);
  }

  composicao(id: string) {
    return this.http.get<Composicao>(`${API}/${id}/composicao`);
  }
}
