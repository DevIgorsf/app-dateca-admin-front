import { caixaImagem, numeroDaFigura } from './figuras';

describe('Figuras do PDF', () => {
  it('ignora o logotipo e uma digitalização de página inteira', () => {
    expect(caixaImagem([45, 0, 0, -45, 275, 49], 595, 842)).toBeNull();
    expect(caixaImagem([595, 0, 0, -842, 0, 842], 595, 842)).toBeNull();
  });

  it('calcula o recorte da radiografia e limita figuras rotacionadas à página', () => {
    expect(caixaImagem([467, 0, 0, -452, 64, 711], 595, 842))
      .toEqual({ x: 64, y: 259, largura: 467, altura: 452 });
    expect(caixaImagem([0, 130, -200, 0, 150, 200], 595, 842))
      .toEqual({ x: 0, y: 200, largura: 150, altura: 130 });
  });

  it('usa a última questão antes da imagem, inclusive na página anterior', () => {
    const marcas = [{ numero: 10, y: 646 }, { numero: 11, y: 720 }];
    expect(numeroDaFigura(marcas, 59, 9)).toBe(9);
    expect(numeroDaFigura(marcas, 680, 9)).toBe(10);
    expect(numeroDaFigura(marcas, 750, 9)).toBe(11);
    expect(numeroDaFigura(marcas, 59, null)).toBeNull();
  });
});
