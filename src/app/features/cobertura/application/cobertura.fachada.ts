import type { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Cobertura, Meta, metasValidas, SegmentoDoBanco } from '../domain/cobertura';
import { CoberturaCliente } from '../infrastructure/cobertura.cliente';

/** Cobertura do banco oficial por área, banca e ano. Fornecida pela tela, para começar limpa a cada visita. */
@Injectable()
export class CoberturaFachada {
  private readonly cliente = inject(CoberturaCliente);
  readonly segmentos = signal<SegmentoDoBanco[]>([]);
  readonly segmento = signal(1);
  readonly cobertura = signal<Cobertura | null>(null);
  readonly metas = signal<Meta[]>([]);
  readonly ocupado = signal(false);
  readonly aviso = signal('');
  readonly erro = signal('');

  carregar() {
    this.cliente.segmentos().subscribe({ next: s => this.segmentos.set(s), error: () => this.segmentos.set([]) });
    this.cliente.metas().subscribe({ next: m => this.metas.set(m), error: () => this.metas.set([]) });
    this.consultar();
  }

  trocarSegmento(id: number) {
    if (this.ocupado() || id === this.segmento()) return;
    this.segmento.set(id);
    this.aviso.set('');
    this.consultar();
  }

  salvarMetas(metas: Meta[]) {
    if (this.ocupado() || !metasValidas(metas)) return;
    this.aviso.set('');
    this.erro.set('');
    this.ocupado.set(true);
    this.cliente.salvarMetas(metas.map(m => ({ area: m.area.trim(), minimo: m.minimo }))).subscribe({
      next: salvas => {
        this.metas.set(salvas);
        this.aviso.set('Metas salvas.');
        this.consultar();
      },
      error: e => this.falha(e, 'Não foi possível salvar as metas. Tente novamente.'),
    });
  }

  private consultar() {
    this.erro.set('');
    this.ocupado.set(true);
    const segmento = this.segmento();
    this.cliente.cobertura(segmento).subscribe({
      next: c => {
        if (segmento === this.segmento()) this.cobertura.set(c);
        this.ocupado.set(false);
      },
      error: e => this.falha(e, 'Não foi possível calcular a cobertura. Tente novamente.'),
    });
  }

  private falha(e: HttpErrorResponse, padrao: string) {
    this.ocupado.set(false);
    this.erro.set(e.status === 409 && e.error?.message ? e.error.message : padrao);
  }
}
