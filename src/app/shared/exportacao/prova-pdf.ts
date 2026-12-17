import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import type { ProvaQuestaoAdmin } from '../../interfaces/prova';

export interface Impressao {
  titulo: string;
  descricao: string | null;
  disciplina: string;
  duracaoMinutos: number | null;
  questoes: (Omit<ProvaQuestaoAdmin, 'correctAnswer' | 'comment'> & { imagens: string[] })[];
}

export function documento(prova: Impressao): TDocumentDefinitions {
  const azul = '#17365D';
  const detalhes = [prova.disciplina, prova.questoes.length === 1 ? '1 questão' : prova.questoes.length + ' questões'];
  if (prova.duracaoMinutos) detalhes.push(prova.duracaoMinutos + ' minutos');
  const content: Content[] = [
    { text: prova.titulo, fontSize: 19, bold: true, color: azul },
    { text: detalhes.filter(Boolean).join('   •   '), margin: [0, 5, 0, 14] },
    { text: 'Nome ______________________________________________   Data ____/____/______', margin: [0, 0, 0, 12] },
  ];
  if (prova.descricao) content.push({ text: prova.descricao, italics: true });
  prova.questoes.forEach((q, i) => {
    content.push({ text: 'QUESTÃO ' + (i + 1), headlineLevel: 1, fontSize: 10, bold: true, color: azul, margin: [0, 16, 0, 5] },
      { text: q.statement, margin: [0, 0, 0, 5] });
    for (const image of q.imagens) {
      content.push({ image, fit: [460, 280], alignment: 'center', margin: [0, 4, 0, 8] });
    }
    for (const letra of ['A', 'B', 'C', 'D', 'E'] as const) {
      const alternativa = q[`alternative${letra}`];
      if (alternativa?.trim()) content.push({
        columns: [{ text: letra + ')', bold: true, width: 22 }, { text: alternativa, width: '*' }],
        margin: [0, 3, 0, 0],
      });
    }
  });
  return {
    info: { title: prova.titulo }, pageSize: 'A4', pageMargins: [48, 56, 48, 54],
    defaultStyle: { fontSize: 11, lineHeight: 1.2, color: '#182635' },
    header: { text: 'DATECA     /     AVALIAÇÃO', color: azul, bold: true, fontSize: 9, margin: [48, 26, 0, 0] },
    footer: (n, total) => ({ text: n + ' de ' + total, alignment: 'right', fontSize: 9, margin: [0, 12, 48, 0] }),
    pageBreakBefore: (node, seguintes) => node.headlineLevel === 1 && seguintes.length === 0,
    content,
  };
}

export async function gerarPdf(prova: Impressao): Promise<Blob> {
  if (!prova.questoes.length) throw new Error('Prova sem questões');
  const [{ default: pdf }, { default: fontes }] = await Promise.all([
    import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts'),
  ]);
  return new Promise((resolve, reject) => {
    // O gerador usa callbacks e pode não chamar getBlob se uma imagem estiver corrompida.
    const tempo = setTimeout(() => reject(new Error('Tempo de geração do PDF excedido')), 90000);
    pdf.createPdf(documento(prova), undefined, undefined, fontes).getBlob(blob => {
      clearTimeout(tempo);
      resolve(blob);
    });
  });
}
