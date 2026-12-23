import { HistoricoDoRascunho } from './historico';
import type { QuestaoRevisao, Rascunho } from './conferencia';

function questao(numero: number, extra: Partial<QuestaoRevisao> = {}): QuestaoRevisao {
  return {
    number: numero, statement: 'Enunciado ' + numero, annulled: false, correctAlternativeLabel: 'A',
    sourcePageNumber: null, needsReview: false, images: [],
    alternatives: [{ label: 'A', text: 'um' }, { label: 'B', text: 'dois' }],
    ...extra,
  } as QuestaoRevisao;
}

function rascunho(): Rascunho {
  return {
    importJobId: 'j1', title: 'Redes', institution: null, year: 2026, edition: null, subjectArea: null,
    segmentoId: null, questions: [questao(1, { id: 'q1' }), questao(2)],
  } as unknown as Rascunho;
}

describe('HistoricoDoRascunho', () => {
  it('desfaz e refaz texto, gabarito e dados da prova', () => {
    const r = rascunho();
    const h = new HistoricoDoRascunho();
    h.iniciar(r);
    expect(h.podeDesfazer).toBeFalse();

    r.questions[0].statement = 'Mudou';
    r.questions[0].correctAlternativeLabel = 'B';
    h.registrar(r);
    r.title = 'Redes 2';

    expect(h.desfazer(r)).toBeTrue();
    expect(r.title).toBe('Redes');
    expect(r.questions[0].statement).toBe('Mudou');
    expect(h.desfazer(r)).toBeTrue();
    expect(r.questions[0].statement).toBe('Enunciado 1');
    expect(r.questions[0].correctAlternativeLabel).toBe('A');
    expect(h.podeDesfazer).toBeFalse();

    expect(h.refazer(r)).toBeTrue();
    expect(r.questions[0].correctAlternativeLabel).toBe('B');
    expect(h.refazer(r)).toBeTrue();
    expect(r.title).toBe('Redes 2');
    expect(h.podeRefazer).toBeFalse();
  });

  it('a questão restaurada mantém o id e as figuras que ganhou depois do passo', () => {
    const r = rascunho();
    const h = new HistoricoDoRascunho();
    h.iniciar(r);
    r.questions[1].statement = 'Editada';
    h.registrar(r);
    // O salvamento dá id à questão nova e a figura chega.
    r.questions[1].id = 'q2';
    r.questions[1].images = [{ id: 'i1', contentType: 'image/png' }] as QuestaoRevisao['images'];
    r.questions[1].alternatives[1].imageIds = ['i1'];

    h.desfazer(r);
    const [, segunda] = r.questions;
    expect(segunda.statement).toBe('Enunciado 2');
    expect(segunda.id).toBe('q2');
    expect(segunda.images.map(i => i.id)).toEqual(['i1']);
    expect(segunda.alternatives[1].imageIds).toEqual(['i1']);
  });

  it('a questão excluída volta como nova, sem id e sem figuras', () => {
    const r = rascunho();
    r.questions[0].images = [{ id: 'i1', contentType: 'image/png' }] as QuestaoRevisao['images'];
    const h = new HistoricoDoRascunho();
    h.iniciar(r);
    r.questions = r.questions.slice(1);

    expect(h.desfazer(r)).toBeTrue();
    expect(r.questions.length).toBe(2);
    expect(r.questions[0].statement).toBe('Enunciado 1');
    expect(r.questions[0].id).toBeUndefined();
    expect(r.questions[0].images).toEqual([]);
  });

  it('uma mudança nova depois de desfazer apaga o que dava para refazer', () => {
    const r = rascunho();
    const h = new HistoricoDoRascunho();
    h.iniciar(r);
    r.title = 'A';
    h.registrar(r);
    h.desfazer(r);
    expect(h.podeRefazer).toBeTrue();
    r.title = 'B';
    expect(h.refazer(r)).toBeFalse();
    expect(r.title).toBe('B');
    expect(h.podeRefazer).toBeFalse();
    expect(h.desfazer(r)).toBeTrue();
    expect(r.title).toBe('Redes');
  });

  it('guarda no máximo o limite de passos', () => {
    const r = rascunho();
    const h = new HistoricoDoRascunho(3);
    h.iniciar(r);
    for (const t of ['1', '2', '3', '4']) { r.title = t; h.registrar(r); }
    let voltas = 0;
    while (h.desfazer(r)) voltas++;
    expect(voltas).toBe(2);
    expect(r.title).toBe('2');
  });
});
