export interface Indicadores {
  total: number;
  conferidas: number;
  classificadas: number;
  comentadas: number;
}

export interface Area {
  area: string;
  /** Nula para áreas que aparecem no banco sem meta definida. */
  meta: number | null;
  questoes: Indicadores;
  faltam: number;
}

export interface Ano {
  ano: number | null;
  total: number;
}

export interface Banca {
  banca: string;
  total: number;
  anos: Ano[];
}

export interface Cobertura {
  calculadaEm: string;
  segmento: number;
  total: Indicadores;
  semArea: number;
  areas: Area[];
  bancas: Banca[];
}

export interface Meta {
  area: string;
  minimo: number;
}

export interface Conferencia {
  conferido: boolean;
  autor: number | null;
  em: string | null;
}

export interface SegmentoDoBanco {
  id: number;
  nome: string;
  situacao: 'RASCUNHO' | 'ATIVO' | 'INATIVO';
}

export const AREAS_MAXIMAS = 30;
export const META_MAXIMA = 100000;

const chave = (area: string) => area.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Mesma regra da API: de 1 a 30 áreas, nomes únicos sem acento e caixa, metas de 0 a 100000. */
export function metasValidas(metas: Meta[]): boolean {
  const nomes = metas.map(m => chave(m.area));
  return metas.length >= 1 && metas.length <= AREAS_MAXIMAS
    && metas.every(m => m.area.trim().length > 0 && m.area.trim().length <= 100
      && Number.isInteger(m.minimo) && m.minimo >= 0 && m.minimo <= META_MAXIMA)
    && new Set(nomes).size === nomes.length;
}

/** Parte atingida da meta, limitada a 100, para a barra. */
export function progresso(a: Area): number {
  if (!a.meta) return a.meta === 0 ? 100 : 0;
  return Math.min(100, Math.round((a.questoes.total / a.meta) * 100));
}

export function parte(valor: number, total: number): string {
  return total ? `${valor} (${Math.round((valor / total) * 100)}%)` : '0';
}
