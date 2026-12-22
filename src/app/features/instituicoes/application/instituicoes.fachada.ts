import type { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { cnpjValido, contratoValido, Ficha, Instituicao, PedidoContrato, SegmentoDoBanco, SituacaoInstituicao } from '../domain/instituicao';
import { InstituicoesCliente } from '../infrastructure/instituicoes.cliente';

/** Cadastro de instituições e contratos. Fornecida pela tela, para começar limpa a cada visita. */
@Injectable()
export class InstituicoesFachada {
  private readonly cliente = inject(InstituicoesCliente);
  readonly lista = signal<Instituicao[]>([]);
  readonly segmentos = signal<SegmentoDoBanco[]>([]);
  readonly ficha = signal<Ficha | null>(null);
  readonly carregou = signal(false);
  readonly ocupado = signal(false);
  readonly aviso = signal('');
  readonly erro = signal('');

  carregar() {
    this.ocupado.set(true);
    this.cliente.listar().subscribe({
      next: lista => {
        this.lista.set(lista);
        this.carregou.set(true);
        this.ocupado.set(false);
      },
      error: e => this.falha(e, 'Não foi possível consultar as instituições. Tente novamente.'),
    });
    this.cliente.segmentos().subscribe({ next: s => this.segmentos.set(s), error: () => this.segmentos.set([]) });
  }

  abrir(id: number) {
    if (this.ocupado()) return;
    this.limpar();
    this.ocupado.set(true);
    this.cliente.ficha(id).subscribe({
      next: f => { this.ficha.set(f); this.ocupado.set(false); },
      error: e => this.falha(e, 'Não foi possível abrir a instituição.'),
    });
  }

  criar(nome: string, documento: string, concluir: () => void) {
    if (!nome.trim() || !cnpjValido(documento)) return;
    this.gravar(this.cliente.criar(nome.trim(), documento.trim()), 'Instituição cadastrada. Agora cadastre o contrato.', concluir);
  }

  editar(nome: string, documento: string, situacao: SituacaoInstituicao) {
    const f = this.ficha();
    if (f && nome.trim() && cnpjValido(documento)) {
      this.gravar(this.cliente.editar(f.instituicao.id, nome.trim(), documento.trim(), situacao), 'Dados salvos.');
    }
  }

  contratar(p: PedidoContrato, concluir: () => void) {
    const f = this.ficha();
    if (f && contratoValido(p)) this.gravar(this.cliente.contratar(f.instituicao.id, limpo(p)), 'Contrato cadastrado.', concluir);
  }

  editarContrato(contrato: number, p: PedidoContrato, concluir: () => void) {
    const f = this.ficha();
    if (f && contratoValido(p)) this.gravar(this.cliente.editarContrato(f.instituicao.id, contrato, limpo(p)), 'Contrato salvo.', concluir);
  }

  encerrar(contrato: number, motivo: string, concluir: () => void) {
    const f = this.ficha();
    if (f && motivo.trim()) {
      this.gravar(this.cliente.encerrar(f.instituicao.id, contrato, motivo.trim()), 'Contrato encerrado. As vagas deixam de valer agora.', concluir);
    }
  }

  private gravar(pedido: Observable<Ficha>, aviso: string, concluir?: () => void) {
    if (this.ocupado()) return;
    this.limpar();
    this.ocupado.set(true);
    pedido.subscribe({
      next: f => {
        this.ficha.set(f);
        this.aviso.set(aviso);
        concluir?.();
        this.carregar();
      },
      error: e => this.falha(e, 'Não foi possível salvar. Atualize a página e tente novamente.'),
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

function limpo(p: PedidoContrato): PedidoContrato {
  return { ...p, observacao: p.observacao.trim() };
}
