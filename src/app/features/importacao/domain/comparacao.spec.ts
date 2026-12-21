import { comparar } from './comparacao';
import type { QuestaoRevisao } from './conferencia';

function questao(id: string, number: number): QuestaoRevisao {
  return { id, number, statement: 'Pergunta', correctAlternativeLabel: 'A',
    alternatives: [{ label: 'A', text: 'Sim' }, { label: 'B', text: 'Não' }],
    sourcePageNumber: null, needsReview: false, annulled: false, images: [] };
}

function prova(...questions: QuestaoRevisao[]) {
  return { importJobId: 'job', title: 'Prova', institution: null, year: 2026, subjectArea: null, edition: null, questions };
}

describe('Comparação da versão publicada com o rascunho', () => {
  it('mantém a identidade ao renumerar e destaca a mudança de gabarito', () => {
    const antes = questao('1', 1);
    const depois = { ...antes, number: 7, correctAlternativeLabel: 'B' };
    const diff = comparar(prova(antes), prova(depois));
    expect(diff.alteradas).toBe(1);
    expect(diff.gabaritos).toBe(1);
    expect(diff.itens[0].campos.map(c => c.nome)).toEqual(['Gabarito', 'Número']);
  });

  it('distingue remoção e inclusão de uma questão com o mesmo número', () => {
    const q = questao('2', 2);
    const diff = comparar(prova(questao('1', 1), q), prova(q, { ...questao('3', 1), id: undefined }));
    expect(diff.removidas).toBe(1);
    expect(diff.adicionadas).toBe(1);
    expect(diff.alteradas).toBe(0);
  });

  it('não confunde o deslocamento por uma inserção com mudança de ordem', () => {
    const a = questao('1', 1), b = questao('2', 2);
    expect(comparar(prova(a, b), prova(questao('3', 3), a, b)).alteradas).toBe(0);
    expect(comparar(prova(a, b), prova(b, a)).alteradas).toBe(2);
  });

  it('registra anulação, texto-base, figura movida, alternativas e dados da prova', () => {
    const a = questao('1', 1);
    a.images.push({ id: 'fig', contentType: 'image/png' });
    const b = { ...a, annulled: true, sharedText: { groupId: 'g', text: 'Caso' },
      alternatives: a.alternatives.slice(0, 1), images: [{ ...a.images[0], alternativeLabel: 'A' }] };
    const diff = comparar(prova(a), { ...prova(b), year: 2027 });
    expect(diff.dados[0].nome).toBe('Ano');
    expect(diff.itens[0].campos.map(c => c.nome)).toEqual(['Gabarito', 'Texto-base', 'Alternativa B', 'Figura 1']);
  });

  it('ignora a marca de revisão interna e os espaços descartados do título', () => {
    const a = questao('1', 1);
    expect(comparar(prova(a), { ...prova({ ...a, needsReview: true }), title: 'Prova ' }).semMudancas).toBeTrue();
  });
});
