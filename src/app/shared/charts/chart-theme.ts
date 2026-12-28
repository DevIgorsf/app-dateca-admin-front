import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  ChartOptions,
  ChartType,
  DoughnutController,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Title,
  Tooltip,
} from 'chart.js';
import { provideCharts } from 'ng2-charts';

/**
 * Registra só os controladores que o painel usa (rosca, barras e linha), em vez de
 * `withDefaultRegisterables()`, para não carregar o Chart.js inteiro.
 */
export function provideAppCharts() {
  return provideCharts({
    registerables: [
      DoughnutController, ArcElement,
      BarController, BarElement, CategoryScale, LinearScale,
      LineController, LineElement, PointElement,
      Legend, Title, Tooltip,
    ],
  });
}

/** Lê um token `--app-*` do tema em vigor. */
export function cssToken(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/**
 * O Chart.js desenha em <canvas>, onde o CSS não chega: as cores do tema
 * precisam entrar pelas opções e ser recalculadas a cada troca de tema.
 */
export function themedChartOptions<T extends ChartType>(
  title?: string,
  { axes = false }: { axes?: boolean } = {},
): ChartOptions<T> {
  const text = cssToken('--app-text');
  const muted = cssToken('--app-text-muted');
  const grid = cssToken('--app-border');
  const font = { family: 'Roboto, sans-serif' };
  const axis = { ticks: { color: muted, font, precision: 0 }, grid: { color: grid } };

  return {
    responsive: true,
    maintainAspectRatio: false,
    color: muted,
    font,
    plugins: {
      title: title
        ? { display: true, text: title, color: text, font: { ...font, size: 16, weight: 'normal' } }
        : { display: false },
      legend: { labels: { color: muted, font } },
      tooltip: { titleFont: font, bodyFont: font },
    },
    ...(axes ? { scales: { x: axis, y: { ...axis, beginAtZero: true } } } : {}),
  } as ChartOptions<T>;
}
