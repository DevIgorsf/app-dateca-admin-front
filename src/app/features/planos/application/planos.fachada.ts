import type { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { EdicaoPlano, edicaoValida, EventoAcesso, Plano, Publico, SegmentoDoBanco, Simulacao } from '../domain/plano';
import { PlanosCliente } from '../infrastructure/planos.cliente';

/** Catálogo de planos e simulação do gratuito. Fornecida pela tela, para começar limpa a cada visita. */
@Injectable()
export class PlanosFachada {
  private readonly cliente = inject(PlanosCliente);
  readonly planos = signal<Plano[]>([]);
  readonly segmentos = signal<SegmentoDoBanco[]>([]);
  readonly publico = signal<Publico>('ALUNO');
  readonly selecionado = signal<Plano | null>(null);
  readonly historico = signal<EventoAcesso[]>([]);
  readonly simulacao = signal<Simulacao | null>(null);
  readonly ocupado = signal(false);
  readonly aviso = signal('');
  readonly erro = signal('');
  readonly doPublico = computed(() => this.planos().filter(p => p.publico === this.publico()));
  readonly linhas = computed(() => this.simulacao()?.linhas.filter(l => l.publico === this.publico()) ?? []);

  carregar(selecionar = this.selecionado()?.id) {
    this.ocupado.set(true);
    this.cliente.listar().subscribe({
      next: planos => {
        this.planos.set(planos);
        this.ocupado.set(false);
        const alvo = planos.find(p => p.id === selecionar) ?? this.doPublico().find(p => p.gratuito) ?? null;
        this.selecionar(alvo);
      },
      error: e => this.falha(e, 'Não foi possível consultar os planos. Tente novamente.'),
    });
    this.cliente.segmentos().subscribe({ next: s => this.segmentos.set(s), error: () => this.segmentos.set([]) });
    this.cliente.simulacao().subscribe({ next: s => this.simulacao.set(s), error: () => this.simulacao.set(null) });
  }

  trocarPublico(publico: Publico) {
    if (this.ocupado() || publico === this.publico()) return;
    this.limpar();
    this.publico.set(publico);
    this.selecionar(this.doPublico().find(p => p.gratuito) ?? null);
  }

  abrir(plano: Plano) {
    if (this.ocupado()) return;
    this.limpar();
    this.selecionar(plano);
  }

  criar(nome: string, descricao: string) {
    if (this.ocupado() || !nome.trim()) return;
    this.gravar(this.cliente.criar(this.publico(), nome.trim(), descricao.trim()),
      'Plano criado com os benefícios do gratuito. Ajuste os limites e salve.');
  }

  salvar(edicao: EdicaoPlano) {
    const atual = this.selecionado();
    if (!atual || this.ocupado() || !edicaoValida(edicao)) return;
    this.gravar(this.cliente.editar(atual, edicao), 'Plano salvo. A mudança já vale para as contas.');
  }

  excluir() {
    const atual = this.selecionado();
    if (atual && !this.ocupado()) this.gravar(this.cliente.excluir(atual.id), 'Plano excluído.');
  }

  private gravar(pedido: Observable<Plano | void>, aviso: string) {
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

  private selecionar(plano: Plano | null) {
    this.selecionado.set(plano);
    this.historico.set([]);
    if (!plano) return;
    this.cliente.historico(plano.id).subscribe({
      next: eventos => { if (this.selecionado()?.id === plano.id) this.historico.set(eventos); },
      error: () => this.erro.set('Não foi possível consultar o histórico deste plano.'),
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
