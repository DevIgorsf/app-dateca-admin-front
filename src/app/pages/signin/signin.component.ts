import { Component, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { Router } from '@angular/router';
import { NotificationService } from 'src/app/service/notification.service';
import { AuthService } from 'src/app/service/auth/auth.service';
import { ThemeService } from 'src/app/service/theme/theme.service';
import { isServicoIndisponivel, SERVICO_INDISPONIVEL_MENSAGEM } from 'src/app/service/http-error.util';


@Component({
    selector: 'app-signin',
    templateUrl: './signin.component.html',
    styleUrls: ['./signin.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class SigninComponent implements OnInit {

  login = '';
  password = '';

  // O login não tem navbar, então precisa do próprio controle de tema — caso
  // contrário só dá para trocar depois de entrar no sistema.
  private readonly themeService = inject(ThemeService);
  readonly isDarkMode = this.themeService.theme;

  constructor(
    private authService: AuthService,
    private router: Router,
    private toastr: NotificationService
  ) {}

  ngOnInit(): void {}

  toggleTheme() {
    this.themeService.toggle();
  }

  logIn() {
    this.authService.autenticar(this.login, this.password).subscribe(
      () => {
        this.router.navigate(['admin/dashboard']);
      },
      (error) => {
        if (isServicoIndisponivel(error)) {
          this.toastr.error(SERVICO_INDISPONIVEL_MENSAGEM);
        } else if (error.status === 429) {
          this.toastr.error('Muitas tentativas. Aguarde até 15 minutos antes de tentar novamente.');
        } else if (error.status === 401 || error.status === 403) {
          this.toastr.error('Acesso negado. Verifique suas credenciais.');
        } else {
          this.toastr.error(error.message);
        }
      }
    );
  }
}
