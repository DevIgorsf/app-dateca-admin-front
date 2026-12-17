import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { TabelaPaginada } from '../tabela-paginada';
import { csv, xlsx } from './planilha';
import { gerarPdf, documento, Impressao } from './prova-pdf';

describe('Exportação', () => {
  const dados = { nome: 'teste', colunas: ['Nome', 'Nota'], linhas: [['A;"ção"\nB', 3.5], ['  =1+1', null]] };

  it('preserva acentos, aspas e quebras e neutraliza fórmulas no CSV', () => {
    expect(csv(dados)).toBe('\uFEFF"Nome";"Nota"\r\n"A;""ção""\nB";3,5\r\n"\'  =1+1";""');
  });

  it('gera um arquivo XLSX compactado', async () => {
    const arquivo = await xlsx(dados);
    expect(await arquivo.slice(0, 2).text()).toBe('PK');
  });

  it('percorre todas as páginas sem mudar a tela', async () => {
    const tabela = TestBed.runInInjectionContext(() => new TabelaPaginada<number>(({page, size}) =>
      of({ content: [page + 1], number: page, size, totalElements: 3 })));
    expect(await tabela.todas()).toEqual([1, 2, 3]);
    expect(tabela.pedido().page).toBe(0);
  });

  it('gera a prova em PDF sem expor comentários ou respostas', async () => {
    const q = { id: '1', statement: 'Qual é a resposta?', alternativeA: 'Sim', alternativeB: 'Não',
      alternativeC: '', alternativeD: '', alternativeE: '', ordem: 1, imagens: [], comment: 'Segredo', correctAnswer: 'A' };
    const prova: Impressao = { titulo: 'Avaliação', descricao: null, disciplina: 'Português', duracaoMinutos: 30, questoes: [q] };
    const texto = JSON.stringify(documento(prova));
    expect(texto).toContain('Não');
    expect(texto).not.toContain('Segredo');
    expect(texto).not.toContain('correctAnswer');
    expect(await (await gerarPdf(prova)).slice(0, 5).text()).toBe('%PDF-');
  }, 20000);
});
