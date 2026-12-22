import type { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { Minha } from '../domain/pessoas';
import { PessoasCliente } from '../infrastructure/pessoas.cliente';

/** Convites recebidos pela conta e a instituição de que ela participa. Fornecida pela tela. */
@Injectable()
export class ConvitesFachada {
  private readonly cliente = inject(PessoasCliente);
  readonly minha = signal<Minha | null>(null);
  readonly ocupado = signal(false);
  readonly aviso = signal('');
  readonly erro = signal('');

  carregar() {
    this.cliente.minha().subscribe({ next: m => this.minha.set(m), error: () => this.minha.set(null) });
  }

  aceitar(convite: number, instituicao: string, concluir?: () => void) {
    this.gravar(this.cliente.aceitar(convite), `Você agora participa de ${instituicao}.`, concluir);
  }

  recusar(convite: number) {
    this.gravar(this.cliente.recusar(convite), 'Convite recusado.');
  }

  sair(concluir?: () => void) {
    this.gravar(this.cliente.sair(), 'Você saiu da instituição.', concluir);
  }

  private gravar(pedido: Observable<Minha>, aviso: string, concluir?: () => void) {
    if (this.ocupado()) return;
    this.aviso.set('');
    this.erro.set('');
    this.ocupado.set(true);
    pedido.subscribe({
      next: m => {
        this.minha.set(m);
        this.aviso.set(aviso);
        this.ocupado.set(false);
        concluir?.();
      },
      error: (e: HttpErrorResponse) => {
        this.ocupado.set(false);
        this.erro.set(e.status === 409 && e.error?.message ? e.error.message : 'Não foi possível responder. Tente novamente.');
        this.carregar();
      },
    });
  }
}
