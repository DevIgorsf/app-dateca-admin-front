import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { environment } from 'src/environments/environment';
import { Injector, Injectable, inject } from '@angular/core';
import { User } from './../../interfaces/user';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { TokenService } from './token.service';
import jwt_decode from 'jwt-decode';

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private usuarioSubject = new BehaviorSubject<User>({});

  constructor(private tokenService: TokenService) {
    this.estaLogado();
  }

  private decodificaJWT(token: string) {
    const usuario = jwt_decode<User & { exp?: number }>(token);
    if (typeof usuario.exp !== 'number' || usuario.exp * 1000 <= Date.now()) {
      throw new Error('Sessão expirada.');
    }
    this.verificarRole(usuario);
    return usuario;
  }

  private verificarRole(usuario: User) {
    if (usuario.role !== 'ADMIN' && usuario.role !== 'PROFESSOR' && usuario.role !== 'GESTOR') {
      throw new Error('Usuário não tem permissão para acessar esse sistema.');
    }
  }

  retornaUsuario() {
    return this.usuarioSubject.asObservable();
  }

  private readonly injector = inject(Injector);
  private warning?: ReturnType<typeof setTimeout>;
  private expiry?: ReturnType<typeof setTimeout>;
  private renewing?: Promise<string>;
  private expiresAt = 0;

  get administradorSemMatricula() {
    const usuario = this.usuarioSubject.value;
    return usuario.role === 'ADMIN' && !!usuario.sub && !/^\d+$/.test(usuario.sub);
  }

  get admin() {
    return this.usuarioSubject.value.role === 'ADMIN';
  }

  /** Gestor de instituição: só a área da própria instituição. */
  get gestor() {
    return this.usuarioSubject.value.role === 'GESTOR';
  }

  /** Login da sessão: matrícula, ou o e-mail do gestor. */
  get login() {
    return this.usuarioSubject.value.sub ?? '';
  }

  salvaToken(token: string, refresh?: string) {
    const usuario = this.decodificaJWT(token);
    this.tokenService.salvaToken(token);
    if (refresh) sessionStorage.setItem('refreshToken', refresh);
    else sessionStorage.removeItem('refreshToken');
    this.usuarioSubject.next(usuario);
    this.expiresAt = Number(usuario.exp) * 1000;
    clearTimeout(this.warning);
    clearTimeout(this.expiry);
    const remaining = this.expiresAt - Date.now();
    this.warning = setTimeout(() => this.avisar(), Math.max(0, remaining - 120000));
    this.expiry = setTimeout(() => this.expire(), remaining);
  }

  private avisar() {
    const alert = this.injector.get(MatSnackBar).open(
      'Sua sessão expira em até 2 minutos.', 'Renovar', { duration: Math.max(1, this.expiresAt - Date.now()) }
    );
    alert.onAction().subscribe(() => void this.accessToken().then(() => {
      // A renovação não chegou à API: oferece o botão de novo enquanto o token vale.
      if (this.expiresAt - Date.now() <= 120000) this.avisar();
    }).catch(() => undefined));
  }

  private expire() {
    this.logout();
    void this.injector.get(Router).navigate(['/login']);
  }

  private renew(): Promise<string> {
    if (this.renewing) return this.renewing;
    const refreshToken = sessionStorage.getItem('refreshToken');
    if (!refreshToken) return Promise.reject(new Error('Sessão expirada.'));
    const request = this.injector.get(HttpClient).post<{ token: string; refreshToken: string }>(
      environment.ApiUrl + '/login/refresh', { refreshToken }
    );
    this.renewing = firstValueFrom(request).then(body => {
      if (sessionStorage.getItem('refreshToken') !== refreshToken) throw new Error('Sessão encerrada.');
      this.salvaToken(body.token, body.refreshToken);
      return body.token;
    }).finally(() => { this.renewing = undefined; });
    return this.renewing;
  }

  async accessToken() {
    const token = this.tokenService.retornaToken();
    if (!token || this.expiresAt - Date.now() > 120000) return token;
    try {
      return await this.renew();
    } catch (error) {
      // Queda de rede não encerra a sessão enquanto o token vale. O próximo pedido tenta renovar de novo.
      const passageira = error instanceof HttpErrorResponse && (error.status === 0 || error.status >= 500);
      if (passageira && this.expiresAt > Date.now() && this.tokenService.retornaToken() === token) return token;
      if (this.tokenService.retornaToken() === token) this.expire();
      throw error;
    }
  }

  logout() {
    clearTimeout(this.warning);
    clearTimeout(this.expiry);
    const refreshToken = sessionStorage.getItem('refreshToken');
    this.tokenService.excluiToken();
    this.usuarioSubject.next({});
    if (refreshToken) {
      this.injector.get(HttpClient).post(environment.ApiUrl + '/login/logout', { refreshToken })
        .subscribe({ error: () => undefined });
    }
  }

  estaLogado() {
    const token = this.tokenService.retornaToken();
    if (!token) return false;
    try {
      this.salvaToken(token, sessionStorage.getItem('refreshToken') ?? undefined);
      return true;
    } catch {
      this.logout();
      return false;
    }
  }
}
