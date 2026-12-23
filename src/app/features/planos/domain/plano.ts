export type Publico = 'ALUNO' | 'PROFESSOR';
export type Modo = 'LIVRE' | 'LIMITADO' | 'BLOQUEADO';
export type Janela = 'DIA' | 'MES' | 'TOTAL';
export type TipoOrigem = 'GRATUITO' | 'LEGADO' | 'MANUAL' | 'INSTITUICAO' | 'GRUPO';

export interface Beneficio {
  recurso: string;
  rotulo: string;
  janela: Janela;
  modo: Modo;
  limite: number | null;
}

export interface Plano {
  id: number;
  publico: Publico;
  nome: string;
  descricao: string;
  gratuito: boolean;
  ativo: boolean;
  /** Plano do piloto: as contas com liberação vigente entram no acompanhamento. */
  piloto: boolean;
  /** Plano em grupo de aluno: o titular da liberação compartilha os benefícios com até 4 colegas. */
  grupo: boolean;
  /** Versão exibida. A API recusa a edição se o plano mudou depois dela. */
  revisao: number;
  beneficios: Beneficio[];
  segmentos: number[];
  /** No gratuito, todas as contas do público. Nos demais, as contas com liberação vigente. */
  contas: number;
}

export interface EdicaoPlano {
  nome: string;
  descricao: string;
  ativo: boolean;
  piloto: boolean;
  grupo: boolean;
  beneficios: Beneficio[];
  segmentos: number[];
}

export interface SegmentoDoBanco {
  id: number;
  nome: string;
  situacao: 'RASCUNHO' | 'ATIVO' | 'INATIVO';
}

export interface EventoAcesso {
  autor: number;
  acao: string;
  anterior: string;
  posterior: string;
  data: string;
}

export interface Origem {
  plano: number;
  nome: string;
  tipo: TipoOrigem;
  concessao: number | null;
  /** Fim exclusivo da liberação ou do contrato da instituição. Nulo no gratuito e na transição. */
  fim: string | null;
  /** Instituição da vaga, quando a origem é INSTITUICAO. */
  instituicao?: number | null;
}

export interface RecursoDaConta {
  recurso: string;
  rotulo: string;
  janela: Janela;
  modo: Modo;
  limite: number | null;
  consumo: number;
  desde: string | null;
  renovaEm: string | null;
  origem: Origem;
  excedido: boolean;
  modoGratuito: Modo;
  limiteGratuito: number | null;
  excedidoNoGratuito: boolean;
}

export interface SegmentoDaConta {
  id: number;
  nome: string;
  origens: Origem[];
}

export interface Concessao {
  id: number;
  plano: number;
  nomePlano: string;
  tipo: 'LEGADO' | 'MANUAL';
  situacao: 'VIGENTE' | 'AGENDADA' | 'ENCERRADA' | 'REVOGADA';
  motivo: string | null;
  inicio: string;
  fim: string | null;
  autor: number | null;
  revogadaEm: string | null;
  revogadaPor: number | null;
  motivoRevogacao: string | null;
}

/** Vaga numa instituição. Sem contrato vigente, não dá acesso. */
export interface VagaDaConta {
  id: number;
  nome: string;
  vigente: boolean;
  /** Fim exclusivo do contrato vigente. */
  fim: string | null;
}

export interface Diagnostico {
  conta: number;
  publico: Publico;
  criadaEm: string;
  /** Verdadeiro enquanto os limites são só medidos, sem negar operações. */
  observacao: boolean;
  recursos: RecursoDaConta[];
  segmentos: SegmentoDaConta[];
  concessoes: Concessao[];
  historico: EventoAcesso[];
  instituicao?: VagaDaConta | null;
}

export interface LinhaSimulacao {
  publico: Publico;
  recurso: string;
  rotulo: string;
  janela: Janela;
  modo: Modo;
  limite: number | null;
  contas: number;
  acimaDoGratuito: number;
  cobertasPorConcessao: number;
  operacoesAcima: number;
}

export interface Simulacao {
  calculadaEm: string;
  linhas: LinhaSimulacao[];
}

export const LIMITE_MAXIMO = 100000;
export const PUBLICOS: Publico[] = ['ALUNO', 'PROFESSOR'];
export const NOME_PUBLICO: Record<Publico, string> = { ALUNO: 'Aluno', PROFESSOR: 'Professor' };
const PERIODO: Record<Janela, string> = { DIA: 'por dia', MES: 'por mês', TOTAL: 'no total' };
const RENOVA: Record<Janela, string> = { DIA: 'Volta a zero todo dia.', MES: 'Volta a zero todo mês.', TOTAL: 'Conta tudo o que já foi criado.' };

