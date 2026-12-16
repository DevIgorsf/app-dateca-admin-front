import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { BaseChartDirective } from 'ng2-charts';
import { Evolucao, ProvaFiltro, Tendencia } from 'src/app/interfaces/desempenho';
import { DesempenhoService } from 'src/app/service/desempenho/desempenho.service';
import { ThemeService } from 'src/app/service/theme/theme.service';
import {
  ALTURA_POR_TOPICO,
  graficoDaTurma,
  porcentagem,
  provideGraficoDesempenho,
  TAXA_REFERENCIA,
} from './desempenho-grafico';

const TENDENCIAS: Record<Tendencia, { icone: string; rotulo: string }> = {
  SUBINDO: { icone: 'bi-graph-up-arrow', rotulo: 'Subindo' },
  ESTAVEL: { icone: 'bi-arrow-right', rotulo: 'Estável' },
  CAINDO: { icone: 'bi-graph-down-arrow', rotulo: 'Caindo' },
  INSUFICIENTE: { icone: 'bi-three-dots', rotulo: 'Poucos dados' },
};

/** Desempenho por tópico de todos os alunos; professores veem só as provas que importaram. */
@Component({
  selector: 'app-desempenho-turma',
  imports: [BaseChartDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [provideGraficoDesempenho()],
  templateUrl: './desempenho-turma.component.html',
  styleUrl: './desempenho-turma.component.scss',
})
export class DesempenhoTurmaComponent {
  private readonly service = inject(DesempenhoService);
  private readonly theme = inject(ThemeService);

  readonly periodos = [4, 8, 12, 26, 52];
  readonly referencia = TAXA_REFERENCIA;
  readonly semanas = signal(12);
  readonly provaId = signal<string | null>(null);
  readonly provas = signal<ProvaFiltro[]>([]);
  readonly evolucao = signal<Evolucao | null>(null);
  readonly carregando = signal(true);
  readonly erro = signal(false);

  /** Lê o tema para redesenhar com as cores certas quando ele muda. */
  readonly grafico = computed(() => {
    const topicos = this.evolucao()?.topicos ?? [];
    return topicos.length ? graficoDaTurma(topicos, this.theme.theme()) : null;
  });
  readonly alturaGrafico = computed(() => (this.evolucao()?.topicos.length ?? 0) * ALTURA_POR_TOPICO + 56);

  readonly porcentagem = porcentagem;

  constructor() {
    this.service.provas().subscribe({ next: provas => this.provas.set(provas) });
    this.carregar();
  }

  filtrarProva(valor: string): void {
    this.provaId.set(valor || null);
    this.carregar();
  }

  mudarPeriodo(valor: string): void {
    this.semanas.set(Number(valor));
    this.carregar();
  }

  tendencia(valor: Tendencia) {
    return TENDENCIAS[valor];
  }

  carregar(): void {
    this.carregando.set(true);
    this.erro.set(false);
    this.service.topicos(this.semanas(), this.provaId()).subscribe({
      next: evolucao => {
        this.evolucao.set(evolucao);
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set(true);
        this.carregando.set(false);
      },
    });
  }
}
