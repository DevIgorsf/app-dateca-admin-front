import type { Dificuldade, QuestaoBanco } from 'src/app/interfaces/banco-questoes';

/** Questão guardada no rascunho: a referência e uma prévia curta para a lista do montador. */
export interface QuestaoDoRascunho {
  id: string;
  origem: 'AVULSA' | 'PROVA';
  numero: number;
  provaId: string | null;
  tituloProva: string | null;
  enunciado: string;
  materia: string | null;
}

/** Dados do formulário do montador. {@code destino} é o id da turma, "todos" ou vazio. */
export interface DadosDaMontagem {
  titulo: string;
  disciplina: string;
  dificuldade: Dificuldade;
  abertura: string | null;
  encerramento: string | null;
  duracaoMinutos: number | null;
  embaralhar: boolean;
  gabaritoAoFinal: boolean;
  destino: string;
  questoes: QuestaoDoRascunho[];
}

export interface RascunhoDeMontagem {
  id: string;
  dados: DadosDaMontagem;
  atualizadoEm: string;
}

export interface ResumoRascunho {
  id: string;
  titulo: string;
  questoes: number;
  destino: string;
  atualizadoEm: string;
}

/** Linha do modelo. Campos vazios aceitam qualquer valor. */
export interface LinhaDoModelo {
  materia: string;
  assunto: string;
  dificuldade: '' | Dificuldade;
  quantidade: number;
}

export interface ModeloDeProva {
  id: string;
  nome: string;
  linhas: LinhaDoModelo[];
  total: number;
}

export interface Falta {
  /** Posição da linha no modelo, a partir de 1. */
  linha: number;
  pedido: LinhaDoModelo;
  encontradas: number;
  disponiveis: number;
}

export interface Sorteio {
  questoes: QuestaoDoRascunho[];
  faltas: Falta[];
}

export const MAXIMO_QUESTOES = 100;
export const MAXIMO_LINHAS = 20;

export function linhaVazia(): LinhaDoModelo {
  return { materia: '', assunto: '', dificuldade: '', quantidade: 5 };
}

/** O que a linha pede, em palavras: "Clínica · Arritmias · Fácil", ou "qualquer questão". */
export function descreverLinha(l: LinhaDoModelo): string {
  const partes = [l.materia, l.assunto, l.dificuldade].map(p => p.trim()).filter(Boolean);
  return partes.length ? partes.join(' · ') : 'qualquer questão';
}

/** Explica por que a linha ficou incompleta e o que o professor pode fazer. */
export function explicarFalta(f: Falta): string {
  const pedido = `Linha ${f.linha} (${descreverLinha(f.pedido)}): pediu ${f.pedido.quantidade}`;
  const vieram = f.encontradas === 1 ? 'veio 1' : `vieram ${f.encontradas}`;
  if (f.disponiveis === 0) {
    return `${pedido}, mas nenhuma questão do seu banco atende a esse filtro. Confira a disciplina e o assunto.`;
  }
  if (f.disponiveis < f.pedido.quantidade) {
    return `${pedido}, mas o seu banco só tem ${f.disponiveis} com esse filtro e ${vieram}. Reduza a quantidade ou amplie o filtro.`;
  }
  return `${pedido} e ${vieram}: as demais já estavam em outra linha ou repetiam um enunciado. Amplie o filtro para completar.`;
}

/** Problemas que impedem salvar o modelo, para mostrar antes de enviar. */
export function problemasDoModelo(nome: string, linhas: LinhaDoModelo[]): string[] {
  const problemas: string[] = [];
  if (!nome.trim()) problemas.push('Dê um nome ao modelo.');
  if (!linhas.length) problemas.push('Inclua ao menos uma linha.');
  if (linhas.some(l => !Number.isInteger(l.quantidade) || l.quantidade < 1)) problemas.push('Cada linha pede ao menos 1 questão.');
  const total = linhas.reduce((soma, l) => soma + (l.quantidade || 0), 0);
  if (total > MAXIMO_QUESTOES) problemas.push(`O modelo pede ${total} questões; a prova aceita até ${MAXIMO_QUESTOES}.`);
  const chaves = linhas.map(l => [l.materia, l.assunto, l.dificuldade].map(p => p.trim().toLowerCase()).join('|'));
  if (new Set(chaves).size !== chaves.length) {
    problemas.push('Duas linhas pedem a mesma disciplina, assunto e dificuldade. Junte as quantidades numa linha só.');
  }
  return problemas;
}

/** A questão do rascunho ou do sorteio no formato da tabela do banco. */
export function comoQuestaoDoBanco(q: QuestaoDoRascunho): QuestaoBanco {
  return {
    ...q, dificuldadeDeclarada: null, dificuldadeCalibrada: null, dificuldadeEfetiva: null,
    respostas: 0, acertos: 0, taxaAcerto: null,
  };
}

export function paraRascunho(q: QuestaoBanco): QuestaoDoRascunho {
  return { id: q.id, origem: q.origem, numero: q.numero, provaId: q.provaId, tituloProva: q.tituloProva,
    enunciado: q.enunciado, materia: q.materia };
}
