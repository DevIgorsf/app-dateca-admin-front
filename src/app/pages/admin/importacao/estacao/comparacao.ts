import type { ExamDraftReviewView } from 'src/app/interfaces/importacao';
import type { QuestaoRevisao } from './conferencia';

type Prova = Omit<ExamDraftReviewView, 'questions'> & { questions: QuestaoRevisao[] };
type Campo = { nome: string; antes: string; depois: string };
type Mudanca = {
  tipo: 'Adicionada' | 'Removida' | 'Alterada';
  numero: number | null;
  indice?: number;
  campos: Campo[];
  resumo: string;
  gabarito: boolean;
};

function compararCampo(campos: Campo[], nome: string, a: unknown, b: unknown) {
  const antes = String(a ?? '');
  const depois = String(b ?? '');
  if (antes !== depois) campos.push({ nome, antes, depois });
}

function resposta(q: QuestaoRevisao) {
  return q.annulled ? 'Anulada' : q.correctAlternativeLabel || 'Sem resposta';
}

function diferencas(a: QuestaoRevisao, b: QuestaoRevisao) {
  const campos: Campo[] = [];
  compararCampo(campos, 'Gabarito', resposta(a), resposta(b));
  compararCampo(campos, 'Número', a.number, b.number);
  compararCampo(campos, 'Enunciado', a.statement, b.statement);
  compararCampo(campos, 'Texto-base', a.sharedText?.text, b.sharedText?.text);
  if (a.sharedText?.text === b.sharedText?.text && a.sharedText?.groupId !== b.sharedText?.groupId) {
    campos.push({ nome: 'Vínculo do texto-base', antes: 'Grupo original', depois: 'Outro grupo' });
  }
  compararCampo(campos, 'Classificação', a.topic, b.topic);
  compararCampo(campos, 'Página do PDF', a.sourcePageNumber, b.sourcePageNumber);
  const letras = new Set([...a.alternatives, ...b.alternatives].map(alt => alt.label));
  for (const letra of letras) {
    const anterior = a.alternatives.find(alt => alt.label === letra);
    const atual = b.alternatives.find(alt => alt.label === letra);
    compararCampo(campos, 'Alternativa ' + letra, anterior && (anterior.text || 'Sem texto'), atual && (atual.text || 'Sem texto'));
  }
  const figuras = [...new Set([...a.images, ...b.images].map(img => img.id))];
  for (const [i, id] of figuras.entries()) {
    const destino = (q: QuestaoRevisao) => {
      const img = q.images.find(f => f.id === id);
      return img ? (img.alternativeLabel ? 'Alternativa ' + img.alternativeLabel : 'Enunciado') : '';
    };
    compararCampo(campos, 'Figura ' + (i + 1), destino(a), destino(b));
  }
  return campos;
}

export function comparar(publicada: Prova, rascunho: Prova) {
  const dados: Campo[] = [];
  compararCampo(dados, 'Título', publicada.title, rascunho.title?.trim());
  compararCampo(dados, 'Instituição', publicada.institution, rascunho.institution);
  compararCampo(dados, 'Ano', publicada.year, rascunho.year);
  compararCampo(dados, 'Edição', publicada.edition, rascunho.edition);
  compararCampo(dados, 'Área', publicada.subjectArea, rascunho.subjectArea);
  const anteriores = new Map(publicada.questions.map(q => [q.id, q]));
  // Compara a ordem relativa só entre questões mantidas. Inserções não deslocam as demais.
  const mantidas = rascunho.questions.filter(q => q.id && anteriores.has(q.id));
  const ids = new Set(mantidas.map(q => q.id));
  const posicoes = new Map(publicada.questions.filter(q => ids.has(q.id)).map((q, n) => [q.id, n]));
  const itens: Mudanca[] = [];
  for (const [indice, q] of rascunho.questions.entries()) {
    const original = q.id ? anteriores.get(q.id) : undefined;
    const numero = q.number;
    const resumo = q.statement;
    if (!original) {
      itens.push({ tipo: 'Adicionada', numero, indice, resumo, campos: [], gabarito: false });
      continue;
    }
    anteriores.delete(q.id);
    const campos = diferencas(original, q);
    const posicao = posicoes.get(q.id);
    if (posicao !== undefined && mantidas[posicao] !== q) {
      compararCampo(campos, 'Posição na prova', publicada.questions.indexOf(original) + 1, indice + 1);
    }
    if (campos.length) itens.push({ tipo: 'Alterada', numero, indice, resumo, campos,
      gabarito: resposta(original) !== resposta(q) });
  }
  for (const q of anteriores.values()) {
    itens.push({ tipo: 'Removida', numero: q.number, resumo: q.statement, campos: [], gabarito: false });
  }
  return {
    dados, itens, semMudancas: !dados.length && !itens.length,
    adicionadas: itens.filter(i => i.tipo === 'Adicionada').length,
    removidas: anteriores.size,
    alteradas: itens.filter(i => i.tipo === 'Alterada').length,
    gabaritos: itens.filter(i => i.gabarito).length,
  };
}
