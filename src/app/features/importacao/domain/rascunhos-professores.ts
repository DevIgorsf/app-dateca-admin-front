export type Destino = 'OFICIAL' | 'DEVOLVER' | 'DESCARTAR';

/** Rascunho que um professor deixou antes de a importação passar a ser da administração. */
export interface RascunhoPendente {
  id: string;
  titulo: string;
  pdf: boolean;
  questoes: number;
  /** Login de quem importou; nulo se a conta não existir mais. */
  autor: string | null;
  /** Antes, alunos também importavam. */
  papel: 'PROFESSOR' | 'STUDENT' | null;
  /** O que falta corrigir antes de devolver; nulo quando está pronto. */
  impedimento: string | null;
  criadoEm: string;
}

export interface Decisao {
  destino: Destino;
  autorizado: boolean;
  observacao: string;
}

export type SituacaoRascunho = 'EM_ANALISE' | 'EM_REVISAO' | 'PUBLICADO' | 'DEVOLVIDO' | 'DESCARTADO';

export interface RascunhoProprio {
  id: string;
  titulo: string;
  questoes: number;
  situacao: SituacaoRascunho;
  observacao: string | null;
  data: string;
}

export const situacoes: Record<SituacaoRascunho, { nome: string; explicacao: string }> = {
  EM_ANALISE: { nome: 'Aguardando', explicacao: 'A administração ainda vai decidir o destino.' },
  EM_REVISAO: { nome: 'Em revisão', explicacao: 'A administração está revisando para publicar no banco oficial.' },
  PUBLICADO: { nome: 'Publicado', explicacao: 'A administração revisou e publicou o conteúdo.' },
  DEVOLVIDO: { nome: 'Devolvido', explicacao: 'As questões estão no seu banco. Só você e a administração as encontram.' },
  DESCARTADO: { nome: 'Descartado', explicacao: 'O rascunho foi encerrado sem publicação.' },
};

/** Só o banco oficial precisa da autorização, e só a devolução precisa do rascunho pronto. */
export function podeDecidir(rascunho: RascunhoPendente, { destino, autorizado }: Decisao): boolean {
  if (destino === 'OFICIAL') return autorizado;
  return destino === 'DESCARTAR' || (!rascunho.impedimento && rascunho.papel === 'PROFESSOR');
}
