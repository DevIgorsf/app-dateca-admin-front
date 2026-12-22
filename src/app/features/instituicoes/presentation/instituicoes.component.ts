import { DatePipe } from '@angular/common';
import { Component, effect, inject, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InstituicoesFachada } from '../application/instituicoes.fachada';
import { PessoasFachada } from '../application/pessoas.fachada';
import { origemDaAdministracao } from '../domain/pessoas';
import { PessoasInstituicaoComponent } from './pessoas-instituicao.component';
import {
  ACOES, cnpjValido, Contrato, contratoValido, dia, formatarCnpj, novoPedido, pedidoDe, PedidoContrato, SITUACAO_CONTRATO,
  nomesDosSegmentos, SituacaoInstituicao, VAGAS_MAXIMAS, vagas,
} from '../domain/instituicao';

@Component({
  selector: 'app-instituicoes',
  imports: [FormsModule, DatePipe, PessoasInstituicaoComponent],
  providers: [InstituicoesFachada, PessoasFachada],
  templateUrl: './instituicoes.component.html',
  styleUrl: './instituicoes.component.scss',
})
export class InstituicoesComponent {
  readonly instituicoes = inject(InstituicoesFachada);
  private readonly pessoas = inject(PessoasFachada);
  readonly situacoes = SITUACAO_CONTRATO;
  readonly acoes = ACOES;
  readonly cnpj = formatarCnpj;
  readonly cnpjValido = cnpjValido;
  readonly contratoValido = contratoValido;
  readonly dia = dia;
  readonly vagas = vagas;
  readonly nomes = nomesDosSegmentos;
  readonly maximo = VAGAS_MAXIMAS;
  novoNome = '';
  novoDocumento = '';
  dados = { nome: '', documento: '', situacao: 'ATIVA' as SituacaoInstituicao };
  /** Contrato no diálogo: null para um novo. */
  editando: Contrato | null = null;
  pedido: PedidoContrato = novoPedido(new Date(), []);
  encerrando: Contrato | null = null;
  motivo = '';

  constructor() {
    effect(() => {
      const f = this.instituicoes.ficha();
      untracked(() => {
        if (f) this.dados = { nome: f.instituicao.nome, documento: formatarCnpj(f.instituicao.documento), situacao: f.instituicao.situacao };
      });
    });
    effect(() => {
      // A cada ficha nova, inclusive depois de alterar o contrato, as vagas são relidas.
      const id = this.instituicoes.ficha()?.instituicao.id;
      untracked(() => { if (id) this.pessoas.carregar(origemDaAdministracao(id)); });
    });
    this.instituicoes.carregar();
  }

  criar(modal: HTMLDialogElement) {
    this.instituicoes.criar(this.novoNome, this.novoDocumento, () => {
      modal.close();
      this.novoNome = '';
      this.novoDocumento = '';
    });
  }

  abrirContrato(modal: HTMLDialogElement, contrato: Contrato | null) {
    this.editando = contrato;
    this.pedido = contrato ? pedidoDe(contrato) : novoPedido(new Date(), this.instituicoes.segmentos());
    this.instituicoes.erro.set('');
    modal.showModal();
  }

  alternarSegmento(id: number, incluir: boolean) {
    this.pedido.segmentos = incluir ? [...new Set([...this.pedido.segmentos, id])] : this.pedido.segmentos.filter(s => s !== id);
  }

  salvarContrato(modal: HTMLDialogElement) {
    const fechar = () => modal.close();
    if (this.editando) this.instituicoes.editarContrato(this.editando.id, this.pedido, fechar);
    else this.instituicoes.contratar(this.pedido, fechar);
  }

  abrirEncerramento(modal: HTMLDialogElement, contrato: Contrato) {
    this.encerrando = contrato;
    this.motivo = '';
    this.instituicoes.erro.set('');
    modal.showModal();
  }

  encerrar(modal: HTMLDialogElement) {
    if (this.encerrando) this.instituicoes.encerrar(this.encerrando.id, this.motivo, () => modal.close());
  }
}
