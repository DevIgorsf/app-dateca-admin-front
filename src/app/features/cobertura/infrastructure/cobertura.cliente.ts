import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from 'src/environments/environment';
import { Cobertura, Conferencia, Meta, SegmentoDoBanco } from '../domain/cobertura';

const API = environment.ApiUrl;

@Injectable({ providedIn: 'root' })
export class CoberturaCliente {
  private readonly http = inject(HttpClient);

  segmentos() {
    return this.http.get<SegmentoDoBanco[]>(`${API}/segmentos`);
  }

  cobertura(segmento: number) {
    return this.http.get<Cobertura>(`${API}/cobertura`, { params: { segmento } });
  }

  metas() {
    return this.http.get<Meta[]>(`${API}/cobertura/metas`);
  }

  salvarMetas(metas: Meta[]) {
    return this.http.put<Meta[]>(`${API}/cobertura/metas`, metas);
  }

  conferencia(prova: string) {
    return this.http.get<Conferencia>(`${API}/prova/admin/${prova}/gabarito-conferido`);
  }

  conferir(prova: string, conferido: boolean) {
    return this.http.put<Conferencia>(`${API}/prova/admin/${prova}/gabarito-conferido`, { conferido });
  }
}