export function descreverLimite(modo: Modo, limite: number | null, janela: Janela): string {
  if (modo === 'LIVRE') return 'Sem limite';
  if (modo === 'BLOQUEADO') return 'Bloqueado';
  return `Até ${limite} ${PERIODO[janela]}`;
}

export function renovacao(janela: Janela): string {
  return RENOVA[janela];
}

/** Uso no período, como "3 de 10" ou "3, sem limite". */
export function descreverConsumo(r: RecursoDaConta): string {
  if (r.modo === 'LIVRE') return `${r.consumo}, sem limite`;
  return `${r.consumo} de ${r.modo === 'BLOQUEADO' ? 0 : r.limite}`;
}

/** Último dia de acesso, porque o fim gravado é exclusivo. */
export function ultimoDia(fim: string | null): string {
  if (!fim) return 'sem prazo';
  return new Date(new Date(fim).getTime() - 1).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

/** Por que a conta tem o acesso que tem neste recurso. */
export function explicar(r: RecursoDaConta): string {
  const base = descreverLimite(r.modoGratuito, r.limiteGratuito, r.janela).toLowerCase();
  switch (r.origem.tipo) {
    case 'GRATUITO':
      return 'Pelo plano gratuito do público.';
    case 'LEGADO':
      return `Pela transição das contas anteriores aos planos, sem prazo. No gratuito seria ${base}`
        + (r.excedidoNoGratuito ? ', e o uso atual já passaria do limite.' : '.');
    case 'MANUAL':
      return `Pela liberação do plano ${r.origem.nome} até ${ultimoDia(r.origem.fim)}. No gratuito seria ${base}`
        + (r.excedidoNoGratuito ? ', e o uso atual já passaria do limite.' : '.');
    case 'INSTITUICAO':
      return `Pela vaga na instituição ${r.origem.nome}, até ${ultimoDia(r.origem.fim)}. No gratuito seria ${base}`
        + (r.excedidoNoGratuito ? ', e o uso atual já passaria do limite.' : '.');
    case 'GRUPO':
      return `Pelo grupo do plano ${r.origem.nome}, liberado ao titular até ${ultimoDia(r.origem.fim)}. No gratuito seria ${base}`
        + (r.excedidoNoGratuito ? ', e o uso atual já passaria do limite.' : '.');
  }
}

/** Resposta de GET /acessos/contas/{id}/grupo. O código fica de fora no painel. */
export interface GrupoDaConta {
  posicao: 'TITULAR' | 'MEMBRO';
  titular: string;
  planos: string[];
  vigente: boolean;
  fim: string | null;
  pessoas: number;
  maximo: number;
  integrantes: { conta: number; nome: string; titular: boolean; entrouEm: string | null }[];
}

/** O grupo do plano da conta, em uma frase. */
export function descreverGrupo(g: GrupoDaConta): string {
  const papel = g.posicao === 'TITULAR' ? 'Titular do grupo' : `Membro do grupo de ${g.titular}`;
  const plano = g.vigente ? `: ${g.planos.join(', ')} até ${ultimoDia(g.fim)}` : ', sem plano em grupo vigente: os membros estão sem os benefícios';
  return `${papel}${plano}. ${g.pessoas} de ${g.maximo} pessoas.`;
}

/** A vaga da conta numa instituição, em uma frase. */
export function descreverVaga(v: VagaDaConta): string {
  return v.vigente ? `Vaga em ${v.nome}: sem limite até ${ultimoDia(v.fim)}, nos segmentos do contrato.`
    : `Participa de ${v.nome}, que está sem contrato vigente: a vaga não dá acesso agora.`;
}

export function edicaoValida(e: EdicaoPlano): boolean {
  const nome = e.nome.trim();
  return nome.length > 0 && nome.length <= 80 && e.descricao.length <= 300 && e.beneficios.every(b =>
    b.modo !== 'LIMITADO' || (Number.isInteger(b.limite) && b.limite! >= 1 && b.limite! <= LIMITE_MAXIMO));
}

export function edicaoDe(p: Plano): EdicaoPlano {
  return { nome: p.nome, descricao: p.descricao, ativo: p.ativo, piloto: p.piloto, grupo: p.grupo, beneficios: p.beneficios.map(b => ({ ...b })),
    segmentos: [...p.segmentos] };
}

/** Planos que podem ser liberados para a conta. */
export function liberaveis(planos: Plano[], publico: Publico): Plano[] {
  return planos.filter(p => p.publico === publico && p.ativo && !p.gratuito);
}

/** Data no formato do campo de data, no fuso dos alunos. */
export function dataDoCampo(data: Date): string {
  return data.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
}
