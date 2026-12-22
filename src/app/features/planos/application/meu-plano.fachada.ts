import { inject, Injectable, signal } from '@angular/core';
import { Diagnostico } from '../domain/plano';
import { PlanosCliente } from '../infrastructure/planos.cliente';

/** Plano e consumo de quem está no painel. */
@Injectable()
export class MeuPlanoFachada {
  private readonly cliente = inject(PlanosCliente);
  readonly diagnostico = signal<Diagnostico | null>(null);
  readonly carregando = signal(false);
  readonly erro = signal('');

  carregar() {
    this.carregando.set(true);
    this.erro.set('');
    this.cliente.meu().subscribe({
      next: d => { this.diagnostico.set(d); this.carregando.set(false); },
      error: () => { this.carregando.set(false); this.erro.set('Não foi possível consultar o seu plano. Tente novamente.'); },
    });
  }
}
