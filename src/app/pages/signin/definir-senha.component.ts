import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { environment } from 'src/environments/environment';

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink],
  styleUrl: './signin.component.scss',
  template: `
    <main class="login__background">
      <section class="login">
        <aside class="login__brand">
          <img class="login__img" src="assets/images/logo-dateca-background-white.jpg" alt="Dateca" />
        </aside>
        <form class="login__form" #form="ngForm" (ngSubmit)="salvar()">
          @if (pronto()) {
            <h1>Senha definida</h1>
            <p>Entre com sua matrícula e a nova senha.</p>
          } @else if (token) {
            <h1>Defina sua senha</h1>
            <p>Escolha uma senha de pelo menos 12 caracteres.</p>
            <label for="senha">Nova senha</label>
            <input class="form-control" id="senha" type="password" autocomplete="new-password" name="senha"
              [(ngModel)]="senha" required minlength="12" maxlength="72" />
            <label for="confirmacao">Confirme a senha</label>
            <input class="form-control" id="confirmacao" type="password" autocomplete="new-password"
              name="confirmacao" [(ngModel)]="confirmacao" required />
            <button class="btn btn-primary my-3" [disabled]="form.invalid || enviando()">Salvar senha</button>
          } @else {
            <p>Abra o link completo recebido por e-mail ou solicite um novo link ao suporte.</p>
          }
          <p role="status">{{ aviso() }}</p>
          <a routerLink="/login">Ir para o login</a>
        </form>
      </section>
    </main>`,
})
export class DefinirSenhaComponent {
  private http = inject(HttpClient);
  token = new URLSearchParams(location.hash.slice(1)).get('token');
  senha = '';
  confirmacao = '';
  enviando = signal(false);
  pronto = signal(false);
  aviso = signal('');

  constructor() {
    if (this.token) history.replaceState(history.state, '', location.pathname);
  }

  salvar() {
    if (!this.token || this.enviando()) return;
    if (this.senha !== this.confirmacao) return this.aviso.set('As senhas precisam ser iguais.');
    if (!this.senha.trim() || this.senha.length < 12 || new TextEncoder().encode(this.senha).length > 72) {
      return this.aviso.set('Use pelo menos 12 caracteres e no máximo 72 bytes.');
    }
    this.enviando.set(true);
    this.aviso.set('');
    this.http.post(environment.ApiUrl + '/login/redefinir', { token: this.token, password: this.senha }).subscribe({
      next: () => {
        this.token = null;
        this.senha = this.confirmacao = '';
        this.pronto.set(true);
      },
      error: e => {
        this.enviando.set(false);
        this.aviso.set(e.status === 400 ? 'Link inválido ou expirado. Solicite outro ao suporte.' : 'Não foi possível salvar. Tente novamente mais tarde.');
      },
    });
  }
}
