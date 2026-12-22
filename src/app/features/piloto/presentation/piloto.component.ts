import { DatePipe } from '@angular/common';
import { Component, effect, inject, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PilotoFachada } from '../application/piloto.fachada';
import { FAIXAS_MAXIMAS, faixasValidas, percentual, ROTULO_MAXIMO, rotulosDe } from '../domain/piloto';

@Component({
  selector: 'app-piloto',
  imports: [FormsModule, DatePipe, RouterLink],
  providers: [PilotoFachada],
  templateUrl: './piloto.component.html',
  styleUrl: './piloto.component.scss',
})
export class PilotoComponent {
  readonly piloto = inject(PilotoFachada);
  readonly percentual = percentual;
  readonly faixasValidas = faixasValidas;
  readonly maximo = FAIXAS_MAXIMAS;
  readonly rotuloMaximo = ROTULO_MAXIMO;
  /** Rascunho das faixas, refeito a cada leitura do painel. */
  faixas: string[] = [];

  constructor() {
    effect(() => {
      const p = this.piloto.painel();
      untracked(() => { this.faixas = p ? rotulosDe(p) : []; });
    });
    this.piloto.carregar();
  }

  acrescentar() {
    if (this.faixas.length < FAIXAS_MAXIMAS) this.faixas = [...this.faixas, ''];
  }

  remover(i: number) {
    this.faixas = this.faixas.filter((_, j) => j !== i);
  }
}
