import type { ExamDraftReviewView, QuestionImageView, UpdateQuestionDraftCommand } from './importacao';

export type QuestaoRevisao = UpdateQuestionDraftCommand & {
  needsReview: boolean;
  images: QuestionImageView[];
  topic?: string | null;
};

/** Rascunho em edição. As questões ainda não salvas não têm id. */
export type Rascunho = Omit<ExamDraftReviewView, 'questions'> & { questions: QuestaoRevisao[] };

function normalizar(texto: string) {
  return texto.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');
}

/** A palavra interrompida com "…" antes da quebra: o próprio PDF cortou a linha. No fim do texto pode ser do autor. */
const LINHA_CORTADA = /\p{L}(?:…|\.{3})[ \t]*\r?\n\s*\S/u;
const REPETICAO = 20;

/** O mesmo trecho colado duas vezes. A API recusa pelos mesmos critérios (ConferenciaDoTexto). */
function trechoRepetido(texto: string) {
  const palavras = texto.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const vistos = new Set<string>();
  for (let i = 0; i + REPETICAO <= palavras.length; i++) {
    const trecho = palavras.slice(i, i + REPETICAO).join(' ');
    if (vistos.has(trecho)) return true;
    vistos.add(trecho);
  }
  return false;
}

export function conferir(questoes: QuestaoRevisao[]) {
  const numeros = new Map<number, number>();
  const iguais = new Map<string, number[]>();
  const textos = questoes.map(q => normalizar(q.statement));
  const chaves = questoes.map((q, i) => normalizar(q.sharedText?.text ?? '') + '\n' + textos[i]);
  questoes.forEach((q, i) => {
    if (q.number && Number.isInteger(q.number) && q.number > 0)
      numeros.set(q.number, (numeros.get(q.number) ?? 0) + 1);
    if (textos[i]) {
      const grupo = iguais.get(chaves[i]) ?? [];
      grupo.push(i);
      iguais.set(chaves[i], grupo);
    }
  });

  // Representar lacunas por intervalos evita criar uma lista enorme para um número digitado errado.
  let anterior = 0;
  const lacunas = new Map<number, string>();
  for (const n of [...numeros.keys()].sort((a, b) => a - b)) {
    if (n > anterior + 1)
      lacunas.set(n, n === anterior + 2 ? 'Falta o número ' + (n - 1) : 'Faltam os números ' + (anterior + 1) + ' a ' + (n - 1));
    anterior = n;
  }

  const frequencias = new Map<number, number>();
  for (const q of questoes) {
    const n = q.alternatives.length;
    frequencias.set(n, (frequencias.get(n) ?? 0) + 1);
  }
  const padrao = [...frequencias].find(([, total]) => total >= 3 && total > questoes.length / 2)?.[0];
  const itens = questoes.map((q, indice) => {
    const erros: string[] = [];
    const avisos: string[] = [];
    if (!q.number || !numeros.has(q.number)) erros.push('Número inválido');
    else {
      if (numeros.get(q.number)! > 1) erros.push('Número repetido');
      const lacuna = lacunas.get(q.number);
      if (lacuna) avisos.push(lacuna);
    }
    if (q.needsReview) erros.push('Marcada para revisar');
    if (!textos[indice]) erros.push('Sem enunciado');
    if ([q.statement, ...q.alternatives.map(a => a.text)].some(s => LINHA_CORTADA.test(s)))
      erros.push('Linha cortada com “…”. Complete pelo PDF');
    if (trechoRepetido(q.statement)) erros.push('Trecho repetido no enunciado');
    const grupo = iguais.get(chaves[indice]);
    if (grupo && grupo.length > 1) {
      const outro = grupo[0] === indice ? grupo[1] : grupo[0];
      avisos.push('Mesmo enunciado da questão ' + (questoes[outro].number ?? 'sem número'));
    }
    const alternativas = q.alternatives.map(a => normalizar(a.text));
    if (alternativas.length < 2 || q.alternatives.some((a, i) => a.label !== 'ABCDE'[i]))
      erros.push('Confira a sequência das alternativas');
    else if (padrao && alternativas.length < padrao)
      avisos.push('Confira se falta uma alternativa. A maioria das questões tem ' + padrao);
    const vazias = q.alternatives.filter((a, i) => !alternativas[i] && !q.images.some(img => img.alternativeLabel === a.label)).map(a => a.label);
    if (vazias.length) erros.push('Alternativas vazias (' + vazias.join(', ') + ')');
    const preenchidas = alternativas.filter(Boolean);
    if (new Set(preenchidas).size !== preenchidas.length) avisos.push('Alternativas com texto repetido');
    if (!q.annulled && !q.alternatives.some(a => a.label === q.correctAlternativeLabel))
      erros.push('Sem gabarito válido');

    if (q.sharedText && !q.sharedText.text.trim()) erros.push('Texto-base vazio');
    const partes = [q.sharedText?.text ?? '', q.statement, ...q.alternatives.map(a => a.text)];
    if (!q.images.length && partes.some(s =>
      /\b(?:figura|imagem|gráfico|tabela|ilustração|radiografia|fotografia|traçado|eletrocardiograma)\s+(?:a seguir|abaixo|acima|anex[oa]|apresentad[oa]|mostrad[oa]|\d+)|\b(?:observe|analise|veja|conforme)\s+(?:a|o)\s+(?:figura|imagem|gráfico|tabela|ilustração|radiografia|traçado)\b/iu.test(s)))
      avisos.push('Possível referência a figura sem anexo');
    if (partes.some(s => /(?:\p{L}[-‐…]|[,;]|(?:^|\s)(?:de|do|da|dos|das|que|para|com|ou|uma|por|em|no|na))\s*$/iu.test(s)))
      avisos.push('Possível trecho cortado');
    if (partes.some(s => /(?:p[áa]ginas?\s*\d+\s*(?:\/|de)\s*\d+|^.{0,65}\b(?:19|20)\d{2}\b.{0,45}\|\s*R\d+\s*$|^\s*quest[aã]o\s+\d+[.:)]?\s*$)/im.test(s)))
      avisos.push('Possível cabeçalho ou rodapé');
    return { q, indice, erros, avisos, pendente: !!(erros.length || avisos.length) };
  });
  return {
    itens,
    erros: itens.filter(i => i.erros.length).length,
    avisos: itens.filter(i => i.avisos.length).length,
    pendentes: itens.filter(i => i.pendente),
    semTema: questoes.filter(q => !q.topic?.trim()).length,
    imagens: questoes.reduce((n, q) => n + q.images.length, 0),
    ativas: itens.filter(i => !i.q.annulled),
    respondidas: itens.filter(i => !i.q.annulled && i.q.alternatives.some(a => a.label === i.q.correctAlternativeLabel)).length,
  };
}
export type Conferencia = ReturnType<typeof conferir>;
