import { Pagina, Pedido } from 'src/app/shared/tabela-paginada';
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, firstValueFrom, Observable } from 'rxjs';
import { Course } from 'src/app/interfaces/course';
import { environment } from 'src/environments/environment';

const API = environment.ApiUrl;


@Injectable({
  providedIn: 'root'
})
export class CourseService {
  private coursesSubject = new BehaviorSubject<Course[]>([]);
  courses$ = this.coursesSubject.asObservable();

  constructor(
    private http: HttpClient,
    ) { }

  create(valor: Course) {
    return firstValueFrom(this.http.post<Course>(`${API}/materia`, valor));
  }

  update(id: string, valor: Course) {
    return firstValueFrom(this.http.put<Course>(`${API}/materia/${id}`, valor));
  }

  getCourse(id: number): Observable<Course> {
    return this.http.get<Course>(`${API}/materia/${id}`);
  }

  listar(params: Pedido): Observable<Pagina<Course>> {
    return this.http.get<Pagina<Course>>(`${API}/materia`, { params });
  }


  getCourseByProfessor() {
    this.http.get<Course[]>(`${API}/materia/professor`).subscribe(courses =>{
      this.coursesSubject.next(courses);
    })
  }

  deleteCourse(id: number) {
    return this.http.delete(`${API}/materia/${id}`, { responseType: 'text' });
  }

  getCourseData(): Observable<number> {
    return this.http.get<number>(`${API}/materia/dados`);
  }
}
