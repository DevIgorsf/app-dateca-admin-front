import { Injectable, inject } from '@angular/core';
import { HttpRequest, HttpHandler, HttpInterceptor, HttpErrorResponse } from '@angular/common/http';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { Router } from '@angular/router';
import { environment } from 'src/environments/environment';
import { NotificationService } from '../notification.service';
import { UserService } from './user.service';
import { isServicoIndisponivel, SERVICO_INDISPONIVEL_MENSAGEM } from '../http-error.util';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  private readonly user = inject(UserService);
  private readonly router = inject(Router);
  private readonly toastr = inject(NotificationService);

  intercept(request: HttpRequest<unknown>, next: HttpHandler) {
    const prefix = environment.ApiUrl + '/';
    if (!request.url.startsWith(prefix)) return next.handle(request);
    const path = request.url.slice(prefix.length).split('?')[0];
    if ((path === 'api/leads' && request.method === 'POST') || path === 'api/leads/aviso') return next.handle(request);
    if (path === 'login' || path.startsWith('login/') || path === 'aluno/cadastrar') {
      return next.handle(request);
    }

    return from(this.user.accessToken()).pipe(
      switchMap(token => next.handle(token ? request.clone({
        setHeaders: { Authorization: 'Bearer ' + token }
      }) : request)),
      catchError((error: HttpErrorResponse) => {
        if (error.status === 401) {
          this.user.logout();
          void this.router.navigate(['/login']);
        } else if (error.status === 403) {
          this.toastr.error('Seu perfil não permite esta ação.');
        } else if (isServicoIndisponivel(error)) {
          this.toastr.error(SERVICO_INDISPONIVEL_MENSAGEM);
        }
        return throwError(() => error);
      })
    );
  }
}
