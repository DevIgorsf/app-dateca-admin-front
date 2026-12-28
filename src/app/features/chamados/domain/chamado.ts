export type TipoChamado = 'PROBLEMA_PLATAFORMA' | 'ERRO_QUESTAO' | 'DUVIDA_PLATAFORMA';
export type StatusChamado = 'ABERTO' | 'EM_ANALISE' | 'AGUARDANDO_ALUNO' | 'RESOLVIDO';
export type PrioridadeChamado = 'BAIXA' | 'NORMAL' | 'ALTA' | 'URGENTE';
export type OrdemDaFila = 'PRIORIDADE' | 'RECENTES' | 'ANTIGOS';

export interface Pessoa {
  conta: number;
  nome: string;
}

/** GET /admin/chamados */
export interface ItemDaFila {
  id: number;
  tipo: TipoChamado;
  status: StatusChamado;
  prioridade: PrioridadeChamado;
  aluno: string;
  responsavel: Pessoa | null;
  trecho: string;
  criadoEm: string;
  atualizadoEm: string;
}

export interface MensagemDoChamado {
  id: number;
  daAdministracao: boolean;
  /** Nota que só a administração vê. */
  interna: boolean;
  autor: string;
  texto: string;
  criadaEm: string;
  anexos: { id: number; tipo: string; tamanho: number }[];
}

/** GET /admin/chamados/{id} */
export interface Chamado {
  id: number;
  tipo: TipoChamado;
  status: StatusChamado;
  prioridade: PrioridadeChamado;
  /** Devolvida nas mudanças: se outra pessoa mexeu antes, o servidor recusa com 409. */
  revisao: number;
  aluno: Pessoa & { matricula: string | null; email: string | null };
  responsavel: Pessoa | null;
  motivo: string | null;
  questao: { id: string; prova: string; titulo: string; numero: number; trecho: string } | null;
  outrosAbertos: number;
  gabaritoRetido: boolean;
  situacaoDaCorrecao: string | null;
  tecnicos: { rota: string | null; navegador: string | null; tela: string | null; versaoApp: string | null };
  criadoEm: string;
  resolvidoEm: string | null;
  mensagens: MensagemDoChamado[];
  historico: { anterior: StatusChamado | null; novo: StatusChamado; autor: string; data: string }[];
}

export const TIPOS: Record<TipoChamado, string> = {
  PROBLEMA_PLATAFORMA: 'Problema na plataforma',
  ERRO_QUESTAO: 'Erro em questão',
  DUVIDA_PLATAFORMA: 'Dúvida de uso',
};

export const STATUS: Record<StatusChamado, string> = {
  ABERTO: 'Aberto',
  EM_ANALISE: 'Em análise',
  AGUARDANDO_ALUNO: 'Aguardando aluno',
  RESOLVIDO: 'Resolvido',
};

export const PRIORIDADES: Record<PrioridadeChamado, string> = { URGENTE: 'Urgente', ALTA: 'Alta', NORMAL: 'Normal', BAIXA: 'Baixa' };

export const ORDENS: Record<OrdemDaFila, string> = {
  PRIORIDADE: 'Prioridade', RECENTES: 'Mais recentes', ANTIGOS: 'Mais antigos',
};

export const MOTIVOS: Record<string, string> = {
  GABARITO: 'Gabarito errado', ENUNCIADO: 'Enunciado ou alternativas', IMAGEM: 'Imagem',
  DESATUALIZADA: 'Conteúdo desatualizado', OUTRO: 'Outro',
};

/** As mudanças que o servidor aceita da administração. O resolvido só o aluno reabre. */
export const PROXIMOS: Record<StatusChamado, { novo: StatusChamado; rotulo: string }[]> = {
  ABERTO: [{ novo: 'EM_ANALISE', rotulo: 'Iniciar análise' }],
  EM_ANALISE: [{ novo: 'AGUARDANDO_ALUNO', rotulo: 'Aguardar aluno' }, { novo: 'RESOLVIDO', rotulo: 'Resolver' }],
  AGUARDANDO_ALUNO: [{ novo: 'RESOLVIDO', rotulo: 'Resolver' }],
  RESOLVIDO: [],
};

/** Filtros guardados no endereço, para voltar do chamado à mesma fila. */
export const FILTROS = ['tipo', 'status', 'prioridade', 'responsavel', 'de', 'ate', 'busca', 'ordem', 'page', 'size'] as const;
export type Filtros = Partial<Record<(typeof FILTROS)[number], string>>;
/** Valor do filtro de responsável para os chamados que ninguém assumiu. */
export const SEM_RESPONSAVEL = 'sem';

export function parametrosDaFila(filtros: Filtros): Record<string, string> {
  const parametros: Record<string, string> = {};
  for (const nome of FILTROS) {
    const valor = filtros[nome]?.trim();
    if (!valor) continue;
    if (nome === 'responsavel' && valor === SEM_RESPONSAVEL) parametros['semResponsavel'] = 'true';
    else parametros[nome] = valor;
  }
  return parametros;
}

export const TEXTO_MAXIMO = 4000;

/** Motivo da recusa, ou vazio. O servidor confere de novo pelo conteúdo do arquivo. */
export function recusaDasImagens(arquivos: { type: string; size: number }[]): string {
  if (arquivos.length > 3) return 'Envie até 3 imagens por mensagem.';
  if (arquivos.some(a => !['image/png', 'image/jpeg', 'image/webp'].includes(a.type))) return 'Envie imagens PNG, JPG ou WebP.';
  if (arquivos.some(a => a.size > 5 * 1024 * 1024)) return 'Cada imagem pode ter até 5 MB.';
  return '';
}
