import { relatorio as planilha } from 'src/app/shared/exportacao/dados';
import { ExportarComponent } from 'src/app/shared/exportacao/exportar.component';
import { baixar } from 'src/app/shared/exportacao/planilha';
import { gerarPdf } from 'src/app/shared/exportacao/prova-pdf';
import { DecimalPipe, NgClass } from '@angular/common';
import { BaseChartDirective } from 'ng2-charts';
import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ChartConfiguration } from 'chart.js';
import { Observable, firstValueFrom, catchError, map, of, startWith, switchMap } from 'rxjs';
import { ProvaRelatorio, ProvaRelatorioQuestao } from 'src/app/interfaces/prova';
import { ProvaService } from 'src/app/service/prova/prova.service';
import { ThemeService } from 'src/app/service/theme/theme.service';
import { cssToken, themedChartOptions } from 'src/app/shared/charts/chart-theme';

type EstadoRelatorio =
  | { status: 'carregando' }
  | { status: 'erro' }
  | { status: 'ok'; relatorio: ProvaRelatorio };

export interface Rotulo {
  texto: string;
  icone: string;
  tom: 'bom' | 'atencao' | 'critico' | 'neutro';
  dica: string;
}

@Component({
  selector: 'app-prova-relatorio',
  templateUrl: './prova-relatorio.component.html',
  styleUrls: ['./prova-relatorio.component.scss'],
  imports: [ExportarComponent, BaseChartDirective, DecimalPipe, NgClass],
})
export class ProvaRelatorioComponent {
  readonly exportar = () => planilha(this.relatorio()!);

  readonly gerando = signal(false);
  readonly falhaPdf = signal(false);

  async pdf() {
    const id = this.provaId();
    this.gerando.set(true);
    this.falhaPdf.set(false);
    try {
      const prova = await firstValueFrom(this.service.getImpressao(id));
      baixar(await gerarPdf(prova), 'prova-' + id + '.pdf');
    } catch {
      this.falhaPdf.set(true);
    } finally {
      this.gerando.set(false);
    }
  }

  readonly provaId = input.required<string>();

  private readonly service = inject(ProvaService);
  private readonly theme = inject(ThemeService);

  private readonly estado = toSignal(
    toObservable(this.provaId).pipe(
      switchMap((id): Observable<EstadoRelatorio> => this.service.getRelatorio(id).pipe(
        map(relatorio => ({ status: 'ok' as const, relatorio })),
        catchError(() => of<EstadoRelatorio>({ status: 'erro' })),
        startWith<EstadoRelatorio>({ status: 'carregando' }),
      )),
    ),
    { initialValue: { status: 'carregando' } as EstadoRelatorio },
  );

  readonly carregando = computed(() => this.estado().status === 'carregando');
  readonly erro = computed(() => this.estado().status === 'erro');
  readonly relatorio = computed(() => {
    const estado = this.estado();
    return estado.status === 'ok' ? estado.relatorio : undefined;
  });

  /** Questões com pior taxa de acerto primeiro: são as que pedem revisão em aula. */
  readonly questoesPorDificuldade = computed(() =>
    [...(this.relatorio()?.questoes ?? [])].sort((a, b) => (a.taxaAcerto ?? 1) - (b.taxaAcerto ?? 1)));

  // Os gráficos leem o tema para recalcular as cores do <canvas>.
  readonly graficoDistribuicao = computed<ChartConfiguration<'bar'> | null>(() => {
    this.theme.theme();
    const relatorio = this.relatorio();
    if (!relatorio?.participantes) {
      return null;
    }
    const base = themedChartOptions<'bar'>(undefined, { axes: true });
    return {
      type: 'bar',
      data: {
        labels: relatorio.distribuicaoAcertos.map(f => String(f.acertos)),
        datasets: [{
          label: 'Alunos',
          data: relatorio.distribuicaoAcertos.map(f => f.alunos),
          ...this.estiloBarra(),
        }],
      },
      options: {
        ...base,
        plugins: {
          ...base.plugins,
          legend: { display: false },
          tooltip: {
            ...base.plugins?.tooltip,
            callbacks: {
              title: itens => `${itens[0].label} de ${relatorio.totalQuestoes} acertos`,
              label: item => `${item.parsed.y} ${item.parsed.y === 1 ? 'aluno' : 'alunos'}`,
            },
          },
        },
        scales: {
          x: { ...base.scales?.['x'], title: { display: true, text: 'Questões acertadas', color: cssToken('--app-text-muted') } },
          y: { ...base.scales?.['y'], title: { display: true, text: 'Alunos', color: cssToken('--app-text-muted') } },
        },
      },
    };
  });

