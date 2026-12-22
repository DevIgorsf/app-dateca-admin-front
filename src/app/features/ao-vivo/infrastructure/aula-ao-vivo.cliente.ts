import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { environment } from 'src/environments/environment';
import { Painel } from '../domain/aula-ao-vivo';

const API = environment.ApiUrl + '/turmas';

@Injectable({ providedIn: 'root' })
export class AulaAoVivoCliente {
  private readonly http = inject(HttpClient);

  /** Nulo quando a turma não tem aula aberta (204). */
  atual(turma: string) {
    return this.http.get<Painel | null>(`${API}/${turma}/ao-vivo`, { observe: 'response' }).pipe(map(r => r.body ?? null));
  }

  iniciar(turma: string, prova: string) {
    return this.http.post<Painel>(`${API}/${turma}/ao-vivo`, { prova });
  }

  revelar(turma: string, numero: number) {
    return this.http.post<Painel>(`${API}/${turma}/ao-vivo/revelar`, { numero });
  }

  proxima(turma: string, numero: number) {
    return this.http.post<Painel>(`${API}/${turma}/ao-vivo/proxima`, { numero });
  }

  encerrar(turma: string) {
    return this.http.post<Painel>(`${API}/${turma}/ao-vivo/encerrar`, null);
  }
}
