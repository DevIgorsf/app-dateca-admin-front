import { DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { descreverConsumo, descreverLimite, Diagnostico, explicar, renovacao } from '../domain/plano';

/** Limites, uso no período e segmentos de uma conta, com a origem de cada direito. */
@Component({
  selector: 'app-consumo-da-conta',
  imports: [DatePipe],
  template: `
    @let d = diagnostico();
    @if (d.observacao) {
      <p class="observacao">Os limites estão em observação: o uso é medido, mas nenhuma operação é bloqueada.</p>
    }
    <table class="table">
      <thead><tr><th scope="col">Recurso</th><th scope="col">Uso no período</th><th scope="col">Limite</th>
        @if (explicacao()) { <th scope="col">Por quê</th> }</tr></thead>
      <tbody>
        @for (r of d.recursos; track r.recurso) {
          <tr [class.excedido]="r.excedido">
            <th scope="row">{{ r.rotulo }}</th>
            <td>{{ consumo(r) }}
              <small>{{ r.renovaEm ? 'Renova em ' + (r.renovaEm | date:'dd/MM/yyyy':'America/Sao_Paulo') : renovacao(r.janela) }}</small>
              @if (r.excedido) { <small class="alerta">Acima do limite</small> }
            </td>
            <td>{{ limite(r.modo, r.limite, r.janela) }}</td>
            @if (explicacao()) { <td>{{ explicar(r) }}</td> }
          </tr>
        }
      </tbody>
    </table>
    <h4>Segmentos do banco</h4>
    @for (s of d.segmentos; track s.id) {
      <p><strong>{{ s.nome }}</strong>
        @if (explicacao()) { <small>Por {{ origens(s.origens) }}</small> }
      </p>
    } @empty {
      <p>Nenhum segmento incluído nos planos desta conta.</p>
    }
  `,
  styles: `
    table { margin:.5rem 0 1rem }
    th, td { vertical-align:top }
    small { display:block; opacity:.8 }
    .alerta, .excedido th { color:var(--app-danger, #df515c); font-weight:600; opacity:1 }
    .observacao { padding:.6rem .8rem; border-radius:8px; background:#498ef81c }
    h4 { font-size:.95rem; font-weight:600; margin-top:1rem }
  `,
})
export class ConsumoDaContaComponent {
  readonly diagnostico = input.required<Diagnostico>();
  readonly explicacao = input(true);
  readonly consumo = descreverConsumo;
  readonly limite = descreverLimite;
  readonly explicar = explicar;
  readonly renovacao = renovacao;

  origens(lista: { nome: string; tipo: string }[]): string {
    const nomes: Record<string, string> = { GRATUITO: 'gratuito', LEGADO: 'transição', MANUAL: 'liberação', INSTITUICAO: 'vaga', GRUPO: 'grupo' };
    return lista.map(o => `${o.nome} (${nomes[o.tipo]})`).join(', ');
  }
}
