import { Injectable } from '@angular/core';

const KEY = 'token';

@Injectable({
  providedIn: 'root'
})
export class TokenService {

  constructor() {
    // Versões antigas guardavam o token aqui, sem prazo para sair.
    localStorage.removeItem(KEY);
  }

  retornaToken() {
    return sessionStorage.getItem(KEY) ?? '';
  }

  salvaToken(token: string) {
    sessionStorage.setItem(KEY, token);
  }

  excluiToken() {
    sessionStorage.removeItem(KEY);
    sessionStorage.removeItem('refreshToken');
  }

  possuiToken() {
    return !!this.retornaToken();
  }

}
