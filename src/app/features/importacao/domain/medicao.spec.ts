import { MedicaoDaEstacao, PAUSA_MAXIMA_MS, perdeuFigura } from './medicao';
import type { QuestaoRevisao } from './conferencia';

function questao(numero: number, extra: Partial<QuestaoRevisao> = {}): QuestaoRevisao {
  return {
    number: numero, statement: 'Enunciado', annulled: false, correctAlternativeLabel: 'A', sourcePageNumber: null,
    needsReview: false, images: [], alternatives: [{ label: 'A', text: 'um' }, { label: 'B', text: 'dois' }], ...extra,
  } as QuestaoRevisao;
}

describe('Medição da estação', () => {
  it('soma o tempo entre interações sem contar as pausas longas', () => {
    const m = new MedicaoDaEstacao();
    m.tocar(0);
    m.tocar(30_000);
    m.tocar(30_000 + PAUSA_MAXIMA_MS + 1);
    m.tocar(30_000 + PAUSA_MAXIMA_MS + 1 + 2_500);
    const envio = m.retirar([], true);
    expect(envio.segundos).toBe(32);
    // O meio segundo que sobrou segue para o próximo envio.
    m.tocar(30_000 + PAUSA_MAXIMA_MS + 1 + 3_000);
    expect(m.retirar([], true).segundos).toBe(1);
  });

  it('zera os acréscimos ao enviar e os devolve se o envio falhar', () => {
    const m = new MedicaoDaEstacao();
    m.corrigiu();
    m.corrigiu();
    m.leuComOcr(3);
    m.anexou();
    expect(m.pendente).toBeTrue();
    const envio = m.retirar([questao(1)], true, 1);
    expect(envio).toEqual({ segundos: 0, correcoes: 2, paginasOcr: 3, figurasAnexadas: 1, questoes: 1,
      figurasPerdidas: 0, divergencias: null, comPdf: true, aprovadas: 1 });
    expect(m.pendente).toBeFalse();
    m.devolver(envio);
    expect(m.retirar([], false).correcoes).toBe(2);
  });

  it('conta as respostas do gabarito trocadas na revisão, inclusive a anulação', () => {
    const m = new MedicaoDaEstacao();
    const lista = [questao(1), questao(2), questao(3, { annulled: true }), questao(4)];
    m.aplicouGabarito(new Map([[1, 'A'], [2, 'A'], [3, 'X'], [4, 'X'], [9, 'B']]));
    lista[1].correctAlternativeLabel = 'B';
    expect(m.divergencias(lista)).toBe(2);
    m.reiniciar();
    expect(m.divergencias(lista)).toBeNull();
  });

  it('reconhece o enunciado que cita uma figura ausente', () => {
    expect(perdeuFigura(questao(1, { statement: 'Observe a imagem e responda.' }))).toBeTrue();
    expect(perdeuFigura(questao(1, { statement: 'O gráfico abaixo mostra a curva.' }))).toBeTrue();
    expect(perdeuFigura(questao(1, { statement: 'Com base na figura, assinale.' }))).toBeTrue();
    expect(perdeuFigura(questao(1, { statement: 'Solicitou exame de imagem do tórax.' }))).toBeFalse();
    expect(perdeuFigura(questao(1, { statement: 'Observe a figura.',
      images: [{ id: 'i1', contentType: 'image/png' }] as QuestaoRevisao['images'] }))).toBeFalse();
  });
});
