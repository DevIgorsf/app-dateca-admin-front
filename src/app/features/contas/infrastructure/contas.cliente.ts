import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from 'src/environments/environment';
import { AcaoConta, Conta, Ficha, FiltrosContas } from '../domain/conta';

const API = environment.ApiUrl + '/contas';

@Injectable({ providedIn: 'root' })
export class ContasCliente {
  private readonly http = inject(HttpClient);

  buscar(filtros: FiltrosContas, pagina: number) {
    return this.http.get<Conta[]>(API, { params: { ...filtros, pagina } });
  }

  ficha(id: number) {
    return this.http.get<Ficha>(API + '/' + id);
  }

  aplicar(conta: Conta, acao: AcaoConta, motivo: string) {
    return this.http.post<Ficha>(API + '/' + conta.id, { acao, motivo, confirmar: true, revisao: conta.revisao });
  }
}
