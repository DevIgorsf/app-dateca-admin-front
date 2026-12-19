import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Evolucao, ProvaFiltro } from 'src/app/interfaces/desempenho';
import { environment } from 'src/environments/environment';

const API = `${environment.ApiUrl}/desempenho/turma`;

@Injectable({ providedIn: 'root' })
export class DesempenhoService {
  private readonly http = inject(HttpClient);

  /** Mesma consulta da evolução do aluno, filtrada pelas provas que o usuário pode ver. */
  topicos(semanas: number, provaId: string | null, atual = false): Observable<Evolucao> {
    let params = new HttpParams().set('semanas', semanas);
    if (atual) params = params.set('atual', true);
    if (provaId) params = params.set('provaId', provaId);
    return this.http.get<Evolucao>(`${API}/topicos`, { params });
  }

  provas(): Observable<ProvaFiltro[]> {
    return this.http.get<ProvaFiltro[]>(`${API}/provas`);
  }
}
