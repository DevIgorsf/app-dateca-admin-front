import { HttpClient, HttpResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from 'src/environments/environment';
import { UserService } from './user.service';
import { Observable, tap, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

const API = environment.ApiUrl;

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  constructor(
    private http: HttpClient,
    private userService: UserService
    ) { }

  autenticar(usuario: string, senha: string): Observable<HttpResponse<{ token: string; refreshToken: string }>> {
    return this.http
      .post<{ token: string; refreshToken: string }>(
        `${API}/login`,
        {
          login: usuario,
          password: senha,
        },
        { observe: 'response' }
      )
      .pipe(
        tap((res: HttpResponse<{ token: string; refreshToken: string }>) => {
          const authToken = res.body?.token;
          if (!authToken) throw new Error('Token de acesso ausente.');
          this.userService.salvaToken(authToken, res.body?.refreshToken);
        }),
        catchError((error: unknown) => {
          return throwError(() => error);
        })
      );
  }
}
