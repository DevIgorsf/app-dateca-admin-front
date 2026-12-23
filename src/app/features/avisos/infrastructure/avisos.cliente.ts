import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { environment } from 'src/environments/environment';
import { AvisoDoPainel, PreferenciaDeAviso } from '../domain/aviso';

const API = `${environment.ApiUrl}/notificacoes`;

@Injectable({ providedIn: 'root' })
export class AvisosCliente {
  private readonly http = inject(HttpClient);

  listar(limite: number) {
    return this.http.get<AvisoDoPainel[]>(API, { params: { limite } });
  }

  contarNaoLidas() {
    return this.http.get<{ naoLidas: number }>(`${API}/nao-lidas/contagem`).pipe(map(r => r.naoLidas));
  }

  marcarLida(id: number) {
    return this.http.post<void>(`${API}/${id}/lida`, null);
  }

  marcarTodasLidas() {
    return this.http.post<void>(`${API}/lidas`, null);
  }

  preferencias() {
    return this.http.get<PreferenciaDeAviso[]>(`${API}/preferencias`);
  }

  alterar(categoria: string, ligada: boolean) {
    return this.http.put<PreferenciaDeAviso[]>(`${API}/preferencias/${encodeURIComponent(categoria)}`, { ligada });
  }
}
