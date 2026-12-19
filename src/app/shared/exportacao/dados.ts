import { Student } from '../../interfaces/student';
import { Professor } from '../../interfaces/professor';
import { Course } from '../../interfaces/course';
import { QuestaoBanco } from '../../interfaces/banco-questoes';
import { ProvaAdminResumo, ProvaRankingItem, ProvaRelatorio } from '../../interfaces/prova';
import { Evolucao } from '../../interfaces/desempenho';
import { Planilha } from './planilha';

const percentual = (n: number | null) => n == null ? null : Number((n * 100).toFixed(2));

export function alunos(lista: Student[]): Planilha {
  return { nome: 'alunos', colunas: ['Matrícula', 'Nome', 'E-mail', 'Telefone', 'Semestre'],
    linhas: lista.map(a => [a.registrationNumber, a.name, a.email, a.phone, a.semester]) };
}

export function professores(lista: Professor[]): Planilha {
  return { nome: 'professores', colunas: ['Matrícula', 'Nome', 'E-mail', 'Telefone'],
    linhas: lista.map(p => [p.registrationNumber, p.name, p.email, p.phone]) };
}

export function materias(lista: Course[]): Planilha {
  return { nome: 'materias', colunas: ['Código', 'Matéria', 'Semestre', 'Professores'],
    linhas: lista.map(m => [m.code, m.name, m.semester, m.professorList?.map(p => p.name).join(', ')]) };
}

export function questoes(lista: QuestaoBanco[]): Planilha {
  return { nome: 'questoes', colunas: ['Origem', 'Prova', 'Número', 'Enunciado', 'Matéria', 'Dificuldade declarada',
    'Dificuldade calibrada', 'Dificuldade efetiva', 'Respostas', 'Acertos', 'Acertos (%)'],
    linhas: lista.map(q => [q.origem, q.tituloProva, q.numero, q.enunciado, q.materia, q.dificuldadeDeclarada,
      q.dificuldadeCalibrada, q.dificuldadeEfetiva, q.respostas, q.acertos, percentual(q.taxaAcerto)]) };
}

export function provas(lista: ProvaAdminResumo[]): Planilha {
  return { nome: 'provas', colunas: ['Título', 'Disciplina', 'Dificuldade', 'Status', 'Visibilidade',
    'Participantes', 'Questões', 'Criador', 'Criada em', 'Abertura', 'Encerramento'],
    linhas: lista.map(p => [p.titulo, p.disciplina, p.dificuldade, p.status, p.visibilidade, p.participantes,
      p.totalQuestoes, p.criadorNome, p.criadaEm, p.dataAbertura, p.dataEncerramento]) };
}

export function ranking(id: string, lista: ProvaRankingItem[]): Planilha {
  return { nome: 'ranking-' + id, colunas: ['Posição', 'Aluno', 'Acertos', 'Pontuação', 'Respondido em'],
    linhas: lista.map(r => [r.posicao, r.nomeAluno, r.acertos, r.pontuacao, r.respondidoEm]) };
}

export function relatorio(r: ProvaRelatorio): Planilha {
  const letras = ['A', 'B', 'C', 'D', 'E'];
  return { nome: 'relatorio-' + r.provaId, colunas: ['Questão', 'Enunciado', 'Gabarito', 'Acertos', 'Erros',
    'Em branco', 'Acertos (%)', 'Discriminação', 'Distrator mais marcado', ...letras, 'Participantes',
    'Média', 'Mediana', 'Mínimo', 'Máximo', 'Acerto geral (%)', 'Submissões desatualizadas'],
    linhas: r.questoes.map(q => [q.numero, q.enunciado, q.gabarito, q.acertos, q.erros, q.emBranco,
      percentual(q.taxaAcerto), q.indiceDiscriminacao, q.distratorMaisMarcado,
      ...letras.map(l => q.alternativas.find(a => a.letra === l)?.marcacoes), r.participantes,
      r.mediaAcertos, r.medianaAcertos, r.menorAcerto, r.maiorAcerto, percentual(r.taxaAcertoGeral), r.submissoesDesatualizadas]) };
}

export function desempenho(e: Evolucao, id: string | null, atual = false): Planilha {
  return { nome: 'desempenho-' + (id || 'geral') + (atual ? '-atual' : '-historico'), colunas: ['Tópico', 'Semana inicial', 'Semana final',
    'Alunos', 'Respostas', 'Acertos', 'Acertos (%)', 'Tendência', 'Variação (p.p.)'],
    linhas: e.topicos.map(t => [t.topico, e.semanaInicial, e.semanaFinal, t.alunos, t.total, t.acertos,
      percentual(t.taxa), t.tendencia, percentual(t.variacao)]) };
}
