import type { Impressao } from '../../shared/exportacao/prova-pdf';
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { NotificationService } from 'src/app/service/notification.service';
import { BehaviorSubject, Observable } from 'rxjs';
import { ProvaAdminDetalhe, ProvaAdminResumo, ProvaRankingItem, ProvaRelatorio } from 'src/app/interfaces/prova';
import { environment } from 'src/environments/environment';
import { isServicoIndisponivel } from 'src/app/service/http-error.util';

const API = environment.ApiUrl;

@Injectable({
  providedIn: 'root'
})
export class ProvaService {

  private provasSubject = new BehaviorSubject<ProvaAdminResumo[]>([]);
  provas$ = this.provasSubject.asObservable();

  constructor(
    private http: HttpClient,
    private toastr: NotificationService
  ) { }

  getAll(): void {
    this.http.get<ProvaAdminResumo[]>(`${API}/prova/admin`).subscribe(
      provas => {
        this.provasSubject.next(provas);
      },
      error => {
        if (!isServicoIndisponivel(error)) {
          this.toastr.error('Não foi possível carregar as provas.');
        }
      }
    );
  }

  getImpressao(id: string): Observable<Impressao> {
    return this.http.get<Impressao>(`${API}/prova/admin/${id}/impressao`);
  }

  getDetalhe(id: string): Observable<ProvaAdminDetalhe> {
    return this.http.get<ProvaAdminDetalhe>(`${API}/prova/admin/${id}`);
  }

  /** Ranking da prova ordenado pelo total de questões respondidas corretamente. */
  getRanking(id: string): Observable<ProvaRankingItem[]> {
    return this.http.get<ProvaRankingItem[]>(`${API}/prova/admin/${id}/ranking`);
  }

  /** Estatísticas de desempenho da prova: distribuição de notas e análise por questão. */
  getRelatorio(id: string): Observable<ProvaRelatorio> {
    return this.http.get<ProvaRelatorio>(`${API}/prova/admin/${id}/relatorio`);
  }
}
