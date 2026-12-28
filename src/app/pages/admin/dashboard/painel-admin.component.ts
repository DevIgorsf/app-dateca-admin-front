import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ChartConfiguration } from 'chart.js';
import { Observable, Subject, catchError, map, of, switchMap } from 'rxjs';
import { environment } from 'src/environments/environment';
import { CoberturaCliente } from 'src/app/features/cobertura/infrastructure/cobertura.cliente';
import { Area, Cobertura, SegmentoDoBanco, progresso } from 'src/app/features/cobertura/domain/cobertura';
import { PilotoCliente } from 'src/app/features/piloto/infrastructure/piloto.cliente';
import { Painel as PainelDoPiloto } from 'src/app/features/piloto/domain/piloto';
import { ThemeService } from 'src/app/service/theme/theme.service';
import { cssToken, themedChartOptions } from 'src/app/shared/charts/chart-theme';

const API = environment.ApiUrl;

// ---- Contratos da API --------------------------------------------------------------------------

export interface Comparacao { atual: number; anterior: number | null }
export interface PlanoLiberado { id: number; nome: string; grupo: boolean; contas: number }
export interface DiaDeUso { dia: string; respondidas: number; acertos: number }

export interface Resumo {
  calculadoEm: string;
  dias: number;
  pendencias: {
    denuncias: number; leads: number; importacoes: number; gabaritos: number;
    convitesPendentes: number; convitesVencidos: number;
  } | null;
  uso: {
    inicio: string; fim: string;
    alunosAtivos: Comparacao; novasContas: Comparacao | null;
    planos: { contas: Comparacao; porPlano: PlanoLiberado[]; grupos: number; membrosDeGrupo: number };
    professoresAtivos: Comparacao; instituicoes: Comparacao; serie: DiaDeUso[];
  } | null;
  conteudo: { provasOficiais: number; provasDeUsuarios: number; questoesDoBanco: number; questoesDeUsuarios: number } | null;
}

interface LinhaDaOperacao {
  nome: string; inicios: number; sucessos: number; falhas: number; rejeicoes: number; abandonos: number; p95: number | null;
}
export interface PainelDaOperacao {
  coleta: string;
  desde: string;
  fila: number | null;
  ultimaTarefa: string | null;
  aplicacoes: { app: string; versao: string | null; ultima: string | null; parcial: boolean; linhas: LinhaDaOperacao[] }[];
  sondas: { app: string; data: string; falhasSeguidas: number }[];
}

// ---- Regras de apresentação (exportadas para os testes) ----------------------------------------

export type Periodo = 7 | 30;
export const PERIODOS: Periodo[] = [7, 30];
/** Fila com tarefa e nenhuma concluída neste intervalo é tratada como parada. */
export const FILA_PARADA_MS = 15 * 60_000;
/** Mesma janela do painel da operação: uma sonda mais antiga já não reflete o estado atual. */
const SONDA_RECENTE_MS = 11 * 60_000;
const UM_DIA_MS = 24 * 60 * 60_000;

const numero = new Intl.NumberFormat('pt-BR');
export const fmt = (n: number) => numero.format(n);

/** "1 denúncia" / "3 denúncias", com o número formatado. */
export const plural = (n: number, um: string, varios: string) => `${fmt(n)} ${n === 1 ? um : varios}`;

export interface Variacao {
  direcao: 'alta' | 'queda' | 'estavel' | 'sem-base';
  /** Texto completo, lido também por leitores de tela: a cor nunca é a única pista. */
  texto: string;
  icone: string;
}

export function variacao(c: Comparacao | null | undefined, dias: number): Variacao {
  const referencia = `em relação aos ${dias} dias anteriores`;
  if (!c || c.anterior === null) {
    return { direcao: 'sem-base', texto: 'Sem histórico para comparar', icone: 'bi-dash-circle' };
  }
  if (c.atual === c.anterior) return { direcao: 'estavel', texto: `= Sem variação ${referencia}`, icone: 'bi-dash' };
  if (c.anterior === 0) {
    return { direcao: 'alta', texto: `▲ ${fmt(c.atual)} a mais ${referencia}, que teve 0`, icone: 'bi-arrow-up-right' };
  }
  const pct = Math.round(Math.abs(c.atual - c.anterior) / c.anterior * 100);
  return c.atual > c.anterior
    ? { direcao: 'alta', texto: `▲ ${pct}% ${referencia}`, icone: 'bi-arrow-up-right' }
    : { direcao: 'queda', texto: `▼ ${pct}% ${referencia}`, icone: 'bi-arrow-down-right' };
}

