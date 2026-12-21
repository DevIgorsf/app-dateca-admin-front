import { Component, inject, input, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SegmentoDaProvaFachada } from '../application/segmento-da-prova.fachada';

@Component({
  selector: 'app-segmento-da-prova',
  imports: [FormsModule],
  providers: [SegmentoDaProvaFachada],
  templateUrl: './segmento-da-prova.component.html',
  styleUrl: './segmento-da-prova.component.scss',
})
export class SegmentoDaProvaComponent implements OnInit {
  readonly provaId = input.required<string>();
  readonly segmentoId = input.required<number>();
  readonly questoes = input.required<number>();
  /** Falso nas versões anteriores, que acompanham a atual. */
  readonly editavel = input(true);
  readonly segmento = inject(SegmentoDaProvaFachada);
  destino: number | null = null;

  ngOnInit() {
    this.segmento.carregar(this.segmentoId());
  }

  abrir(modal: HTMLDialogElement) {
    this.destino = null;
    this.segmento.erro.set('');
    modal.showModal();
  }

  confirmar(modal: HTMLDialogElement) {
    if (this.destino) this.segmento.mudar(this.provaId(), this.destino, () => modal.close());
  }
}
