import { OPS, Util, type PDFDocumentProxy, type PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { inicioQuestao } from '../domain/extracao';

type Caixa = { x: number; y: number; largura: number; altura: number };
export type FiguraPdf = { pagina: number; numero: number | null; png: Blob };

// Cada imagem ocupa o quadrado unitário na matriz gráfica ativa do PDF.
export function caixaImagem(m: number[], largura: number, altura: number): Caixa | null {
  const [a, b, c, d, x, y] = m;
  const esquerda = Math.max(0, Math.min(x, x + a, x + c, x + a + c));
  const topo = Math.max(0, Math.min(y, y + b, y + d, y + b + d));
  const w = Math.min(largura, Math.max(x, x + a, x + c, x + a + c)) - esquerda;
  const h = Math.min(altura, Math.max(y, y + b, y + d, y + b + d)) - topo;
  const area = w * h / (largura * altura);
  if (w < 24 || h < 20 || area < 0.006 || area > 0.84) return null;
  if (topo + h < altura * 0.1 || topo > altura * 0.91) return null;
  return { x: esquerda, y: topo, largura: w, altura: h };
}

async function localizar(pagina: PDFPageProxy) {
  const { fnArray, argsArray } = await pagina.getOperatorList();
  const vista = pagina.getViewport({ scale: 1 });
  let matriz = vista.transform;
  const pilha: number[][] = [];
  const caixas: Caixa[] = [];
  for (const [i, op] of fnArray.entries()) {
    const args = argsArray[i];
    if (op === OPS.save || op === OPS.paintFormXObjectBegin) {
      pilha.push(matriz);
      if (op === OPS.paintFormXObjectBegin && args[0]) matriz = Util.transform(matriz, args[0]);
    } else if (op === OPS.restore || op === OPS.paintFormXObjectEnd) {
      matriz = pilha.pop() ?? vista.transform;
    } else if (op === OPS.transform) {
      matriz = Util.transform(matriz, args);
    } else if (op === OPS.paintImageXObject || op === OPS.paintInlineImageXObject) {
      const caixa = caixaImagem(matriz, vista.width, vista.height);
      if (caixa && !caixas.some(c => Math.abs(c.x - caixa.x) < 1 && Math.abs(c.y - caixa.y) < 1 &&
        Math.abs(c.largura - caixa.largura) < 1 && Math.abs(c.altura - caixa.altura) < 1)) caixas.push(caixa);
    }
  }
  return caixas.sort((a, b) => a.y - b.y || a.x - b.x);
}

async function recortar(pagina: PDFPageProxy, caixa: Caixa) {
  const canvas = document.createElement('canvas');
  const escala = Math.min(2.5, 1800 / Math.max(caixa.largura, caixa.altura));
  canvas.width = Math.ceil(caixa.largura * escala);
  canvas.height = Math.ceil(caixa.altura * escala);
  try {
    await pagina.render({
      canvas, viewport: pagina.getViewport({ scale: escala }),
      transform: [1, 0, 0, 1, -caixa.x * escala, -caixa.y * escala],
    }).promise;
    const png = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!png || png.size > 5 * 1024 * 1024) throw new Error('Figura excede o limite do anexo');
    return png;
  } finally {
    canvas.width = canvas.height = 0;
  }
}

// Uma figura acima do primeiro enunciado pode completar a questão da página anterior.
export function numeroDaFigura(marcas: { numero: number; y: number }[], topo: number, anterior: number | null) {
  return marcas.filter(m => m.y <= topo + 4).at(-1)?.numero ?? anterior;
}

export async function buscarFiguras(pdf: PDFDocumentProxy, sinal: AbortSignal,
  progresso: (pagina: number) => void, receber: (figura: FiguraPdf) => void) {
  let anterior: number | null = null;
  const falhas = new Set<number>();
  let bytes = 0;
  for (let n = 1; n <= pdf.numPages; n++) {
    if (sinal.aborted) break;
    progresso(n);
    try {
      const pagina = await pdf.getPage(n);
      const vista = pagina.getViewport({ scale: 1 });
      const { items } = await pagina.getTextContent();
      const marcas: { numero: number; y: number }[] = [];
      let linha = '', y = 0;
      for (const item of items) {
        if (!('str' in item)) continue;
        if (!linha) y = vista.convertToViewportPoint(item.transform[4], item.transform[5])[1];
        linha += item.str;
        if (!item.hasEOL && item !== items.at(-1)) continue;
        const marca = linha.matchAll(inicioQuestao).next().value;
        if (marca) marcas.push({ numero: Number(marca[1] || marca[2]), y });
        linha = '';
      }
      // O cabeçalho da folha de respostas também pode vir após a grade numerada.
      if (anterior && items.some(item => 'str' in item && /^(gabarito( oficial)?|respostas):?$/i.test(item.str.trim()))
          && !items.some(item => 'str' in item && /^quest[aã]o\b/i.test(item.str.trim()))) break;
      if (!anterior && !marcas.length) continue;
      marcas.sort((a, b) => a.y - b.y);
      for (const caixa of await localizar(pagina)) {
        if (sinal.aborted) return [...falhas];
        const numero = numeroDaFigura(marcas, caixa.y, anterior);
        try {
          const png = await recortar(pagina, caixa);
          if (sinal.aborted) return [...falhas];
          bytes += png.size;
          if (bytes > 48 * 1024 * 1024) return [...falhas, n];
          receber({ pagina: n, numero, png });
        } catch {
          falhas.add(n);
        }
      }
      anterior = marcas.at(-1)?.numero ?? anterior;
    } catch {
      falhas.add(n);
      anterior = null;
    }
  }
  return [...falhas];
}