export interface Pendencia {
  id: string;
  /** Nulo quando a fonte do item não respondeu. */
  numero: number | null;
  frase: string;
  link: string;
  destino: string;
  icone: string;
}

export interface Alerta { app: string; texto: string }

/** Sondas com falhas seguidas e fila de importação parada, a partir do painel da operação. */
export function alertasDaOperacao(p: PainelDaOperacao): string[] {
  const coleta = Date.parse(p.coleta);
  const alertas = p.sondas
    .filter(s => s.falhasSeguidas > 0 && coleta - Date.parse(s.data) < SONDA_RECENTE_MS)
    .map(s => `Sonda ${nomeDoApp(s.app)} com ${plural(s.falhasSeguidas, 'falha seguida', 'falhas seguidas')}`);
  if (filaParada(p)) {
    alertas.push(`Fila de importação parada com ${plural(p.fila ?? 0, 'tarefa', 'tarefas')}`);
  }
  return alertas;
}

export function filaParada(p: PainelDaOperacao): boolean {
  if (!p.fila) return false;
  const referencia = Date.parse(p.ultimaTarefa ?? p.desde);
  return Date.parse(p.coleta) - referencia > FILA_PARADA_MS;
}

const NOMES_DOS_APPS: Record<string, string> = { PROFESSOR: 'do painel', ALUNO: 'do app do aluno', API: 'da API', COBRANCA: 'da cobrança' };
const nomeDoApp = (app: string) => NOMES_DOS_APPS[app] ?? app;
const ROTULOS_DOS_APPS: Record<string, string> = { PROFESSOR: 'Painel', ALUNO: 'App do aluno', API: 'API', COBRANCA: 'Cobrança' };

/** Estado de uma seção do painel: cada uma carrega e falha sozinha. */
class Secao<T> {
  readonly dados = signal<T | null>(null);
  readonly erro = signal(false);
  readonly carregando = signal(false);
  private readonly pedidos = new Subject<() => Observable<T>>();

  constructor(destroy: DestroyRef, aoConcluir: () => void) {
    this.pedidos.pipe(
      switchMap(buscar => buscar().pipe(
        map(dados => ({ ok: true as const, dados })),
        catchError(() => of({ ok: false as const })),
      )),
      takeUntilDestroyed(destroy),
    ).subscribe(r => {
      this.carregando.set(false);
      this.erro.set(!r.ok);
      this.dados.set(r.ok ? r.dados : null);
      aoConcluir();
    });
  }

  carregar(buscar: () => Observable<T>) {
    this.carregando.set(true);
    this.pedidos.next(buscar);
  }
}

/**
 * Painel da administração: o que pede ação, o uso da plataforma, a saúde do banco e do sistema.
 * Os perfis de aluno e professor da administração ficam fora dos números (calculados na API).
 */
