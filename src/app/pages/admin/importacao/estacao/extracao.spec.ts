import { prepararPaginas, separarGabarito, separarQuestao, separarQuestoes } from './extracao';

describe('Cadastro assistido', () => {
  it('une alternativas entre páginas e separa a folha de marcação do gabarito', () => {
    const lote = prepararPaginas([
      'Questão 1.\nTexto\nA. Uma\nRodapé Páginas 3/6',
      'B. Duas\nQuestão 2.\nOutra\nA. Sim\nB. Não',
      '1. A B C D\n2. A B C D\nGABARITO',
      '01. B\n02. Anulada\nRESPOSTAS',
    ], 3);
    const itens = separarQuestoes(lote.texto, new Set()).itens;
    expect(itens.map(i => i.number)).toEqual([1, 2]);
    expect(itens[0].questao?.alternatives[0].text).toBe('Uma');
    expect([...lote.origens]).toEqual([[1, 3], [2, 4]]);
    expect([...lote.respostas]).toEqual([[1, 'B'], [2, 'X']]);
  });

  it('avisa sobre páginas vazias e ignora gabaritos incompatíveis', () => {
    const lote = prepararPaginas(['', 'GABARITO\n01. A', 'RESPOSTAS\n01. B'], 5);
    expect(lote.vazias).toEqual([5]);
    expect(lote.conflito).toBeTrue();
    expect(lote.respostas.size).toBe(0);
  });

  it('separa questões com formatos mistos e preserva números e quebras no texto', () => {
    const texto = 'QUESTÃO 01.\r\n120 pacientes\r\n(A) Um\r\ntexto\r\nB. Dois\r\n' +
      '2) Peso\n1.5 kg\nA) Leve\nB) Pesado\n03. Outra\nA – Sim\nB – Não';
    const { itens } = separarQuestoes(texto, new Set());
    expect(itens.filter(i => i.incluir).map(i => i.number)).toEqual([1, 2, 3]);
    expect(itens[0].questao?.alternatives[0].text).toBe('Um\ntexto');
    expect(itens[1].questao?.statement).toBe('Peso\n1.5 kg');
  });

  it('sinaliza trechos parciais e ignora a identificação recorrente da prova', () => {
    const titulo = 'PSU - MG-2026-Objetiva - MG | R1\n';
    const lote = separarQuestoes('fim da anterior\nQUESTÃO 4.\n' + titulo +
      'Caso\nA. Um\nB. Dois\nQUESTÃO 5.\n' + titulo + 'Início\nA. Um', new Set());
    expect(lote.inicioIgnorado).toBeTrue();
    expect(lote.itens[0].questao?.statement).toBe('Caso');
    expect(lote.itens[1].incluir).toBeFalse();
  });

  it('bloqueia duplicatas no lote ou no rascunho e alternativas fora de sequência', () => {
    const texto = ['1', '02', '2', '3'].map(n => n + '. Caso\nA) Um\nB) Dois').join('\n');
    const { itens } = separarQuestoes(texto + '\n4. Caso\nA) Um\nC) Três', new Set([1]));
    expect(itens.filter(i => i.incluir).map(i => i.number)).toEqual([3]);
    expect(separarQuestoes('A) Um\nB) Dois', new Set()).itens).toEqual([]);
  });

  it('mantém números do enunciado e aceita diferentes marcadores', () => {
    const q = separarQuestao('Questão 12\n120 pessoas\n(A) Um\ntexto\nB. Outro');
    expect(q?.statement).toBe('120 pessoas');
    expect(q?.alternatives).toEqual([
      { label: 'A', text: 'Um\ntexto' },
      { label: 'B', text: 'Outro' },
    ]);
  });

  it('não descarta uma alternativa ausente nem importa duas questões juntas', () => {
    expect(separarQuestao('Texto\nA) Um\nC) Outro')).toBeNull();
    expect(separarQuestao('Texto\nA) Um\nB) Outro\nA) Dois\nB) Três')).toBeNull();
  });

  it('trata anulação e rejeita duplicatas ou texto residual', () => {
    expect([...separarGabarito('01-B 02 Anulada; 3 x')!]).toEqual([
      [1, 'B'],
      [2, 'X'],
      [3, 'X'],
    ]);
    expect(separarGabarito('01 A 1 B')).toBeNull();
    expect(separarGabarito('01 A 2 Z')).toBeNull();
  });
});
