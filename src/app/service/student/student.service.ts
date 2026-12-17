import { Pagina, Pedido } from 'src/app/shared/tabela-paginada';
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Student } from 'src/app/interfaces/student';
import { environment } from 'src/environments/environment';

const API = environment.ApiUrl;

@Injectable({
  providedIn: 'root'
})
export class StudentService {

  constructor(private http: HttpClient) {}

  listar(params: Pedido): Observable<Pagina<Student>> {
    return this.http.get<Pagina<Student>>(`${API}/aluno`, { params });
  }

  getStudentData(): Observable<number>  {
    return this.http.get<number>(`${API}/aluno/dados`);
  }
}
