import { DatePipe } from '@angular/common';
import { Component, effect, inject, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CoberturaFachada } from '../application/cobertura.fachada';
import { AREAS_MAXIMAS, Meta, META_MAXIMA, metasValidas, parte, progresso } from '../domain/cobertura';

@Component({
  selector: 'app-cobertura',
  imports: [FormsModule, DatePipe],
  providers: [CoberturaFachada],
  templateUrl: './cobertura.component.html',
  styleUrl: './cobertura.component.scss',
})
export class CoberturaComponent {
  readonly cobertura = inject(CoberturaFachada);
  readonly progresso = progresso;
  readonly parte = parte;
  readonly metasValidas = metasValidas;
  readonly maximo = META_MAXIMA;
  readonly areasMaximas = AREAS_MAXIMAS;
  /** Rascunho das metas, refeito a cada leitura. */
  edicao: Meta[] = [];

  constructor() {
    effect(() => {
      const metas = this.cobertura.metas();
      untracked(() => { this.edicao = metas.map(m => ({ ...m })); });
    });
    this.cobertura.carregar();
  }

  acrescentar() {
    if (this.edicao.length < AREAS_MAXIMAS) this.edicao = [...this.edicao, { area: '', minimo: 200 }];
  }

  remover(i: number) {
    this.edicao = this.edicao.filter((_, j) => j !== i);
  }

  descartar() {
    this.edicao = this.cobertura.metas().map(m => ({ ...m }));
  }
}
