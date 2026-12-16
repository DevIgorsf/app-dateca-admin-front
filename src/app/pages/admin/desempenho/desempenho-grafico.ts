import {
  BarController,
  BarElement,
  CategoryScale,
  ChartConfiguration,
  LinearScale,
  Plugin,
  Tooltip,
} from 'chart.js';
import { provideCharts } from 'ng2-charts';
import { TopicoEvolucao } from 'src/app/interfaces/desempenho';
import { AppTheme } from 'src/app/service/theme/theme.service';
import { cssToken } from 'src/app/shared/charts/chart-theme';

export function provideGraficoDesempenho() {
  return provideCharts({ registerables: [BarController, BarElement, CategoryScale, LinearScale, Tooltip] });
}

/** Limite abaixo do qual um tópico é ponto fraco (mesmo valor do backend). */
export const TAXA_REFERENCIA = 70;
export const ALTURA_POR_TOPICO = 32;

// Slot 1 da paleta categórica, com um passo para cada tema; os dois validados contra a superfície do tema.
const SERIE: Record<AppTheme, string> = { light: '#257de0', dark: '#338ced' };

export function porcentagem(taxa: number | null): string {
  return taxa === null ? '—' : `${Math.round(taxa * 100)}%`;
}

/**
 * Barras horizontais ordenadas da menor para a maior taxa: os pontos fracos aparecem no topo.
 * Uma cor só (a identidade está no rótulo do eixo), valor na ponta da barra e linha de referência em 70%.
 */
export function graficoDaTurma(topicos: TopicoEvolucao[], tema: AppTheme): ChartConfiguration<'bar'> {
  const ordenados = [...topicos].sort((a, b) => (a.taxa ?? 0) - (b.taxa ?? 0) || b.total - a.total);
  const texto = cssToken('--app-text');
  const textoSecundario = cssToken('--app-text-muted');
  const grade = cssToken('--app-border');
  const fonte = { family: 'Roboto, sans-serif', size: 12 };

  return {
    type: 'bar',
    data: {
      labels: ordenados.map(t => t.topico),
      datasets: [{
        label: 'Taxa de acerto',
        data: ordenados.map(t => Math.round((t.taxa ?? 0) * 100)),
        backgroundColor: SERIE[tema],
        hoverBackgroundColor: SERIE[tema],
        maxBarThickness: 20,
        borderRadius: { topRight: 4, bottomRight: 4 },
        borderSkipped: 'start',
      }],
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      layout: { padding: { right: 44, top: 18 } },
      plugins: {
        legend: { display: false },
        tooltip: {
          displayColors: false,
          titleFont: fonte,
          bodyFont: fonte,
          callbacks: {
            label: item => {
              const t = ordenados[item.dataIndex];
              return [`${t.acertos} de ${t.total} certas (${porcentagem(t.taxa)})`,
                `${t.alunos} ${t.alunos === 1 ? 'aluno' : 'alunos'}`];
            },
          },
        },
      },
      scales: {
        x: {
          min: 0,
          max: 100,
          border: { display: false },
          grid: { color: grade },
          ticks: { stepSize: 25, color: textoSecundario, font: fonte, callback: valor => `${valor}%` },
        },
        y: {
          border: { color: grade },
          grid: { display: false },
          ticks: { color: texto, font: fonte, autoSkip: false },
        },
      },
    },
    plugins: [rotulosEReferencia(texto, textoSecundario, cssToken('--app-surface'), fonte)],
  };
}

/**
 * Valor na ponta de cada barra e a linha tracejada de referência com nome e número. Cada valor tem um fundo na
 * cor da superfície, para a linha de referência não cortar o texto quando a barra termina perto dela.
 */
function rotulosEReferencia(texto: string, textoSecundario: string, superficie: string,
                            fonte: { family: string; size: number }): Plugin<'bar'> {
  return {
    id: 'rotulosEReferencia',
    afterDatasetsDraw(chart) {
      const { ctx, chartArea, scales } = chart;
      const x = scales['x'].getPixelForValue(TAXA_REFERENCIA);
      ctx.save();
      ctx.strokeStyle = textoSecundario;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(x, chartArea.top);
      ctx.lineTo(x, chartArea.bottom);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = `${fonte.size}px ${fonte.family}`;
      ctx.fillStyle = textoSecundario;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`Referência ${TAXA_REFERENCIA}%`, x, chartArea.top - 4);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const altura = fonte.size + 4;
      chart.getDatasetMeta(0).data.forEach((barra, i) => {
        const rotulo = `${chart.data.datasets[0].data[i]}%`;
        const largura = ctx.measureText(rotulo).width;
        ctx.fillStyle = superficie;
        ctx.fillRect(barra.x + 3, barra.y - altura / 2, largura + 6, altura);
        ctx.fillStyle = texto;
        ctx.fillText(rotulo, barra.x + 6, barra.y);
      });
      ctx.restore();
    },
  };
}
