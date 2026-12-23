import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AcessoDaContaFachada } from '../application/acesso-da-conta.fachada';
import { Concessao, dataDoCampo, descreverGrupo, descreverVaga, liberaveis, ultimoDia } from '../domain/plano';
import { ConsumoDaContaComponent } from './consumo-da-conta.component';

/** Seção "Plano e acesso" da ficha de Contas e suporte. */
@Component({
  selector: 'app-acesso-da-conta',
  imports: [FormsModule, DatePipe, ConsumoDaContaComponent],
  providers: [AcessoDaContaFachada],
  templateUrl: './acesso-da-conta.component.html',
  styleUrl: './acesso-da-conta.component.scss',
})
export class AcessoDaContaComponent {
  readonly conta = input.required<number>();
  readonly acesso = inject(AcessoDaContaFachada);
  readonly ultimoDia = ultimoDia;
  readonly vaga = descreverVaga;
  readonly descreverGrupo = descreverGrupo;
  readonly opcoes = computed(() => {
    const d = this.acesso.diagnostico();
    return d ? liberaveis(this.acesso.planos(), d.publico) : [];
  });
  readonly hoje = dataDoCampo(new Date());
  readonly limiteDoPrazo = dataDoCampo(new Date(Date.now() + 730 * 86400000));
  readonly nomes: Record<string, string> = {
    VIGENTE: 'Vigente', AGENDADA: 'Agendada', ENCERRADA: 'Encerrada', REVOGADA: 'Revogada',
    LEGADO: 'Transição', MANUAL: 'Liberação manual', LIBERAR: 'Liberação', REVOGAR: 'Revogação',
    GRUPO_ENTRAR: 'Entrada no grupo', GRUPO_SAIR: 'Saída do grupo', GRUPO_REMOVER: 'Remoção do grupo', GRUPO_CODIGO: 'Novo código do grupo',
  };
  plano: number | null = null;
  ate = dataDoCampo(new Date(Date.now() + 30 * 86400000));
  motivo = '';
  revogando: Concessao | null = null;
  motivoRevogacao = '';

  constructor() {
    effect(() => {
      const conta = this.conta();
      untracked(() => {
        this.plano = null;
        this.motivo = '';
        this.acesso.carregar(conta);
      });
    });
  }

  liberavel(): boolean {
    return !!this.plano && !!this.ate && this.ate >= this.hoje && !!this.motivo.trim() && this.motivo.length <= 300;
  }

  liberar() {
    if (!this.liberavel()) return;
    this.acesso.liberar(this.plano!, this.ate, this.motivo).subscribe(ok => {
      if (ok) {
        this.plano = null;
        this.motivo = '';
      }
    });
  }

  confirmarRevogacao(c: Concessao, modal: HTMLDialogElement) {
    this.revogando = c;
    this.motivoRevogacao = '';
    this.acesso.erro.set('');
    modal.showModal();
  }

  revogar(modal: HTMLDialogElement) {
    if (!this.revogando || !this.motivoRevogacao.trim()) return;
    this.acesso.revogar(this.revogando.id, this.motivoRevogacao).subscribe(ok => { if (ok) modal.close(); });
  }
}