  readonly graficoQuestoes = computed<ChartConfiguration<'bar'> | null>(() => {
    this.theme.theme();
    const relatorio = this.relatorio();
    if (!relatorio?.participantes || !relatorio.questoes.length) {
      return null;
    }
    const base = themedChartOptions<'bar'>(undefined, { axes: true });
    return {
      type: 'bar',
      data: {
        labels: relatorio.questoes.map(q => `Q${q.numero}`),
        datasets: [{
          label: 'Taxa de acerto',
          data: relatorio.questoes.map(q => Math.round((q.taxaAcerto ?? 0) * 100)),
          ...this.estiloBarra(),
        }],
      },
      options: {
        ...base,
        plugins: {
          ...base.plugins,
          legend: { display: false },
          tooltip: {
            ...base.plugins?.tooltip,
            callbacks: {
              title: itens => `Questão ${relatorio.questoes[itens[0].dataIndex].numero}`,
              label: item => {
                const q = relatorio.questoes[item.dataIndex];
                return [`${item.parsed.y}% de acerto`, `${q.acertos} acertos · ${q.erros} erros · ${q.emBranco} em branco`];
              },
            },
          },
        },
        scales: {
          x: base.scales?.['x'],
          y: {
            ...base.scales?.['y'],
            max: 100,
            ticks: { ...base.scales?.['y']?.ticks, callback: valor => `${valor}%` },
          },
        },
      },
    };
  });

  percentual(fracao: number | null): string {
    return fracao == null ? '—' : `${Math.round(fracao * 100)}%`;
  }

  /** Faixas usuais da Teoria Clássica dos Testes para a dificuldade do item. */
  dificuldade(questao: ProvaRelatorioQuestao): Rotulo | null {
    if (questao.taxaAcerto == null) {
      return null;
    }
    if (questao.taxaAcerto >= 0.7) {
      return { texto: 'Fácil', icone: 'bi-emoji-smile', tom: 'neutro', dica: '70% ou mais acertaram.' };
    }
    if (questao.taxaAcerto >= 0.3) {
      return { texto: 'Média', icone: 'bi-dash-circle', tom: 'neutro', dica: 'Entre 30% e 70% acertaram.' };
    }
    return { texto: 'Difícil', icone: 'bi-exclamation-circle', tom: 'atencao', dica: 'Menos de 30% acertaram. Vale revisar o conteúdo.' };
  }

  /** Faixas de Ebel para o índice de discriminação. */
  discriminacao(questao: ProvaRelatorioQuestao): Rotulo | null {
    const d = questao.indiceDiscriminacao;
    if (d == null) {
      return null;
    }
    if (d < 0) {
      return { texto: 'Negativa', icone: 'bi-x-octagon', tom: 'critico', dica: 'Os alunos com menor nota acertaram mais. Confira o gabarito e o enunciado.' };
    }
    if (d < 0.2) {
      return { texto: 'Fraca', icone: 'bi-exclamation-triangle', tom: 'atencao', dica: 'A questão quase não separa quem domina o conteúdo. Considere reformular.' };
    }
    if (d < 0.3) {
      return { texto: 'Regular', icone: 'bi-dash-circle', tom: 'neutro', dica: 'Discrimina razoavelmente; pode melhorar.' };
    }
    return { texto: 'Boa', icone: 'bi-check-circle', tom: 'bom', dica: 'Separa bem os alunos que dominam o conteúdo.' };
  }

  marcacoesDoDistrator(questao: ProvaRelatorioQuestao): number {
    return questao.alternativas.find(a => a.letra === questao.distratorMaisMarcado)?.marcacoes ?? 0;
  }

  private estiloBarra() {
    return {
      backgroundColor: cssToken('--app-brand'),
      hoverBackgroundColor: cssToken('--app-brand-strong'),
      borderRadius: { topLeft: 4, topRight: 4 },
      borderSkipped: 'bottom' as const,
      maxBarThickness: 28,
    };
  }
}
