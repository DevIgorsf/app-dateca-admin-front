import type { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { faixasValidas, Painel } from '../domain/piloto';
import { PilotoCliente } from '../infrastructure/piloto.cliente';

/** Acompanhamento do piloto. Fornecida pela tela, para começar limpa a cada visita. */
@Injectable()
export class PilotoFachada {
  private readonly cliente = inject(PilotoCliente);
  readonly painel = signal<Painel | null>(null);
  readonly ocupado = signal(false);
  readonly aviso = signal('');
  readonly erro = signal('');

  carregar() {
    this.ocupado.set(true);
    this.cliente.painel().subscribe({
      next: p => {
        this.painel.set(p);
        this.ocupado.set(false);
      },
      error: e => this.falha(e, 'Não foi possível consultar o piloto. Tente novamente.'),
    });
  }

  salvarFaixas(rotulos: string[]) {
    if (this.ocupado() || !faixasValidas(rotulos)) return;
    this.aviso.set('');
    this.erro.set('');
    this.ocupado.set(true);
    this.cliente.faixas(rotulos.map(r => r.trim())).subscribe({
      next: () => {
        this.aviso.set('Faixas salvas. A pesquisa já usa as novas opções.');
        this.carregar();
      },
      error: e => this.falha(e, 'Não foi possível salvar as faixas. Atualize a página e tente de novo.'),
    });
  }

  private falha(e: HttpErrorResponse, padrao: string) {
    this.ocupado.set(false);
    this.erro.set(e.status === 409 && e.error?.message ? e.error.message : padrao);
  }
}
