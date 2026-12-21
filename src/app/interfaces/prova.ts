export type ProvaStatus = 'Rascunho' | 'Agendado' | 'Ativo' | 'Encerrado';
export type ProvaVisibilidade = 'TODOS' | 'AMIGOS' | 'GRUPO' | 'TURMA';

/** Itens de GET /prova/admin */
export interface ProvaAdminResumo {
  examId?: string;
  importada?: boolean;
  versao: number;
  versaoAnteriorId: string | null;
  proximaVersaoId: string | null;
  emAndamento?: number;
  id: string;
  titulo: string;
  disciplina: string;
  dificuldade: string;
  status: ProvaStatus;
  publicada: boolean;
  visibilidade: ProvaVisibilidade;
  participantes: number;
  totalQuestoes: number;
  criadorId: string;
  criadorNome: string;
  dataAbertura: string | null;
  dataEncerramento: string | null;
  criadaEm: string;
}

export interface ProvaQuestaoAdmin {
  id: string;
  statement: string;
  alternativeA: string;
  alternativeB: string;
  alternativeC: string;
  alternativeD: string;
  alternativeE: string;
  correctAnswer: string | null;
  comment: string | null;
  ordem: number;
}

/** Itens de GET /prova/admin/:id/ranking (ordenado por acertos) */
export interface ProvaRankingItem {
  posicao: number;
  studentId: string;
  nomeAluno: string;
  pontuacao: number;
  acertos: number;
  respondidoEm: string;
}

/** Retorno de GET /prova/admin/:id */
export interface ProvaAdminDetalhe {
  /** Nulo quando a prova não foi importada. */
  segmentoId?: number | null;
  importada?: boolean;
  versao: number;
  versaoAnteriorId: string | null;
  proximaVersaoId: string | null;
  emAndamento?: number;
  id: string;
  titulo: string;
  descricao: string | null;
  disciplina: string;
  dificuldade: string;
  capaUrl: string | null;
  status: ProvaStatus;
  publicada: boolean;
  visibilidade: ProvaVisibilidade;
  participantes: number;
  rankingDisponivel: boolean;
  dataAbertura: string | null;
  horaAbertura: string | null;
  dataEncerramento: string | null;
  maxParticipantes: number | null;
  criadorId: string;
  criadorNome: string;
  criadaEm: string;
  questoes: ProvaQuestaoAdmin[];
}

/** Retorno de GET /prova/admin/:id/relatorio. Estatísticas sem amostra vêm nulas. */
export interface ProvaRelatorio {
  provaId: string;
  totalQuestoes: number;
  participantes: number;
  mediaAcertos: number | null;
  medianaAcertos: number | null;
  maiorAcerto: number | null;
  menorAcerto: number | null;
  /** Fração de 0 a 1. */
  taxaAcertoGeral: number | null;
  distribuicaoAcertos: { acertos: number; alunos: number }[];
  questoes: ProvaRelatorioQuestao[];
  /** Submissões que respondem a questões que não existem mais (prova editada depois). */
  submissoesDesatualizadas: number;
}

export interface ProvaRelatorioQuestao {
  questaoId: string;
  numero: number;
  enunciado: string;
  gabarito: string | null;
  acertos: number;
  erros: number;
  emBranco: number;
  /** Fração de 0 a 1. */
  taxaAcerto: number | null;
  /** De -1 a 1; nulo com menos de 5 participantes. */
  indiceDiscriminacao: number | null;
  distratorMaisMarcado: string | null;
  alternativas: { letra: string; marcacoes: number; correta: boolean }[];
}
