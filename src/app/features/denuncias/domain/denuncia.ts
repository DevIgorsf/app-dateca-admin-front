export type SituacaoDenuncia = 'PENDENTE' | 'ACEITA' | 'ARQUIVADA';

export interface Denuncia {
  aluno: string;
  motivo: string;
  detalhe: string | null;
  criadaEm: string;
  situacao: SituacaoDenuncia;
}

/** Prova de aluno com denúncias. GET /prova/admin/denuncias */
export interface ProvaDenunciada {
  id: string;
  titulo: string;
  autor: string;
  /** Aberta a todos; senão, só aos amigos do autor. */
  desafio: boolean;
  status: string;
  questoes: number;
  participantes: number;
  retirada: boolean;
  retiradaMotivo: string | null;
  retiradaEm: string | null;
  pendentes: number;
  denuncias: Denuncia[];
}

export const SITUACOES: Record<SituacaoDenuncia, string> = {
  PENDENTE: 'Pendente', ACEITA: 'Aceita', ARQUIVADA: 'Arquivada',
};

export function motivoValido(motivo: string): boolean {
  return motivo.trim().length > 0 && motivo.trim().length <= 500;
}
