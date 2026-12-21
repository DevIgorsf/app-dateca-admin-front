import { Component, EventEmitter, Input, Output } from '@angular/core';
import { Conferencia } from '../../domain/conferencia';

@Component({
  selector: 'app-conferencia',
  standalone: true,
  templateUrl: './conferencia.component.html',
  styleUrl: './conferencia.component.scss',
})
export class ConferenciaComponent {
  @Input({ required: true }) relatorio!: Conferencia;
  @Input({ required: true }) titulo!: string;
  @Input({ required: true }) imagens!: Record<string, string>;
  @Output() editar = new EventEmitter<number>();
  @Output() carregar = new EventEmitter<void>();
  filtro = 'Todas';
  readonly filtros = ['Todas', 'Pendências', 'Erros', 'Avisos'];
  escolhas = new Map<number, string>();

  get lista() {
    const r = this.relatorio;
    switch (this.filtro) {
      case 'Pendências': return r.pendentes;
      case 'Erros': return r.itens.filter(i => i.erros.length);
      case 'Avisos': return r.itens.filter(i => i.avisos.length);
      default: return r.itens;
    }
  }

  abrir(dialog: HTMLDialogElement) {
    this.escolhas.clear();
    this.carregar.emit();
    dialog.showModal();
    dialog.scrollTop = 0;
  }
}
