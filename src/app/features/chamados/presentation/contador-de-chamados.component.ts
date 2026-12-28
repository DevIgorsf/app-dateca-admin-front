import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { ContagemDeChamadosFachada } from '../application/contagem-de-chamados.fachada';

/** Número de chamados abertos ao lado do item do menu. */
@Component({
  selector: 'app-contador-de-chamados',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (contagem.abertos(); as total) {
      <span class="contador" aria-hidden="true">{{ total > 99 ? '99+' : total }}</span>
      <span class="visually-hidden">, {{ total }} {{ total === 1 ? 'aberto' : 'abertos' }}</span>
    }`,
  styles: `
    .contador { display: inline-block; min-width: 20px; padding: 0 5px; border-radius: 999px; background: var(--app-danger, #dc3545);
      color: #fff; font-size: .6875rem; font-weight: 700; line-height: 20px; text-align: center; }
  `,
})
export class ContadorDeChamadosComponent {
  readonly contagem = inject(ContagemDeChamadosFachada);

  constructor() {
    const consulta = this.contagem.acompanhar();
    inject(DestroyRef).onDestroy(() => consulta.unsubscribe());
  }
}
