export type AcaoConta = 'REVOGAR' | 'BLOQUEAR' | 'DESBLOQUEAR' | 'CONVIDAR' | 'RECUPERAR';

export interface Conta {
  id: number;
  perfil: string;
  situacao: string;
  matricula: string | null;
  email: string | null;
  vinculo: boolean;
  convite: boolean;
  /** Versão exibida na ficha. A API recusa a ação se a conta mudou depois dela. */
  revisao: number;
}

export interface Ficha {
  conta: Conta;
  restricao: string | null;
  historico: { autor: number; acao: string; motivo: string; anterior: string; posterior: string; data: string; correlacao: string }[];
}

export interface FiltrosContas {
  busca: string;
  perfil: string;
  situacao: string;
}

/** Ações que fazem sentido na situação exibida. A autorização é da API. */
export function acoesDaConta(conta: Conta): AcaoConta[] {
  if (!conta.vinculo) return [];
  if (conta.situacao === 'BLOQUEADA') return ['DESBLOQUEAR'];
  const acoes: AcaoConta[] = [];
  if (conta.email) acoes.push(conta.convite ? 'CONVIDAR' : 'RECUPERAR');
  if (!conta.convite) acoes.push('REVOGAR');
  return [...acoes, 'BLOQUEAR'];
}

export function motivoValido(motivo: string) {
  return motivo.trim().length >= 5;
}
