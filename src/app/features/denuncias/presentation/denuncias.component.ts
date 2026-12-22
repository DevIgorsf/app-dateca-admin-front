import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DenunciasFachada } from '../application/denuncias.fachada';
import { motivoValido, ProvaDenunciada, SITUACOES } from '../domain/denuncia';

@Component({
  selector: 'app-denuncias',
  imports: [FormsModule, DatePipe, RouterLink],
  providers: [DenunciasFachada],
  templateUrl: './denuncias.component.html',
  styleUrl: './denuncias.component.scss',
})
export class DenunciasComponent {
  readonly denuncias = inject(DenunciasFachada);
  readonly situacoes = SITUACOES;
  readonly motivoValido = motivoValido;
  /** Prova aberta no diálogo de retirada. */
  retirando: ProvaDenunciada | null = null;
  motivo = '';

  constructor() {
    this.denuncias.carregar();
  }

  abrirRetirada(prova: ProvaDenunciada, modal: HTMLDialogElement) {
    this.retirando = prova;
    this.motivo = '';
    modal.showModal();
  }

  retirar(modal: HTMLDialogElement) {
    if (!this.retirando || !motivoValido(this.motivo)) return;
    modal.close();
    this.denuncias.retirar(this.retirando, this.motivo);
  }
}
