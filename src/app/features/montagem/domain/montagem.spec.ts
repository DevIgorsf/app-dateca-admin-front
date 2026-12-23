import { descreverLinha, explicarFalta, Falta, linhaVazia, problemasDoModelo } from './montagem';

const falta = (parcial: Partial<Falta>): Falta => ({
  linha: 1, pedido: { materia: 'Clínica', assunto: '', dificuldade: 'Fácil', quantidade: 5 },
  encontradas: 3, disponiveis: 4, ...parcial,
});

describe('Montagem', () => {
  it('descreve o filtro da linha em palavras', () => {
    expect(descreverLinha({ materia: 'Clínica', assunto: 'Arritmias', dificuldade: 'Difícil', quantidade: 1 }))
      .toBe('Clínica · Arritmias · Difícil');
    expect(descreverLinha(linhaVazia())).toBe('qualquer questão');
  });

  it('explica por que a linha do modelo ficou incompleta', () => {
    expect(explicarFalta(falta({ disponiveis: 0, encontradas: 0 })))
      .toBe('Linha 1 (Clínica · Fácil): pediu 5, mas nenhuma questão do seu banco atende a esse filtro. Confira a disciplina e o assunto.');
    expect(explicarFalta(falta({})))
      .toBe('Linha 1 (Clínica · Fácil): pediu 5, mas o seu banco só tem 4 com esse filtro e vieram 3. Reduza a quantidade ou amplie o filtro.');
    expect(explicarFalta(falta({ disponiveis: 9, encontradas: 1 })))
      .toBe('Linha 1 (Clínica · Fácil): pediu 5 e veio 1: as demais já estavam em outra linha ou repetiam um enunciado. Amplie o filtro para completar.');
  });

  it('aponta o que impede salvar o modelo', () => {
    const linha = { materia: 'Clínica', assunto: '', dificuldade: '' as const, quantidade: 60 };
    expect(problemasDoModelo('Básico', [linha])).toEqual([]);
    expect(problemasDoModelo(' ', [linha, { ...linha, materia: ' clínica ' }])).toEqual([
      'Dê um nome ao modelo.',
      'O modelo pede 120 questões; a prova aceita até 100.',
      'Duas linhas pedem a mesma disciplina, assunto e dificuldade. Junte as quantidades numa linha só.',
    ]);
    expect(problemasDoModelo('x', [{ ...linha, quantidade: 0 }])).toEqual(['Cada linha pede ao menos 1 questão.']);
  });
});
