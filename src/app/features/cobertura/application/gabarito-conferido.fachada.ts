import type { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Conferencia } from '../domain/cobertura';
import { CoberturaCliente } from '../infrastructure/cobertura.cliente';

/** Conferência do gabarito de uma prova oficial. Fornecida pelo componente. */
@Injectable()
export class GabaritoConferidoFachada {
  private readonly cliente = inject(CoberturaCliente);
  readonly estado = signal<Conferencia | null>(null);
  readonly ocupado = signal(false);
  readonly erro = signal('');

  carregar(prova: string) {
    this.ocupado.set(true);
    this.cliente.conferencia(prova).subscribe({
      next: c => { this.estado.set(c); this.ocupado.set(false); },
      error: () => this.falha('Não foi possível consultar a conferência do gabarito.'),
    });
  }

  marcar(prova: string, conferido: boolean) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.erro.set('');
    this.cliente.conferir(prova, conferido).subscribe({
      next: c => { this.estado.set(c); this.ocupado.set(false); },
      error: (e: HttpErrorResponse) => this.falha(e.status === 409 && e.error?.message
        ? e.error.message : 'Não foi possível registrar a conferência. Tente novamente.'),
    });
  }

  private falha(mensagem: string) {
    this.ocupado.set(false);
    this.erro.set(mensagem);
  }
}
