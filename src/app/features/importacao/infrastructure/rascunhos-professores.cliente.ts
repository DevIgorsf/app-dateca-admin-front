import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from 'src/environments/environment';
import { Decisao, RascunhoPendente, RascunhoProprio } from '../domain/rascunhos-professores';

const API = environment.ApiUrl + '/importacao';

@Injectable({ providedIn: 'root' })
export class RascunhosProfessoresCliente {
  private readonly http = inject(HttpClient);

  pendentes() {
    return this.http.get<RascunhoPendente[]>(API + '/professores');
  }

  decidir(id: string, decisao: Decisao) {
    return this.http.put<void>(API + '/professores/' + id, decisao);
  }

  meus() {
    return this.http.get<RascunhoProprio[]>(API + '/meus-rascunhos');
  }
}
