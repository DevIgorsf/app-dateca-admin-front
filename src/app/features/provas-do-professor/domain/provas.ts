export type TipoProva = 'MONTADA' | 'IMPORTADA';
export type SituacaoProva = 'Rascunho' | 'Agendado' | 'Ativo' | 'Encerrado' | 'Retirada';
export type Versoes = 'atuais' | 'anteriores' | 'todas';

/** Linha de GET /prova/professor: só as provas que o professor montou ou importou. */
export interface ProvaDoProfessor {
  id: string;
  titulo: string;
  tipo: TipoProva;
  versao: number;
  versaoAnteriorId: string | null;
  proximaVersaoId: string | null;
  situacao: SituacaoProva;
  visibilidade: 'TODOS' | 'TURMA' | 'AMIGOS';
  turma: { id: string; nome: string } | null;
  abertura: string | null;
  encerramento: string | null;
  criadaEm: string;
  questoes: number;
  entregas: number;
  emAndamento: number;
  relatosAbertos: number;
}

export interface Filtro {
  busca: string;
  tipo: '' | TipoProva;
  /** Id da turma, "sem" para as provas fora de turma ou vazio para todas. */
  turma: string;
  situacao: '' | SituacaoProva;
  versoes: Versoes;
  /** Período pela data de abertura, ou pela criação quando a prova abre na publicação. */
  de: string;
  ate: string;
}

export const FILTRO_INICIAL: Filtro = { busca: '', tipo: '', turma: '', situacao: '', versoes: 'atuais', de: '', ate: '' };

export const TIPOS: Record<TipoProva, string> = { MONTADA: 'Montada', IMPORTADA: 'Importada' };
export const SITUACOES: SituacaoProva[] = ['Rascunho', 'Agendado', 'Ativo', 'Encerrado', 'Retirada'];

const normalizar = (texto: string) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export function dataDeReferencia(p: ProvaDoProfessor): string {
  return p.abertura ?? p.criadaEm.slice(0, 10);
}

export function filtrar(lista: ProvaDoProfessor[], f: Filtro): ProvaDoProfessor[] {
  const busca = normalizar(f.busca);
  return lista.filter(p => {
    const atual = p.proximaVersaoId === null;
    const data = dataDeReferencia(p);
    return (!busca || normalizar(p.titulo).includes(busca) || normalizar(p.turma?.nome ?? '').includes(busca))
      && (!f.tipo || p.tipo === f.tipo)
      && (!f.turma || (f.turma === 'sem' ? !p.turma : p.turma?.id === f.turma))
      && (!f.situacao || p.situacao === f.situacao)
      && (f.versoes === 'todas' || atual === (f.versoes === 'atuais'))
      && (!f.de || data >= f.de) && (!f.ate || data <= f.ate);
  });
}

/** Turmas que aparecem na lista, em ordem de nome, para o filtro. */
export function turmasDasProvas(lista: ProvaDoProfessor[]): { id: string; nome: string }[] {
  const turmas = new Map<string, string>();
  for (const p of lista) if (p.turma) turmas.set(p.turma.id, p.turma.nome);
  return [...turmas].map(([id, nome]) => ({ id, nome })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

export function destino(p: ProvaDoProfessor): string {
  if (p.turma) return 'Turma ' + p.turma.nome;
  return p.visibilidade === 'TODOS' ? 'Pública' : 'Só para convocados';
}

export function versao(p: ProvaDoProfessor): string {
  if (p.proximaVersaoId) return `Versão ${p.versao}, substituída`;
  return p.versao > 1 ? `Versão ${p.versao}, atual` : 'Versão única';
}

/** Rascunho não tem respostas a acompanhar; o relatório e a impressão ficam na tela de desempenho. */
export function temRelatorio(p: ProvaDoProfessor): boolean {
  return p.situacao !== 'Rascunho';
}

/** A importada atual abre no editor de versões; a anterior fica só para consulta. */
export function podeEditar(p: ProvaDoProfessor): boolean {
  return p.tipo === 'IMPORTADA' && p.proximaVersaoId === null && p.situacao !== 'Retirada';
}

/** A montada não muda depois de publicada: o professor duplica e revisa antes de publicar a cópia. */
export function podeDuplicar(p: ProvaDoProfessor): boolean {
  return p.tipo === 'MONTADA';
}

/** Questão da prova montada, no formato do banco, para o montador. */
export interface QuestaoDaComposicao {
  id: string;
  origem: 'PROVA';
  numero: number;
  provaId: string;
  tituloProva: string;
  enunciado: string;
  materia: string | null;
}

/** GET /prova/professor/{id}/composicao. Datas e destinatários ficam para a nova aplicação. */
export interface Composicao {
  titulo: string;
  disciplina: string;
  dificuldade: 'Fácil' | 'Médio' | 'Difícil';
  duracaoMinutos: number | null;
  embaralharAlternativas: boolean;
  gabaritoAoFinal: boolean;
  questoes: QuestaoDaComposicao[];
}

export function tituloDaCopia(titulo: string): string {
  const copia = titulo.endsWith(' (cópia)') ? titulo : titulo + ' (cópia)';
  return copia.slice(0, 255);
}

export interface Agenda {
  andamento: ProvaDoProfessor[];
  proximas: ProvaDoProfessor[];
  rascunhos: ProvaDoProfessor[];
  revisar: ProvaDoProfessor[];
}

/** O que pede atenção agora, só nas versões atuais. */
export function agenda(lista: ProvaDoProfessor[]): Agenda {
  const atuais = lista.filter(p => p.proximaVersaoId === null);
  const porData = (a: ProvaDoProfessor, b: ProvaDoProfessor) => dataDeReferencia(a).localeCompare(dataDeReferencia(b));
  return {
    andamento: atuais.filter(p => p.situacao === 'Ativo')
      .sort((a, b) => (a.encerramento ?? '9999').localeCompare(b.encerramento ?? '9999')),
    proximas: atuais.filter(p => p.situacao === 'Agendado').sort(porData),
    rascunhos: atuais.filter(p => p.situacao === 'Rascunho'),
    revisar: atuais.filter(p => p.situacao === 'Encerrado' && p.relatosAbertos > 0),
  };
}

export function vazia(a: Agenda): boolean {
  return !a.andamento.length && !a.proximas.length && !a.rascunhos.length && !a.revisar.length;
}

export interface Resumo {
  andamento: number;
  proximas: number;
  entregas: number;
  relatos: number;
}

/** Números do painel do professor, só nas versões atuais. */
export function resumo(lista: ProvaDoProfessor[]): Resumo {
  const atuais = lista.filter(p => p.proximaVersaoId === null);
  const somar = (campo: 'entregas' | 'relatosAbertos') => atuais.reduce((t, p) => t + p[campo], 0);
  return {
    andamento: atuais.filter(p => p.situacao === 'Ativo').length,
    proximas: atuais.filter(p => p.situacao === 'Agendado').length,
    entregas: somar('entregas'),
    relatos: somar('relatosAbertos'),
  };
}
