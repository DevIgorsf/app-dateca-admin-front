import { DatePipe } from '@angular/common';
import { Component, inject, input, OnInit } from '@angular/core';
import { GabaritoConferidoFachada } from '../application/gabarito-conferido.fachada';

@Component({
  selector: 'app-gabarito-conferido',
  imports: [DatePipe],
  providers: [GabaritoConferidoFachada],
  template: `
    @if (gabarito.estado(); as e) {
      <span>{{ e.conferido ? 'Conferido' : 'Não conferido' }}
        @if (e.conferido && e.em) { <small>em {{ e.em | date:'dd/MM/yyyy' }} por ADMIN #{{ e.autor }}</small> }</span>
      @if (editavel()) {
        <button type="button" class="btn btn-link" [disabled]="gabarito.ocupado()" (click)="gabarito.marcar(provaId(), !e.conferido)">
          {{ e.conferido ? 'Desfazer' : 'Marcar como conferido' }}</button>
      }
    } @else if (!gabarito.erro()) { <span>…</span> }
    @if (gabarito.erro()) { <small role="alert">{{ gabarito.erro() }}</small> }
  `,
  styles: ':host > .btn-link { padding:0 .4rem; vertical-align:baseline } small { opacity:.85; margin-left:.25rem }',
})
export class GabaritoConferidoComponent implements OnInit {
  readonly provaId = input.required<string>();
  /** Falso nas versões anteriores: a conferência vale para a versão atual. */
  readonly editavel = input(true);
  readonly gabarito = inject(GabaritoConferidoFachada);

  ngOnInit() {
    this.gabarito.carregar(this.provaId());
  }
}
