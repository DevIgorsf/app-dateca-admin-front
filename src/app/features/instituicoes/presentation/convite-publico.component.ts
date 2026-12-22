import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LinkDoConviteFachada } from '../application/link-do-convite.fachada';
import { contaValida, ESTADOS, NovaConta, PAPEIS } from '../domain/pessoas';

const VAZIA: NovaConta = { nome: '', telefone: '', matricula: '', senha: '', confirmacao: '' };

/** Página do link do e-mail de convite para professor ou gestor. O token sai da barra de endereço e fica só na memória. */
@Component({
  selector: 'app-convite-publico',
  imports: [FormsModule, RouterLink, DatePipe],
  providers: [LinkDoConviteFachada],
  styleUrl: '../../../pages/signin/signin.component.scss',
  templateUrl: './convite-publico.component.html',
})
export class ConvitePublicoComponent {
  readonly link = inject(LinkDoConviteFachada);
  readonly papeis = PAPEIS;
  readonly estados = ESTADOS;
  readonly contaValida = contaValida;
  token = new URLSearchParams(location.hash.slice(1)).get('token');
  conta: NovaConta = { ...VAZIA };

  constructor() {
    if (!this.token) return;
    history.replaceState(history.state, '', location.pathname);
    this.link.abrir(this.token);
  }

  criar() {
    if (this.token) this.link.criar(this.token, this.conta, () => {
      this.token = null;
      this.conta = { ...VAZIA };
    });
  }
}
