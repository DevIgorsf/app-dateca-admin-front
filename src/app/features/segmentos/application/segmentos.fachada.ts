import type { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { DadosSegmento, dadosValidos, EventoSegmento, Segmento } from '../domain/segmento';
import { SegmentosCliente } from '../infrastructure/segmentos.cliente';

/** Estado do cadastro de segmentos. Fornecida pela tela, para começar limpa a cada visita. */
@Injectable()
export class SegmentosFachada {
  private readonly cliente = inject(SegmentosCliente);
  readonly lista = signal<Segmento[]>([]);
  readonly selecionado = signal<Segmento | null>(null);
  readonly historico = signal<EventoSegmento[]>([]);
  readonly ocupado = signal(false);
  readonly aviso = signal('');
  readonly erro = signal('');

  /** Recarrega a lista e mantém a seleção, com a versão atual. */
  carregar(selecionar = this.selecionado()?.id) {
    this.ocupado.set(true);
    this.cliente.listar().subscribe({
      next: segmentos => {
        this.lista.set(segmentos);
        this.ocupado.set(false);
        this.selecionar(segmentos.find(s => s.id === selecionar) ?? null);
      },
      error: e => this.falha(e, 'Não foi possível consultar os segmentos. Tente novamente.'),
    });
  }

  atualizar() {
    if (this.ocupado()) return;
    this.limpar();
    this.carregar();
  }

  abrir(segmento: Segmento | null) {
    if (this.ocupado()) return;
    this.limpar();
    this.selecionar(segmento);
  }

  salvar(dados: DadosSegmento) {
    if (this.ocupado() || !dadosValidos(dados)) return;
    const atual = this.selecionado();
    this.gravar(atual ? this.cliente.editar(atual, dados) : this.cliente.criar(dados),
      atual ? 'Segmento atualizado.' : 'Segmento criado como rascunho. Só a administração o vê.');
  }

  excluir() {
    const atual = this.selecionado();
    if (atual && !this.ocupado()) this.gravar(this.cliente.excluir(atual.id), 'Segmento excluído.');
  }

  private gravar(pedido: Observable<Segmento | void>, aviso: string) {
    this.limpar();
    this.ocupado.set(true);
    pedido.subscribe({
      next: salvo => {
        this.aviso.set(aviso);
        this.carregar(salvo ? salvo.id : 0);
      },
      error: e => this.falha(e, 'Não foi possível salvar. Atualize a lista antes de tentar novamente.'),
    });
  }

  private selecionar(segmento: Segmento | null) {
    this.selecionado.set(segmento);
    this.historico.set([]);
    if (!segmento) return;
    this.cliente.historico(segmento.id).subscribe({
      next: eventos => { if (this.selecionado()?.id === segmento.id) this.historico.set(eventos); },
      error: () => this.erro.set('Não foi possível consultar o histórico deste segmento.'),
    });
  }

  private limpar() {
    this.aviso.set('');
    this.erro.set('');
  }

  private falha(e: HttpErrorResponse, padrao: string) {
    this.ocupado.set(false);
    this.erro.set(e.status === 409 && e.error?.message ? e.error.message : padrao);
  }
}
