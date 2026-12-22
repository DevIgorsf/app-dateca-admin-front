export interface Distribuicao {
  /** Nula na linha de quem preferiu não responder. */
  faixa: number | null;
  rotulo: string;
  respostas: number;
}

export interface Comentario {
  faixa: string;
  texto: string;
  data: string;
}

export interface Participante {
  conta: number;
  plano: string;
  inicio: string;
  fim: string | null;
  diasAtivos: number;
  ativoNaSemana: boolean;
  questoes: number;
  simulados: number;
  relatos: number;
  ultimoDia: string | null;
  /** Faixa escolhida, "Preferiu não responder" ou nula se ainda não respondeu. */
  resposta: string | null;
}

export interface Painel {
  calculadoEm: string;
  participantes: number;
  ativosNaSemana: number;
  questoes: number;
  simulados: number;
  relatos: number;
  respostas: number;
  distribuicao: Distribuicao[];
  comentarios: Comentario[];
  contas: Participante[];
  /** As faixas só mudam enquanto ninguém respondeu, para não misturar resultados. */
  faixasEditaveis: boolean;
}

export const FAIXAS_MINIMAS = 2;
export const FAIXAS_MAXIMAS = 10;
export const ROTULO_MAXIMO = 60;
export const SEM_RESPOSTA = 'Preferiu não responder';

/** Mesma regra da API: de 2 a 10 faixas, sem vazias, sem repetidas. */
export function faixasValidas(rotulos: string[]): boolean {
  const limpos = rotulos.map(r => r.trim());
  return limpos.length >= FAIXAS_MINIMAS && limpos.length <= FAIXAS_MAXIMAS
    && limpos.every(r => r.length > 0 && r.length <= ROTULO_MAXIMO)
    && new Set(limpos.map(r => r.toLowerCase())).size === limpos.length;
}

/** Faixas editáveis, sem a linha de quem preferiu não responder. */
export function rotulosDe(p: Painel): string[] {
  return p.distribuicao.filter(d => d.faixa !== null).map(d => d.rotulo);
}

/** Parte das respostas, arredondada, para a barra da distribuição. */
export function percentual(parte: number, total: number): number {
  return total ? Math.round((parte / total) * 100) : 0;
}
