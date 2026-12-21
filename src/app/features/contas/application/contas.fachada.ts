import type { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';
import { AcaoConta, Conta, Ficha, FiltrosContas, motivoValido } from '../domain/conta';
import { ContasCliente } from '../infrastructure/contas.cliente';

/** Estado do atendimento. Fornecida pela tela, para começar limpa a cada visita. */
@Injectable()
export class ContasFachada {
  private readonly cliente = inject(ContasCliente);
  private filtros: FiltrosContas = { busca: '', perfil: '', situacao: '' };
  readonly pagina = signal(0);
  readonly lista = signal<Conta[]>([]);
  readonly ficha = signal<Ficha | null>(null);
  readonly ocupado = signal(false);
  readonly aviso = signal('');
  /** Falha da última ação, mostrada na confirmação. */
  readonly erro = signal('');

  buscar(filtros: FiltrosContas) {
    if (this.ocupado()) return;
    this.filtros = { ...filtros, busca: filtros.busca.trim() };
    this.ficha.set(null);
    this.aviso.set('');
    this.irPara(0);
  }

  irPara(pagina: number) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.cliente.buscar(this.filtros, pagina).subscribe({
      next: contas => {
        this.lista.set(contas);
        this.pagina.set(pagina);
        this.ocupado.set(false);
      },
      error: () => { this.lista.set([]); this.falha(); },
    });
  }

  abrir(id: number) {
    this.ocupado.set(true);
    this.ficha.set(null);
    this.aviso.set('');
    this.cliente.ficha(id).subscribe({
      next: ficha => { this.ficha.set(ficha); this.ocupado.set(false); },
      error: () => this.falha(),
    });
  }

  /**
   * Emite se a ação foi concluída. Mantém uma única confirmação em andamento e nunca repete o
   * pedido. Depois de um conflito, a ficha precisa ser atualizada para enviar a nova revisão.
   */
  aplicar(conta: Conta, acao: AcaoConta, motivo: string): Observable<boolean> {
    if (this.ocupado() || !motivoValido(motivo)) return of(false);
    this.ocupado.set(true);
    return this.cliente.aplicar(conta, acao, motivo.trim()).pipe(
      map(ficha => {
        this.ficha.set(ficha);
        this.ocupado.set(false);
        this.aviso.set('Ação registrada na conta #' + conta.id + '.');
        this.irPara(this.pagina());
        return true;
      }),
      catchError((e: HttpErrorResponse) => {
        this.erro.set([409, 502].includes(e.status) && typeof e.error === 'string'
          ? e.error : 'Não foi possível concluir. Atualize a ficha antes de tentar novamente.');
        this.ocupado.set(false);
        return of(false);
      }),
    );
  }

  private falha() {
    this.ocupado.set(false);
    this.aviso.set('Não foi possível consultar as contas. Tente novamente.');
  }
}
