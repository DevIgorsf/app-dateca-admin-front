import type { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Decisao, RascunhoPendente, RascunhoProprio } from '../domain/rascunhos-professores';
import { RascunhosProfessoresCliente } from '../infrastructure/rascunhos-professores.cliente';

/** Rascunhos deixados por professores: a administração decide o destino e o professor acompanha. Fornecida pela tela. */
@Injectable()
export class RascunhosProfessoresFachada {
  private readonly cliente = inject(RascunhosProfessoresCliente);
  readonly pendentes = signal<RascunhoPendente[]>([]);
  readonly meus = signal<RascunhoProprio[]>([]);
  readonly ocupado = signal(false);
  readonly erro = signal('');

  carregarPendentes() {
    this.ocupado.set(true);
    this.cliente.pendentes().subscribe({
      next: lista => {
        this.ocupado.set(false);
        this.pendentes.set(lista);
      },
      error: () => this.falha('Não foi possível carregar os rascunhos de professores.'),
    });
  }

  carregarMeus() {
    this.ocupado.set(true);
    this.erro.set('');
    this.cliente.meus().subscribe({
      next: lista => {
        this.ocupado.set(false);
        this.meus.set(lista);
      },
      error: () => this.falha('Não foi possível consultar seus rascunhos.'),
    });
  }

  decidir(id: string, decisao: Decisao, concluir: () => void) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.erro.set('');
    this.cliente.decidir(id, decisao).subscribe({
      next: () => {
        concluir();
        this.carregarPendentes();
      },
      error: (e: HttpErrorResponse) => {
        this.falha([400, 404, 409].includes(e.status) && e.error?.message
          ? e.error.message : 'Não foi possível concluir. O rascunho não foi alterado.');
        // Outro administrador pode ter decidido antes.
        if (e.status === 404 || e.status === 409) this.carregarPendentes();
      },
    });
  }

  private falha(mensagem: string) {
    this.ocupado.set(false);
    this.erro.set(mensagem);
  }
}
