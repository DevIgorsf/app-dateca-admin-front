export type SituacaoSegmento = 'RASCUNHO' | 'ATIVO' | 'INATIVO';

export interface DadosSegmento {
  nome: string;
  descricao: string;
  ordem: number;
  situacao: SituacaoSegmento;
}

export interface Segmento extends DadosSegmento {
  id: number;
  /** Versão exibida. A API recusa a edição se o segmento mudou depois dela. */
  revisao: number;
  provas: number;
  questoes: number;
}

export interface EventoSegmento {
  autor: number;
  acao: 'CRIAR' | 'EDITAR' | 'EXCLUIR' | 'PROVA_ENTROU' | 'PROVA_SAIU';
  anterior: string;
  posterior: string;
  data: string;
}

/** Um segmento já ativado não volta a rascunho. */
export function situacoesPossiveis(atual: SituacaoSegmento): SituacaoSegmento[] {
  return atual === 'RASCUNHO' ? ['RASCUNHO', 'ATIVO', 'INATIVO'] : ['ATIVO', 'INATIVO'];
}

/** Destinos de uma prova. O segmento atual continua na lista mesmo depois de desativado. */
export function destinos(segmentos: Segmento[], atual?: number | null): Segmento[] {
  return segmentos.filter(s => s.situacao !== 'INATIVO' || s.id === atual);
}

export function dadosValidos(dados: DadosSegmento): boolean {
  return !!dados.nome.trim() && Number.isInteger(dados.ordem) && dados.ordem >= 0 && dados.ordem <= 9999;
}

export function proximaOrdem(segmentos: Segmento[]): number {
  return Math.min(9999, Math.max(0, ...segmentos.map(s => s.ordem)) + 1);
}
