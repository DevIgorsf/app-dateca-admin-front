import { SituacaoInstituicao } from './instituicao';

export type PapelNaInstituicao = 'GESTOR' | 'PROFESSOR' | 'ALUNO';
/** VENCIDO é um convite pendente fora do prazo de 7 dias. */
export type EstadoConvite = 'PENDENTE' | 'VENCIDO' | 'ACEITO' | 'RECUSADO' | 'CANCELADO';

export interface Vagas {
  total: number;
  /** Participantes e convites pendentes no prazo. */
  ocupadas: number;
}

export interface Pessoa {
  id: number;
  papel: PapelNaInstituicao;
  nome: string;
  email: string;
  entrouEm: string;
}

export interface ConviteItem {
  id: number;
  papel: PapelNaInstituicao;
  email: string;
  estado: EstadoConvite;
  criadoEm: string;
  expiraEm: string;
}

/** Vagas nulas quando não há contrato vigente. */
export interface Pessoas {
  instituicao: number;
  nome: string;
  situacao: SituacaoInstituicao;
  professores: Vagas | null;
  alunos: Vagas | null;
  contratoAte: string | null;
  membros: Pessoa[];
  convites: ConviteItem[];
}

export interface MeuConvite {
  id: number;
  instituicao: string;
  papel: PapelNaInstituicao;
  expiraEm: string;
}

export interface Participacao {
  instituicao: number;
  nome: string;
  papel: PapelNaInstituicao;
  desde: string;
  /** Último dia do contrato vigente, como 2027-06-30. Nulo para o gestor e sem contrato vigente. */
  acessoAte: string | null;
}

export interface Minha {
  participacao: Participacao | null;
  convites: MeuConvite[];
}

export interface ConviteAberto {
  instituicao: string;
  papel: PapelNaInstituicao;
  email: string;
  estado: EstadoConvite;
  expiraEm: string;
}

export interface NovaConta {
  nome: string;
  telefone: string;
  matricula: string;
  senha: string;
  confirmacao: string;
}

/** Rotas de leitura e de escrita: as da administração para uma instituição, ou as do gestor. */
export interface Origem {
  leitura: string;
  base: string;
}

export const ORIGEM_GESTAO: Origem = { leitura: '/gestao', base: '/gestao' };

export function origemDaAdministracao(id: number): Origem {
  return { leitura: `/instituicoes/${id}/pessoas`, base: `/instituicoes/${id}` };
}

export const PAPEIS: Record<PapelNaInstituicao, string> = { GESTOR: 'Gestor', PROFESSOR: 'Professor', ALUNO: 'Aluno' };
export const ESTADOS: Record<EstadoConvite, string> = {
  PENDENTE: 'Pendente', VENCIDO: 'Vencido', ACEITO: 'Aceito', RECUSADO: 'Recusado', CANCELADO: 'Cancelado',
};

const EMAIL = /^[^@\s]{1,64}@[^@\s.]+(\.[^@\s.]+)+$/;

/** Mesma conferência da API, que também ignora maiúsculas e espaços nas pontas. */
export function emailValido(valor: string): boolean {
  const email = valor.trim();
  return email.length <= 254 && EMAIL.test(email);
}

export function livres(v: Vagas | null): number {
  return v ? Math.max(0, v.total - v.ocupadas) : 0;
}

/** Motivo para não convidar alguém com esse papel, ou vazio quando cabe. */
export function impedimento(p: Pessoas, papel: PapelNaInstituicao): string {
  if (p.situacao !== 'ATIVA') return 'A instituição está inativa.';
  if (papel === 'GESTOR') return '';
  const vagas = papel === 'PROFESSOR' ? p.professores : p.alunos;
  if (!vagas) return 'Sem contrato vigente, não há vagas para convidar professores e alunos.';
  return livres(vagas) ? '' : `Todas as vagas de ${papel === 'PROFESSOR' ? 'professor' : 'aluno'} estão ocupadas ou reservadas.`;
}

export function textoVagas(v: Vagas | null): string {
  if (!v) return 'sem contrato vigente';
  return `${v.ocupadas} de ${v.total} ${v.total === 1 ? 'ocupada' : 'ocupadas'}`;
}

export function contaValida(c: NovaConta, papel: PapelNaInstituicao): boolean {
  const senha = c.senha.length >= 12 && !!c.senha.trim() && new TextEncoder().encode(c.senha).length <= 72 && c.senha === c.confirmacao;
  const professor = papel !== 'PROFESSOR' || (!!c.telefone.trim() && c.telefone.trim().length <= 30 && /^\d{1,18}$/.test(c.matricula.trim())
    && Number(c.matricula) > 0);
  return !!c.nome.trim() && c.nome.trim().length <= 255 && senha && professor;
}

export function quantos(membros: Pessoa[], papel: PapelNaInstituicao): number {
  return membros.filter(m => m.papel === papel).length;
}

/** O que a vaga libera agora. Nulo para o gestor, que não ocupa vaga. */
export function textoDoAcesso(p: Participacao): string | null {
  if (p.papel === 'GESTOR') return null;
  return p.acessoAte ? `Sua vaga libera o banco de questões do contrato, sem limite, até ${p.acessoAte.split('-').reverse().join('/')}.`
    : 'A instituição está sem contrato vigente: por enquanto, a vaga não libera o banco de questões.';
}
