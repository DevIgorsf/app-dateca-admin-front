import { Pagina, Pedido } from 'src/app/shared/tabela-paginada';
import { HttpClient } from '@angular/common/http';
import { Injectable, signal } from '@angular/core';
import { environment } from 'src/environments/environment';
import { Professor } from 'src/app/interfaces/professor';
import { firstValueFrom, Observable, tap } from 'rxjs';

export interface LinhaRanking { student: { name: string; points: number } }

const API = environment.ApiUrl;

@Injectable({
  providedIn: 'root'
})
export class ProfessorService {
  constructor(
    private http: HttpClient,
    ) { }

  create(valor: Professor) {
    return firstValueFrom(this.http.post<Professor>(`${API}/professor`, valor));
  }

  update(id: string, valor: Professor) {
    return firstValueFrom(this.http.put<Professor>(`${API}/professor/${id}`, valor));
  }

  opcoes() {
    return this.http.get<Professor[]>(`${API}/professor/opcoes`);
  }

  getProfessor(id: number): Observable<Professor> {
    return this.http.get<Professor>(`${API}/professor/${id}`);
  }

  readonly perfil = signal<Professor | null>(null);

  getPerfil(): Observable<Professor> {
    return this.http.get<Professor>(`${API}/professor/perfil`).pipe(
      tap(perfil => this.perfil.set(perfil))
    );
  }

  updatePerfil(dados: Professor): Observable<Professor> {
    return this.http.put<Professor>(`${API}/professor/perfil`, dados).pipe(
      tap(perfil => this.perfil.set(perfil))
    );
  }

  listar(params: Pedido): Observable<Pagina<Professor>> {
    return this.http.get<Pagina<Professor>>(`${API}/professor`, { params });
  }


  deleteProfessor(id: number) {
    return this.http.delete(`${API}/professor/${id}`, { responseType: 'text' });
  }

  getProfessorData(): Observable<number> {
    return this.http.get<number>(`${API}/professor/dados`);
  }

  getRanking(): Observable<LinhaRanking[]> {
    return this.http.get<LinhaRanking[]>(`${API}/professor/ranking`);
  }

  updatePassword(senhaAtual: string, novaSenha: string): Observable<void> {
    return this.http.post<void>(`${API}/professor/updatePassword`, { senhaAtual, novaSenha });
  }
}
