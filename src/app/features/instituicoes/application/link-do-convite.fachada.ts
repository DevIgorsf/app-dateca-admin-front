import type { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { contaValida, ConviteAberto, NovaConta } from '../domain/pessoas';
import { PessoasCliente } from '../infrastructure/pessoas.cliente';

/** Convite aberto pelo link do e-mail, sem login. Fornecida pela página. */
@Injectable()
export class LinkDoConviteFachada {
  private readonly cliente = inject(PessoasCliente);
  readonly convite = signal<ConviteAberto | null>(null);
  readonly criada = signal(false);
  readonly enviando = signal(false);
  readonly aviso = signal('');

  abrir(token: string) {
    this.cliente.abrir(token).subscribe({
      next: c => this.convite.set(c),
      error: (e: HttpErrorResponse) => this.aviso.set(e.status === 404 ? 'Convite não encontrado. Confira o link completo do e-mail.'
        : 'Não foi possível abrir o convite. Tente novamente mais tarde.'),
    });
  }

  /** Cria a conta e aceita o convite. */
  criar(token: string, conta: NovaConta, concluir: () => void) {
    const c = this.convite();
    if (!c || this.enviando() || !contaValida(conta, c.papel)) return;
    this.enviando.set(true);
    this.aviso.set('');
    const professor = c.papel === 'PROFESSOR';
    this.cliente.cadastrar(token, conta.nome.trim(), conta.senha, professor ? conta.telefone.trim() : undefined,
      professor ? Number(conta.matricula.trim()) : undefined).subscribe({
      next: aberto => {
        this.convite.set(aberto);
        this.criada.set(true);
        this.enviando.set(false);
        concluir();
      },
      error: (e: HttpErrorResponse) => {
        this.enviando.set(false);
        this.aviso.set(e.status === 409 && e.error?.message ? e.error.message : 'Não foi possível criar a conta. Tente novamente mais tarde.');
      },
    });
  }
}