@Component({
  selector: 'app-painel-admin',
  templateUrl: './painel-admin.component.html',
  styleUrls: ['./painel-admin.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class PainelAdminComponent {
  private readonly http = inject(HttpClient);
  private readonly cobertura = inject(CoberturaCliente);
  private readonly piloto = inject(PilotoCliente);
  private readonly theme = inject(ThemeService);
  private readonly destroy = inject(DestroyRef);

  readonly periodos = PERIODOS;
  readonly periodo = signal<Periodo>(7);
  readonly segmento = signal<number | null>(null);
  readonly atualizadoEm = signal<Date | null>(null);

  private readonly concluir = () => this.atualizadoEm.set(new Date());
  readonly resumo = new Secao<Resumo>(this.destroy, this.concluir);
  readonly operacao = new Secao<PainelDaOperacao>(this.destroy, this.concluir);
  readonly segmentos = new Secao<SegmentoDoBanco[]>(this.destroy, () => this.escolherSegmentoPadrao());
  readonly banco = new Secao<Cobertura>(this.destroy, this.concluir);
  readonly painelDoPiloto = new Secao<PainelDoPiloto>(this.destroy, this.concluir);

  readonly atualizando = computed(() => [this.resumo, this.operacao, this.banco, this.painelDoPiloto, this.segmentos]
    .some(s => s.carregando()));

  constructor() {
    this.atualizar();
  }

  atualizar() {
    this.carregarResumo();
    this.operacao.carregar(() => this.http.get<PainelDaOperacao>(`${API}/operacao`, { params: { minutos: 1440 } }));
    this.painelDoPiloto.carregar(() => this.piloto.painel());
    const segmento = this.segmento();
    if (segmento === null) this.segmentos.carregar(() => this.cobertura.segmentos());
    else this.carregarBanco(segmento);
  }

  escolherPeriodo(p: Periodo) {
    if (p === this.periodo()) return;
    this.periodo.set(p);
    this.carregarResumo();
  }

  escolherSegmento(valor: string) {
    const id = Number(valor);
    this.segmento.set(id);
    this.carregarBanco(id);
  }

  private carregarResumo() {
    const dias = this.periodo();
    this.resumo.carregar(() => this.http.get<Resumo>(`${API}/admin/painel/resumo`, { params: { dias } }));
  }

  private carregarBanco(segmento: number) {
    this.banco.carregar(() => this.cobertura.cobertura(segmento));
  }

  /** Começa por residência médica; sem ela, pelo segmento 1, que é o padrão da cobertura. */
  private escolherSegmentoPadrao() {
    const lista = this.segmentos.dados();
    if (this.segmento() !== null) return;
    const padrao = lista?.find(s => /resid[eê]ncia/i.test(s.nome)) ?? lista?.find(s => s.id === 1) ?? lista?.[0];
    const id = padrao?.id ?? 1;
    this.segmento.set(id);
    this.carregarBanco(id);
  }

  // ---- 1. Pendências -----------------------------------------------------------------------------

  readonly pendencias = computed<Pendencia[]>(() => {
    const p = this.resumo.dados()?.pendencias ?? null;
    const op = this.operacao.dados();
    const daApi = (n: number | undefined, frase: (n: number) => string) =>
      p ? { numero: n ?? 0, frase: n ? frase(n) : 'Nada pendente' } : { numero: null, frase: 'Não foi possível contar' };
    const convites = p ? p.convitesPendentes + p.convitesVencidos : undefined;
    const alertas = op ? alertasDaOperacao(op) : null;
    return [
      { id: 'denuncias', link: '/admin/denuncias', destino: 'Denúncias', icone: 'bi-flag',
        ...daApi(p?.denuncias, n => n === 1 ? '1 denúncia aguarda decisão' : `${fmt(n)} denúncias aguardam decisão`) },
      { id: 'leads', link: '/admin/leads', destino: 'Pedidos de demonstração', icone: 'bi-person-lines-fill',
        ...daApi(p?.leads, n => n === 1 ? '1 pedido de demonstração aguarda contato'
          : `${fmt(n)} pedidos de demonstração aguardam contato`) },
      { id: 'importacoes', link: '/admin/importacao', destino: 'Importação', icone: 'bi-file-earmark-arrow-up',
        ...daApi(p?.importacoes, n => n === 1 ? '1 importação aguarda revisão' : `${fmt(n)} importações aguardam revisão`) },
      { id: 'gabaritos', link: '/admin/cobertura', destino: 'Cobertura', icone: 'bi-check2-square',
        ...daApi(p?.gabaritos, n => n === 1 ? '1 prova está com o gabarito por conferir'
          : `${fmt(n)} provas estão com o gabarito por conferir`) },
      { id: 'operacao', link: '/admin/operacao', destino: 'Operação', icone: 'bi-activity',
        numero: alertas ? alertas.length : null,
        frase: alertas === null ? 'Não foi possível consultar' : alertas.length ? alertas.join('; ') : 'Nada pendente' },
      { id: 'convites', link: '/admin/instituicoes', destino: 'Instituições', icone: 'bi-envelope',
        ...daApi(convites, () => this.fraseDosConvites(p!.convitesPendentes, p!.convitesVencidos)) },
    ];
  });

  readonly totalPendente = computed(() => this.pendencias().reduce((t, p) => t + (p.numero ?? 0), 0));

  private fraseDosConvites(pendentes: number, vencidos: number) {
    const partes = [];
    if (pendentes) partes.push(pendentes === 1 ? '1 convite aguarda resposta' : `${fmt(pendentes)} convites aguardam resposta`);
    if (vencidos) partes.push(vencidos === 1 ? '1 convite venceu' : `${fmt(vencidos)} convites venceram`);
    return partes.join(' e ');
  }

  // ---- 2. Uso e crescimento ----------------------------------------------------------------------

  readonly uso = computed(() => this.resumo.dados()?.uso ?? null);

  readonly cartoes = computed(() => {
    const u = this.uso();
    const dias = this.resumo.dados()?.dias ?? this.periodo();
    if (!u) return [];
    const cartao = (id: string, titulo: string, icone: string, accent: 'blue' | 'green' | 'amber' | 'violet' | 'teal',
                    c: Comparacao | null, detalhe?: string) => ({
      id, titulo, icone, accent, valor: c ? fmt(c.atual) : '—', variacao: variacao(c, dias), detalhe,
    });
    const planos = u.planos;
    const grupos = planos.grupos
      ? `${plural(planos.grupos, 'plano em grupo', 'planos em grupo')}, com ${plural(planos.membrosDeGrupo, 'membro', 'membros')}`
      : 'Nenhum plano em grupo';
    return [
      cartao('alunos', 'Alunos ativos', 'bi bi-person-check-fill', 'blue', u.alunosAtivos,
        'Responderam ao menos uma questão'),
      cartao('contas', 'Novas contas de aluno', 'bi bi-person-plus-fill', 'teal', u.novasContas,
        u.novasContas ? undefined : 'Data de cadastro indisponível'),
      cartao('planos', 'Contas com plano liberado', 'bi bi-award-fill', 'amber', planos.contas, grupos),
      cartao('professores', 'Professores ativos', 'bi bi-mortarboard-fill', 'green', u.professoresAtivos,
        'Montaram ou aplicaram prova'),
      cartao('instituicoes', 'Instituições com uso', 'bi bi-building-fill', 'violet', u.instituicoes),
    ];
  });

  readonly semRespostas = computed(() => (this.uso()?.serie ?? []).every(d => d.respondidas === 0));

  readonly serieTabela = computed(() => (this.uso()?.serie ?? []).map(d => ({
    rotulo: this.rotuloDoDia(d.dia),
    respondidas: d.respondidas,
    acerto: d.respondidas ? Math.round(d.acertos / d.respondidas * 100) : null,
  })));

  /**
   * Respondidas e taxa de acerto têm escalas diferentes: em vez de dois eixos no mesmo gráfico,
   * são dois gráficos alinhados pelo mesmo eixo de dias.
   */
  readonly graficoRespondidas = computed<ChartConfiguration<'line'>>(() => {
    this.theme.theme();
    const linhas = this.serieTabela();
    const cor = cssToken('--app-brand');
    const base = themedChartOptions<'line'>(undefined, { axes: true });
    return {
      type: 'line',
      data: {
        labels: linhas.map(l => l.rotulo),
        datasets: [{
          label: 'Questões respondidas', data: linhas.map(l => l.respondidas),
          borderColor: cor, backgroundColor: cor, borderWidth: 2, pointRadius: 3, pointHoverRadius: 5, tension: 0.25,
        }],
      },
      options: {
        ...base,
        interaction: { mode: 'index', intersect: false },
        plugins: { ...base.plugins, legend: { display: false } },
      },
    };
  });

  readonly graficoAcerto = computed<ChartConfiguration<'line'>>(() => {
    this.theme.theme();
    const linhas = this.serieTabela();
    const cor = cssToken('--app-accent-teal');
    const base = themedChartOptions<'line'>(undefined, { axes: true });
    const muted = cssToken('--app-text-muted');
    return {
      type: 'line',
      data: {
        labels: linhas.map(l => l.rotulo),
        datasets: [{
          label: 'Taxa de acerto (%)', data: linhas.map(l => l.acerto),
          borderColor: cor, backgroundColor: cor, borderWidth: 2, pointRadius: 3, pointHoverRadius: 5, tension: 0.25,
          spanGaps: false,
        }],
      },
      options: {
        ...base,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          ...base.plugins, legend: { display: false },
          tooltip: { ...base.plugins?.tooltip, callbacks: { label: c => ` ${c.formattedValue}% de acerto` } },
        },
        scales: {
          ...base.scales,
          y: { ...base.scales?.['y'], min: 0, max: 100, ticks: { color: muted, callback: v => `${v}%` } },
        },
      },
    };
  });

  readonly descricaoDoGrafico = computed(() => {
    const linhas = this.serieTabela();
    const total = linhas.reduce((t, l) => t + l.respondidas, 0);
    const u = this.uso();
    const acertos = u?.serie.reduce((t, d) => t + d.acertos, 0) ?? 0;
    const taxa = total ? Math.round(acertos / total * 100) : null;
    return `${plural(total, 'questão respondida', 'questões respondidas')} nos últimos ${linhas.length} dias`
      + (taxa === null ? '' : `, com ${taxa}% de acerto`);
  });

  private rotuloDoDia(iso: string) {
    const [, mes, dia] = iso.split('-');
    return `${dia}/${mes}`;
  }

  // ---- 3. Saúde do banco -------------------------------------------------------------------------

  readonly indicadoresDoBanco = computed(() => {
    const c = this.banco.dados();
    if (!c) return [];
    const t = c.total;
    const pct = (n: number) => t.total ? Math.round(n / t.total * 100) : 0;
    return [
      { rotulo: 'Conferidas', valor: t.conferidas, pct: pct(t.conferidas) },
      { rotulo: 'Classificadas', valor: t.classificadas, pct: pct(t.classificadas) },
      { rotulo: 'Comentadas', valor: t.comentadas, pct: pct(t.comentadas) },
    ];
  });

  /** As 5 áreas com meta mais longe de alcançá-la. */
  readonly areasLonge = computed<(Area & { progresso: number })[]>(() => (this.banco.dados()?.areas ?? [])
    .filter(a => a.meta !== null && a.faltam > 0)
    .sort((a, b) => b.faltam - a.faltam || a.area.localeCompare(b.area))
    .slice(0, 5)
    .map(a => ({ ...a, progresso: progresso(a) })));

  readonly conteudo = computed(() => {
    const c = this.resumo.dados()?.conteudo;
    if (!c) return null;
    return `Em todos os segmentos: ${plural(c.provasOficiais, 'prova oficial', 'provas oficiais')} e `
      + `${plural(c.provasDeUsuarios, 'prova de professores e alunos', 'provas de professores e alunos')}; `
      + `${plural(c.questoesDoBanco, 'questão no banco', 'questões no banco')} e `
      + `${plural(c.questoesDeUsuarios, 'questão em provas de usuários', 'questões em provas de usuários')}.`;
  });

  // ---- 4. Piloto ---------------------------------------------------------------------------------

  readonly pilotoAtivo = computed(() => (this.painelDoPiloto.dados()?.participantes ?? 0) > 0);

  readonly distribuicao = computed(() => {
    const p = this.painelDoPiloto.dados();
    if (!p) return [];
    const total = p.distribuicao.reduce((t, d) => t + d.respostas, 0);
    return p.distribuicao.map(d => ({ ...d, pct: total ? Math.round(d.respostas / total * 100) : 0 }));
  });

  readonly comentarios = computed(() => (this.painelDoPiloto.dados()?.comentarios ?? []).slice(0, 3));

  // ---- 5. Sistema --------------------------------------------------------------------------------

  readonly sistema = computed(() => {
    const p = this.operacao.dados();
    if (!p) return null;
    const apps = p.aplicacoes.map(a => ({
      app: a.app,
      nome: ROTULOS_DOS_APPS[a.app] ?? a.app,
      versao: a.versao,
      falhas: a.linhas.reduce((t, l) => t + l.falhas, 0),
      rejeicoes: a.linhas.reduce((t, l) => t + l.rejeicoes, 0),
      parcial: a.parcial,
    }));
    const lentas = p.aplicacoes
      .flatMap(a => a.linhas.filter(l => l.p95 !== null).map(l => ({ app: ROTULOS_DOS_APPS[a.app] ?? a.app, nome: l.nome, p95: l.p95! })))
      .sort((a, b) => b.p95 - a.p95)
      .slice(0, 5);
    const alertas = alertasDaOperacao(p);
    const falhas = apps.reduce((t, a) => t + a.falhas, 0);
    const desde = Date.parse(p.desde);
    return {
      apps, lentas, alertas, fila: p.fila, filaParada: filaParada(p),
      ok: falhas === 0 && alertas.length === 0,
      problemas: [
        ...(falhas ? [`${plural(falhas, 'falha', 'falhas')} nas últimas 24 h`] : []),
        ...alertas,
      ],
      /** O servidor guarda as amostras em memória: um reinício encurta a janela. */
      desde: Date.parse(p.coleta) - desde < UM_DIA_MS ? new Date(desde) : null,
      parcial: apps.some(a => a.parcial),
    };
  });

  readonly numero = fmt;
}
