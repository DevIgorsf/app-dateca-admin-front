export type SituacaoInstituicao = 'ATIVA' | 'INATIVA';
export type SituacaoContrato = 'AGENDADO' | 'VIGENTE' | 'ENCERRADO';

export interface SegmentoDoContrato {
  id: number;
  nome: string;
}

export interface Contrato {
  id: number;
  situacao: SituacaoContrato;
  /** Dias no fuso dos alunos, os dois inclusivos, como 2027-03-01. */
  inicio: string;
  fim: string;
  vagasProfessor: number;
  vagasAluno: number;
  segmentos: SegmentoDoContrato[];
  observacao: string;
  encerradoEm: string | null;
  encerradoPor: number | null;
  motivoEncerramento: string | null;
}

export interface Instituicao {
  id: number;
  nome: string;
  documento: string | null;
  situacao: SituacaoInstituicao;
  criadaEm: string;
  vigente: Contrato | null;
  proximo: Contrato | null;
}

export interface EventoInstituicao {
  autor: number;
  acao: string;
  anterior: string;
  posterior: string;
  data: string;
}

export interface Ficha {
  instituicao: Instituicao;
  contratos: Contrato[];
  historico: EventoInstituicao[];
}

export interface SegmentoDoBanco {
  id: number;
  nome: string;
  situacao: 'RASCUNHO' | 'ATIVO' | 'INATIVO';
}

export interface PedidoContrato {
  inicio: string;
  fim: string;
  vagasProfessor: number;
  vagasAluno: number;
  segmentos: number[];
  observacao: string;
}

export const VAGAS_MAXIMAS = 100000;
export const SITUACAO_CONTRATO: Record<SituacaoContrato, string> = { AGENDADO: 'Agendado', VIGENTE: 'Vigente', ENCERRADO: 'Encerrado' };
export const ACOES: Record<string, string> = {
  CRIAR: 'Cadastro', EDITAR: 'Edição', CONTRATAR: 'Novo contrato', EDITAR_CONTRATO: 'Contrato alterado', ENCERRAR: 'Contrato encerrado',
  CONVIDAR: 'Convite enviado', CANCELAR_CONVITE: 'Convite cancelado', ACEITAR: 'Convite aceito', RECUSAR: 'Convite recusado',
  SAIR: 'Saída', REMOVER: 'Remoção',
};

/** 11222333000181 vira 11.222.333/0001-81. */
export function formatarCnpj(d: string | null): string {
  if (!d) return '';
  return d.length === 14 ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : d;
}

/** Mesma conferência da API: vazio ou 14 dígitos com os verificadores corretos. */
export function cnpjValido(valor: string): boolean {
  const d = valor.replace(/[.\-/\s]/g, '');
  if (!d) return true;
  if (!/^\d{14}$/.test(d) || new Set(d).size === 1) return false;
  const digito = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (((n - i - 1) % 8) + 2);
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  return digito(12) === Number(d[12]) && digito(13) === Number(d[13]);
}

const vaga = (n: number) => Number.isInteger(n) && n >= 0 && n <= VAGAS_MAXIMAS;

export function contratoValido(p: PedidoContrato): boolean {
  return !!p.inicio && !!p.fim && p.fim >= p.inicio && vaga(p.vagasProfessor) && vaga(p.vagasAluno)
    && p.vagasProfessor + p.vagasAluno > 0 && p.segmentos.length > 0 && p.observacao.length <= 300;
}

export function pedidoDe(c: Contrato): PedidoContrato {
  return { inicio: c.inicio, fim: c.fim, vagasProfessor: c.vagasProfessor, vagasAluno: c.vagasAluno,
    segmentos: c.segmentos.map(s => s.id), observacao: c.observacao };
}

/** Data no formato do campo de data, no fuso dos alunos. */
export function dataDoCampo(data: Date): string {
  return data.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
}

/** Novo contrato: de hoje a um ano depois, com os segmentos ativos. */
export function novoPedido(hoje: Date, segmentos: SegmentoDoBanco[]): PedidoContrato {
  const fim = new Date(hoje);
  fim.setFullYear(fim.getFullYear() + 1);
  fim.setDate(fim.getDate() - 1);
  return { inicio: dataDoCampo(hoje), fim: dataDoCampo(fim), vagasProfessor: 1, vagasAluno: 30,
    segmentos: segmentos.filter(s => s.situacao === 'ATIVO').map(s => s.id), observacao: '' };
}

/** 2027-03-01 vira 01/03/2027, sem passar por fuso. */
export function dia(data: string): string {
  const [a, m, d] = data.split('-');
  return `${d}/${m}/${a}`;
}

export function vagas(c: Contrato): string {
  return `${c.vagasProfessor} ${c.vagasProfessor === 1 ? 'vaga' : 'vagas'} de professor · ${c.vagasAluno} ${c.vagasAluno === 1 ? 'vaga' : 'vagas'} de aluno`;
}

export function nomesDosSegmentos(c: Contrato): string {
  return c.segmentos.map(s => s.nome).join(', ');
}
