import { LiveAnnouncer } from '@angular/cdk/a11y';
import { effect, inject, signal, untracked } from '@angular/core';
import { PageEvent } from '@angular/material/paginator';
import { Sort } from '@angular/material/sort';
import { firstValueFrom, Observable } from 'rxjs';
import { NotificationService } from '../service/notification.service';

export interface Pagina<T> {
  content: T[];
  totalElements: number;
  number: number;
  size: number;
}

export type Pedido = { page: number; size: number; sort: string };

export class TabelaPaginada<T, P extends Pagina<T> = Pagina<T>> {
  private readonly avisos = inject(NotificationService);
  private readonly leitor = inject(LiveAnnouncer);
  private readonly revisao = signal(0);
  readonly pagina = signal<P | null>(null);
  readonly carregando = signal(true);
  readonly erro = signal(false);
  readonly pedido = signal<Pedido>({ page: 0, size: 5, sort: '' });

  constructor(private readonly carregar: (pedido: Pedido) => Observable<P>, private readonly padrao = 'name,asc', size = 5) {
    this.pedido.set({ page: 0, size, sort: padrao });
    effect(limpar => {
      this.revisao();
      const pedido = this.pedido();
      this.carregando.set(true);
      this.erro.set(false);
      const consulta = carregar(pedido);
      const assinatura = untracked(() => consulta.subscribe({
        next: pagina => {
          const ultima = Math.max(0, Math.ceil(pagina.totalElements / pedido.size) - 1);
          if (pedido.page > ultima) {
            this.pedido.set({ ...pedido, page: ultima });
            return;
          }
          this.pagina.set(pagina);
          this.carregando.set(false);
        },
        error: () => {
          this.pagina.set(null);
          this.carregando.set(false);
          this.erro.set(true);
        },
      }));
      limpar(() => assinatura.unsubscribe());
    });
  }

  async todas(): Promise<T[]> {
    const pedido = this.pedido();
    const revisao = this.revisao();
    const linhas: T[] = [];
    let total: number | undefined;
    for (let page = 0; ; page++) {
      const resposta = await firstValueFrom(this.carregar({ ...pedido, page, size: 100 }));
      total ??= resposta.totalElements;
      if (pedido !== this.pedido() || revisao !== this.revisao() || total !== resposta.totalElements ||
          resposta.number !== page || (!resposta.content.length && linhas.length < total)) {
        throw new Error('Lista alterada durante a exportação');
      }
      linhas.push(...resposta.content);
      if (linhas.length >= total) return linhas;
    }
  }

  mudarPagina(evento: PageEvent) {
    this.pedido.update(p => ({ ...p, page: evento.pageIndex, size: evento.pageSize }));
  }

  ordenar({ active, direction }: Sort) {
    this.pedido.update(p => ({ ...p, page: 0, sort: direction ? active + ',' + direction : this.padrao }));
    this.leitor.announce(direction ? 'Ordenação ' + (direction === 'asc' ? 'crescente' : 'decrescente') : 'Ordenação padrão');
  }

  primeiraPagina() {
    this.pedido.update(p => ({ ...p, page: 0 }));
  }

  recarregar() {
    this.revisao.update(n => n + 1);
  }

  excluir(requisicao: Observable<unknown>) {
    requisicao.subscribe({
      next: () => this.recarregar(),
      error: () => this.avisos.error('Não foi possível excluir o registro.'),
    });
  }
}
