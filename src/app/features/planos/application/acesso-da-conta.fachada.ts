import type { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { Diagnostico, GrupoDaConta, Plano } from '../domain/plano';
import { PlanosCliente } from '../infrastructure/planos.cliente';

/** Plano, consumo e liberações de uma conta. Fornecida pela ficha. */
@Injectable()
export class AcessoDaContaFachada {
  private readonly cliente = inject(PlanosCliente);
  readonly diagnostico = signal<Diagnostico | null>(null);
  readonly planos = signal<Plano[]>([]);
  readonly grupo = signal<GrupoDaConta | null>(null);
  readonly ocupado = signal(false);
  readonly aviso = signal('');
  readonly erro = signal('');
  private conta = 0;

  carregar(conta: number) {
    this.conta = conta;
    this.diagnostico.set(null);
    this.grupo.set(null);
    this.limpar();
    this.ocupado.set(true);
    this.cliente.conta(conta).subscribe({
      next: d => { if (this.conta === conta) this.concluir(d, ''); },
      error: (e: HttpErrorResponse) => this.falha(e, 'Não foi possível consultar o plano desta conta.'),
    });
    this.cliente.listar().subscribe({ next: p => this.planos.set(p), error: () => this.planos.set([]) });
    this.carregarGrupo();
  }

  private carregarGrupo() {
    const conta = this.conta;
    this.cliente.grupo(conta).subscribe({ next: g => { if (this.conta === conta) this.grupo.set(g ?? null); }, error: () => this.grupo.set(null) });
  }

  liberar(plano: number, ate: string, motivo: string): Observable<boolean> {
    return this.gravar(this.cliente.liberar(this.conta, plano, ate, motivo.trim()), 'Plano liberado. O acesso já vale.');
  }

  revogar(liberacao: number, motivo: string): Observable<boolean> {
    return this.gravar(this.cliente.revogar(this.conta, liberacao, motivo.trim()), 'Liberação revogada. A conta voltou ao que os outros planos dão.');
  }

  private gravar(pedido: Observable<Diagnostico>, aviso: string): Observable<boolean> {
    return new Observable(saida => {
      if (this.ocupado()) {
        saida.next(false);
        saida.complete();
        return;
      }
      this.limpar();
      this.ocupado.set(true);
      pedido.subscribe({
        next: d => {
          this.concluir(d, aviso);
          this.carregarGrupo();
          saida.next(true);
          saida.complete();
        },
        error: (e: HttpErrorResponse) => {
          this.falha(e, 'Não foi possível salvar. Atualize a ficha e tente novamente.');
          saida.next(false);
          saida.complete();
        },
      });
    });
  }

  private concluir(d: Diagnostico, aviso: string) {
    this.diagnostico.set(d);
    this.ocupado.set(false);
    this.aviso.set(aviso);
  }

  private limpar() {
    this.aviso.set('');
    this.erro.set('');
  }

  private falha(e: HttpErrorResponse, padrao: string) {
    this.ocupado.set(false);
    this.erro.set((e.status === 409 || e.status === 400) && e.error?.message ? e.error.message : padrao);
  }
}
