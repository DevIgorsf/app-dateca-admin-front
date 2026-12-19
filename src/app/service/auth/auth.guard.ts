import { Injectable } from '@angular/core';
import { CanMatch, Router, UrlSegment, UrlTree } from '@angular/router';
import { UserService } from './user.service';

@Injectable({ providedIn: 'root' })
export class AuthGuard implements CanMatch {
  constructor(private userService: UserService, private router: Router) {}

  canMatch(_route: unknown, segments: UrlSegment[]): boolean | UrlTree {
    if (this.userService.estaLogado()) return true;
    const destino = '/' + segments.map(s => s.path).join('/');
    if (destinoImportacao(destino)) {
      return this.router.createUrlTree(['/login'], { queryParams: { destino } });
    }
    return this.router.parseUrl('/');
  }
}

// Somente rotas internas conhecidas, sem receber tokens ou URLs externas.
export function destinoImportacao(valor: string | null): valor is string {
  return !!valor && /^\/admin\/importacao(?:\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\/revisao)?$/i.test(valor);
}
