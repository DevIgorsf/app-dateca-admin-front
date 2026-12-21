export type Dificuldade = 'Fácil' | 'Médio' | 'Difícil';

/** Linha de GET /questao/banco: questões avulsas e de provas com a dificuldade calibrada pelo histórico. */
export interface QuestaoBanco {
  id: string;
  origem: 'AVULSA' | 'PROVA';
  /** Id da avulsa ou posição da questão na prova. */
  numero: number;
  provaId: string | null;
  tituloProva: string | null;
  enunciado: string;
  materia: string | null;
  dificuldadeDeclarada: Dificuldade | null;
  /** Nula com menos respostas que o mínimo da API. */
  dificuldadeCalibrada: Dificuldade | null;
  /** A calibrada quando existe; senão a declarada. */
  dificuldadeEfetiva: Dificuldade | null;
  respostas: number;
  acertos: number;
  editavel?: boolean;
  /** Do banco mantido pela administração, usado por todos. */
  oficial?: boolean;
  pendencias?: number;
  ficha?: { disciplina: string; especialidade: string; assunto: string; resolucao: string; referencia: string };
  /** Fração de 0 a 1; nula sem respostas. */
  taxaAcerto: number | null;
}

/** Questão do banco na busca e na comparação de enunciados. */
export interface Candidato {
  id: string; titulo: string | null; provaId: string | null; numero: number; enunciado: string; percentual?: number;
}
