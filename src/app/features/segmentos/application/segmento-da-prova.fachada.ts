import type { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { destinos, Segmento } from '../domain/segmento';
import { SegmentosCliente } from '../infrastructure/segmentos.cliente';

/** Segmento de uma prova importada e a correção dele. Fornecida pela tela. */
@Injectable()
export class SegmentoDaProvaFachada {
  private readonly cliente = inject(SegmentosCliente);
  readonly atual = signal<Segmento | undefined>(undefined);
  readonly opcoes = signal<Segmento[]>([]);
  readonly ocupado = signal(false);
  readonly erro = signal('');

  carregar(segmentoId: number) {
    this.ocupado.set(true);
    this.erro.set('');
    this.cliente.listar().subscribe({
      next: segmentos => {
        this.ocupado.set(false);
        this.atual.set(segmentos.find(s => s.id === segmentoId));
        this.opcoes.set(destinos(segmentos).filter(s => s.id !== segmentoId));
      },
      error: () => this.falha('Não foi possível consultar os segmentos.'),
    });
  }

  mudar(provaId: string, destino: number, concluir: () => void) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.erro.set('');
    this.cliente.mudarProva(provaId, destino).subscribe({
      next: () => {
        concluir();
        this.carregar(destino);
      },
      error: (e: HttpErrorResponse) => this.falha(e.status === 409 && e.error?.message
        ? e.error.message : 'Não foi possível mudar o segmento. Tente novamente.'),
    });
  }

  private falha(mensagem: string) {
    this.ocupado.set(false);
    this.erro.set(mensagem);
  }
}
