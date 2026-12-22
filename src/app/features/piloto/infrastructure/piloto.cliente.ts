import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from 'src/environments/environment';
import { Painel } from '../domain/piloto';

const API = environment.ApiUrl + '/piloto';

@Injectable({ providedIn: 'root' })
export class PilotoCliente {
  private readonly http = inject(HttpClient);

  painel() {
    return this.http.get<Painel>(`${API}/painel`);
  }

  faixas(rotulos: string[]) {
    return this.http.put<unknown>(`${API}/faixas`, { rotulos });
  }
}
