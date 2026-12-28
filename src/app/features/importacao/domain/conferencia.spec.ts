import { conferir, QuestaoRevisao } from './conferencia';

function questao(number: number, statement = 'Enunciado ' + number): QuestaoRevisao {
  return { number, statement, sourcePageNumber: 1, alternatives: [
    { label: 'A', text: 'Primeira' }, { label: 'B', text: 'Segunda' },
  ], correctAlternativeLabel: 'A', annulled: false, needsReview: false, images: [] };
}

describe('Central de conferência', () => {
  it('não bloqueia a classificação opcional e separa as anuladas da prévia', () => {
    const anulada = { ...questao(2), annulled: true, correctAlternativeLabel: null };
    const r = conferir([questao(1), anulada, questao(3)]);
    expect(r.semTema).toBe(3);
    expect(r.pendentes.length).toBe(0);
    expect(r.respondidas).toBe(2);
    expect(r.ativas.map(i => i.q.number)).toEqual([1, 3]);
  });

  it('assinala enunciados e alternativas repetidos, ignorando espaços e caixa', () => {
    const q = questao(1, 'Um caso');
    q.alternatives[1].text = ' PRIMEIRA ';
    const r = conferir([q, questao(2, 'UM\n caso')]);
    expect(r.erros).toBe(0);
    expect(r.avisos).toBe(2);
    expect(r.itens[0].avisos.length).toBe(2);
  });

  it('distingue perguntas iguais por texto-base e sinaliza repetições no mesmo caso', () => {
    const a = { ...questao(1, 'Qual a conduta?'), sharedText: { groupId: 'a', text: 'Caso um' } };
    const b = { ...questao(2, 'Qual a conduta?'), sharedText: { groupId: 'b', text: 'Caso dois' } };
    expect(conferir([a, b]).avisos).toBe(0);
    expect(conferir([a, { ...b, sharedText: a.sharedText }]).avisos).toBe(2);
  });

  it('aceita alternativa sem texto somente quando a figura pertence àquela letra', () => {
    const q = questao(1);
    q.alternatives[0].text = '';
    q.images.push({ id: 'fig', contentType: 'image/png', alternativeLabel: 'B' });
    expect(conferir([q]).erros).toBe(1);
    q.images[0].alternativeLabel = 'A';
    expect(conferir([q]).erros).toBe(0);
  });

  it('não interpreta o fim de palavras acentuadas como uma preposição isolada', () => {
    const q = questao(1, 'Serviço de saúde');
    q.alternatives[0].text = 'N-acetilcisteína';
    expect(conferir([q]).avisos).toBe(0);
  });

  it('sugere conferir uma alternativa final ausente sem impor um tamanho fixo', () => {
    const qs = [1, 2, 3, 4].map(n => questao(n));
    for (const q of qs.slice(1)) q.alternatives.push({ label: 'C', text: 'Terceira' });
    const r = conferir(qs);
    expect(r.erros).toBe(0);
    expect(r.pendentes.map(i => i.q.number)).toEqual([1]);
  });

  it('identifica saltos sem criar questões e preserva o índice original', () => {
    const r = conferir([questao(4), questao(1), questao(5)]);
    expect(r.pendentes.map(i => i.indice)).toEqual([0]);
    expect(r.itens[0].avisos).toContain('Faltam os números 2 a 3');
  });

  it('identifica erro de numeração, sequência, texto, revisão e gabarito', () => {
    const q = questao(1, ' ');
    q.alternatives[1] = { label: 'C', text: '' };
    q.needsReview = true;
    q.correctAlternativeLabel = 'B';
    const r = conferir([q, questao(1), questao(0)]);
    expect(r.erros).toBe(3);
    expect(r.itens[0].erros.length).toBe(6);
  });

  it('impede publicar linha cortada pelo PDF e caso colado duas vezes', () => {
    const cortada = questao(1, 'Notifica o caso e prescreve penicili…\nbenzatina por semana.');
    const caso = 'Paciente do sexo masculino, vítima de colisão entre dois caminhões, ficou preso nas ferragens. '
      + 'A respiração estava agônica e com ferimento de 1cm no hemitórax esquerdo.';
    const r = conferir([cortada, questao(2, caso + '\n' + caso + ' Qual a conduta?'), questao(3, caso + ' A conduta é...')]);
    expect(r.itens.map(i => i.erros)).toEqual([['Linha cortada com “…”. Complete pelo PDF'], ['Trecho repetido no enunciado'], []]);
  });

  it('sinaliza resíduos, referências sem anexo e cortes sem impedir a publicação', () => {
    const q = questao(1, 'Observe a figura abaixo.\nPágina 4/7\nTexto interrompido de');
    expect(conferir([q]).itens[0].avisos.length).toBe(3);
    q.images.push({id: 'imagem', contentType: 'image/png'});
    const r = conferir([q]);
    expect(r.imagens).toBe(1);
    expect(r.itens[0].avisos.length).toBe(2);
    expect(r.erros).toBe(0);
  });
});
