/** Espelha `EvolucaoDTO` do backend (`/desempenho/turma/topicos`). Taxas vão de 0 a 1. */
export type Tendencia = 'SUBINDO' | 'ESTAVEL' | 'CAINDO' | 'INSUFICIENTE';

export interface SemanaDesempenho {
  inicio: string;
  total: number;
  acertos: number;
  taxa: number | null;
}

export interface TopicoEvolucao {
  topico: string;
  total: number;
  acertos: number;
  taxa: number | null;
  /** Alunos distintos que responderam o tópico no período. */
  alunos: number;
  tendencia: Tendencia;
  variacao: number | null;
  semanas: SemanaDesempenho[];
}

export interface Evolucao {
  semanaInicial: string;
  semanaFinal: string;
  /** `emBranco`: entregues sem resposta. Não entram em `respondidas` nem na taxa. */
  totais: { respondidas: number; acertos: number; taxa: number | null; emBranco?: number };
  topicos: TopicoEvolucao[];
  pontosFracos: { topico: string; total: number; taxa: number; tendencia: Tendencia }[];
}

/** Prova que o usuário pode usar como filtro: todas para o admin, as importadas para o professor. */
export interface ProvaFiltro {
  id: string;
  titulo: string;
  disciplina: string | null;
}
