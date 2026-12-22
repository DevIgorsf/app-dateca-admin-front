import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map } from 'rxjs';
import { environment } from 'src/environments/environment';
import { ProvaDenunciada } from '../domain/denuncia';

const API = environment.ApiUrl + '/prova/admin';

@Injectable({ providedIn: 'root' })
export class DenunciasCliente {
  private readonly http = inject(HttpClient);

  listar() {
    return this.http.get<{ provas: ProvaDenunciada[] }>(`${API}/denuncias`).pipe(map(r => r.provas));
  }

  retirar(prova: string, motivo: string) {
    return this.http.post<void>(`${API}/${prova}/retirar`, { motivo: motivo.trim() });
  }

  restaurar(prova: string) {
    return this.http.post<void>(`${API}/${prova}/restaurar`, {});
  }

  arquivar(prova: string) {
    return this.http.post<void>(`${API}/${prova}/denuncias/arquivar`, {});
  }
}
