import { Component, inject } from '@angular/core';
import { MeuPlanoFachada } from '../application/meu-plano.fachada';
import { descreverVaga } from '../domain/plano';
import { ConsumoDaContaComponent } from './consumo-da-conta.component';

/** Plano e consumo do professor. */
@Component({
  selector: 'app-meu-plano',
  imports: [ConsumoDaContaComponent],
  providers: [MeuPlanoFachada],
  template: `
    <div class="app-page">
      <h1 class="app-page__title">Meu plano</h1>
      <p class="app-page__subtitle">O que o seu plano inclui e quanto você já usou no período.</p>
      @if (plano.carregando()) { <p role="status">Consultando…</p> }
      @if (plano.erro()) { <p role="alert">{{ plano.erro() }}</p> }
      @if (plano.diagnostico(); as d) {
        <section>
          @for (c of d.concessoes; track c.id) {
            @if (c.situacao === 'VIGENTE') {
              <p><strong>{{ c.nomePlano }}</strong> · {{ c.tipo === 'LEGADO' ? 'conta anterior aos planos, sem prazo' : 'liberado pela administração' }}</p>
            }
          }
          @if (d.instituicao; as v) { <p>{{ vaga(v) }}</p> }
          <app-consumo-da-conta [diagnostico]="d" [explicacao]="false" />
          <p>Provas aplicadas, resultados e dados anteriores continuam disponíveis em qualquer plano.</p>
        </section>
      }
    </div>
  `,
  styles: `section { margin-top:1.25rem; padding:1.25rem; border:1px solid #8999b544; border-radius:14px; max-width:56rem }`,
})
export class MeuPlanoComponent {
  readonly plano = inject(MeuPlanoFachada);
  readonly vaga = descreverVaga;

  constructor() {
    this.plano.carregar();
  }
}
