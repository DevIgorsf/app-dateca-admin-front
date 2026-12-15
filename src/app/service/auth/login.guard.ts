import { Injectable } from '@angular/core';
import { CanMatch, Router, UrlTree } from '@angular/router';
import { UserService } from './user.service';

@Injectable({ providedIn: 'root' })
export class LoginGuard implements CanMatch {
  constructor(private userService: UserService, private router: Router) {}

  canMatch(): boolean | UrlTree {
    return this.userService.estaLogado() ? this.router.parseUrl('/admin/dashboard') : true;
  }
}
