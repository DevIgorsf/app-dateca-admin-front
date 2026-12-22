export type Fase = 'PERGUNTA' | 'RESULTADO' | 'ENCERRADA';

/** Na pergunta, `marcacoes` e `correta` vêm nulos. */
export interface Alternativa {
  letra: string;
  texto: string | null;
  imagens: string[];
  marcacoes: number | null;
  correta: boolean | null;
}

export interface Questao {
  id: string;
  numero: number;
  enunciado: string;
  imagens: string[];
  alternativas: Alternativa[];
}

export interface Colocacao {
  posicao: number;
  nome: string;
  pontos: number;
  acertos: number;
  voce: boolean;
}

/** Tela projetada da aula. `registradas` só vem na resposta do encerramento. */
export interface Painel {
  id: string;
  titulo: string;
  turma: string;
  numero: number;
  total: number;
  fase: Fase;
  faseDesde: string;
  questao: Questao | null;
  responderam: number;
  convocados: number;
  gabarito: string | null;
  placar: Colocacao[];
  registradas: number | null;
}

/** Fatia de 0 a 100 das marcações de uma alternativa, para a barra do resultado. */
export function percentual(alternativa: Alternativa, questao: Questao): number {
  const total = questao.alternativas.reduce((soma, a) => soma + (a.marcacoes ?? 0), 0);
  return total === 0 ? 0 : Math.round(((alternativa.marcacoes ?? 0) * 100) / total);
}

/** Intervalo da consulta enquanto a aula está aberta. */
export const ATUALIZACAO_MS = 2000;
