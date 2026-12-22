/** Turma da instituição, como o gestor a vê: sem convite de matrícula. */
export interface TurmaResumo {
  id: string;
  nome: string;
  disciplina: string;
  periodo: string;
  ativa: boolean;
}

/** Linha de GET /turmas/instituicao. */
export interface TurmaDaInstituicao {
  turma: TurmaResumo;
  professor: string;
  alunos: number;
}

export interface AplicacaoDaTurma {
  id: string;
  titulo: string;
  status: string;
  abertura: string | null;
  encerramento: string | null;
  elegiveis: number;
  entregas: number;
  ausentes: number;
  adesao: number | null;
  participantes: { id: string; nome: string; situacao: string }[];
}

/** GET /turmas/{id}, o mesmo detalhe do professor. */
export interface DetalheDaTurma {
  turma: TurmaResumo;
  alunos: { id: string; nome: string }[];
  historico: { nome: string; entrada: boolean; data: string }[];
  aplicacoes: AplicacaoDaTurma[];
}

export const SITUACOES: Record<string, string> = {
  CONVOCADO: 'Convocado', INICIADO: 'Iniciado', ENTREGUE: 'Entregue', AUTOMATICO: 'Enviado automaticamente',
  DISPENSADO: 'Dispensado', AUSENTE: 'Ausente',
};

/** Resumo das entregas de uma aplicação, como "3 de 4 entregas · 75% de adesão · 1 ausência". */
export function entregas(a: AplicacaoDaTurma): string {
  const adesao = a.adesao === null ? 'sem alunos elegíveis' : `${a.adesao.toLocaleString('pt-BR')}% de adesão`;
  return `${a.entregas} de ${a.elegiveis} ${a.elegiveis === 1 ? 'entrega' : 'entregas'} · ${adesao} · `
    + `${a.ausentes} ${a.ausentes === 1 ? 'ausência' : 'ausências'}`;
}

/** Entregas somadas de todas as aplicações da turma. Nula sem aplicações com alunos elegíveis. */
export function adesaoGeral(d: DetalheDaTurma): number | null {
  const elegiveis = d.aplicacoes.reduce((s, a) => s + a.elegiveis, 0);
  if (!elegiveis) return null;
  return Math.round(d.aplicacoes.reduce((s, a) => s + a.entregas, 0) * 1000 / elegiveis) / 10;
}
