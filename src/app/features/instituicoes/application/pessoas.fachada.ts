import type { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { emailValido, Origem, PapelNaInstituicao, Pessoas } from '../domain/pessoas';
import { PessoasCliente } from '../infrastructure/pessoas.cliente';

/** Participantes e convites de uma instituição, pela administração ou pelo gestor. Fornecida pela tela. */
@Injectable()
export class PessoasFachada {
  private readonly cliente = inject(PessoasCliente);
  private origem: Origem | null = null;
  readonly pessoas = signal<Pessoas | null>(null);
  readonly ocupado = signal(false);
  readonly aviso = signal('');
  readonly erro = signal('');
  /** 403 do gestor sem instituição. */
  readonly semAcesso = signal('');

  carregar(origem: Origem) {
    this.origem = origem;
    this.pessoas.set(null);
    this.limpar();
    this.ocupado.set(true);
    this.cliente.pessoas(origem).subscribe({
      next: p => { this.pessoas.set(p); this.ocupado.set(false); },
      error: (e: HttpErrorResponse) => {
        this.ocupado.set(false);
        if (e.status === 403 && e.error?.message) this.semAcesso.set(e.error.message);
        else this.erro.set('Não foi possível consultar as pessoas da instituição.');
      },
    });
  }

  convidar(email: string, papel: PapelNaInstituicao, concluir: () => void) {
    const o = this.origem;
    if (o && emailValido(email)) {
      this.gravar(this.cliente.convidar(o, email.trim(), papel), `Convite enviado para ${email.trim().toLowerCase()}. Ele vale por 7 dias.`, concluir);
    }
  }

  cancelar(convite: number) {
    if (this.origem) this.gravar(this.cliente.cancelar(this.origem, convite), 'Convite cancelado. A vaga foi liberada.');
  }

  remover(membro: number, concluir: () => void) {
    if (this.origem) this.gravar(this.cliente.remover(this.origem, membro), 'Pessoa removida da instituição. A vaga foi liberada.', concluir);
  }

  private gravar(pedido: Observable<Pessoas>, aviso: string, concluir?: () => void) {
    if (this.ocupado()) return;
    this.limpar();
    this.ocupado.set(true);
    pedido.subscribe({
      next: p => {
        this.pessoas.set(p);
        this.aviso.set(aviso);
        this.ocupado.set(false);
        concluir?.();
      },
      error: (e: HttpErrorResponse) => {
        this.ocupado.set(false);
        const conhecido = (e.status === 409 || e.status === 502) && e.error?.message;
        this.erro.set(conhecido ? e.error.message : 'Não foi possível salvar. Atualize a página e tente novamente.');
      },
    });
  }

  private limpar() {
    this.aviso.set('');
    this.erro.set('');
    this.semAcesso.set('');
  }
}
