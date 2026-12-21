import { lerTabela } from './infrastructure/arquivos';
import { colunas, limparMargens } from './infrastructure/leitura-pdf';
import { localizar, ordenar } from './domain/organizacao';
import { separarQuestoes } from './domain/extracao';
import type { QuestaoRevisao } from './domain/conferencia';

function criar(number: number): QuestaoRevisao {
  return { number, statement: 'Caso [A]', alternatives: [{ label: 'A', text: 'Caso' }],
    correctAlternativeLabel: 'A', sourcePageNumber: 2, needsReview: false, annulled: false,
    sharedText: { groupId: '1', text: 'Caso clínico' }, images: [] };
}

describe('Ferramentas de produtividade', () => {
  it('move a questão preservando número, resposta e página', () => {
    const q = criar(1), lista = [q, criar(2), criar(3)];
    ordenar(lista, 0, 2);
    expect(lista[2]).toBe(q);
    expect(lista.map(i => i.number)).toEqual([2, 3, 1]);
  });
  it('substitui literalmente e só depois da prévia', () => {
    const q = criar(1);
    const campos = localizar([q], new Set(), '[a]', '$&', false);
    expect(q.statement).toBe('Caso [A]');
    campos[0].aplicar();
    expect(q.statement).toBe('Caso $&');
  });
  it('protege texto-base de questão que não foi selecionada', () => {
    const a = criar(1), b = criar(2);
    localizar([a, b], new Set([a]), 'Caso', 'Teste', true).forEach(r => r.aplicar());
    expect(a.sharedText?.text).toBe('Caso clínico');
    expect(b.statement).toBe('Caso [A]');
    localizar([a, b], new Set(), 'Caso', 'Outro', true).forEach(r => r.aplicar());
    expect(a.sharedText?.text).toBe('Outro clínico');
    expect(b.sharedText).toEqual(a.sharedText);
  });
  it('lê da esquerda para a direita sem intercalar as colunas', () => {
    expect(colunas([{ x: 5, y: 15, texto: 'B' }, { x: 80, y: 5, texto: 'C' }, { x: 5, y: 5, texto: 'A' }], 100))
      .toBe('A\nB\nC');
  });
  it('identifica o espaço entre colunas fora do centro da página', () => {
    const itens = [10, 20, 30].flatMap(y => [
      { x: 2, y, texto: 'A', largura: 17 }, { x: 37, y, texto: 'B', largura: 25 },
    ]);
    expect(colunas(itens, 100)).toBe('A\nA\nA\nB\nB\nB');
  });
  it('limpa margens recorrentes sem apagar linhas iguais do corpo', () => {
    const r = limparMargens([1, 2, 3].map(n => 'Banca\n' + n + '. Questão\nBanca\nA) Sim\nB) Não\nPágina ' + n));
    expect(r.paginas[0]).toBe('1. Questão\nBanca\nA) Sim\nB) Não');
    expect(r.removidas.length).toBe(2);
  });
  it('lê cabeçalhos fora de ordem e detecta gabarito inválido no Excel', () => {
    const col = ['Enunciado', 'Número', 'B', 'A', 'Gabarito'];
    const dados = lerTabela([col, ['Teste', 1, 'Não', 'Sim', 'A']]);
    expect(separarQuestoes(dados.split('\nGABARITO')[0], new Set()).itens[0].questao?.alternatives[0].text).toBe('Sim');
    expect(dados.endsWith('GABARITO\n1 A')).toBeTrue();
    expect(() => lerTabela([col, ['Teste', 1, 'Não', 'Sim', 'D']])).toThrow();
    expect(lerTabela([['Número', 'Gabarito'], [2, 'X']], true)).toBe('2 X');
  });
});
